#!/usr/bin/env node
/**
 * Runs the guard end to end inside a THROWAWAY clone of this repo (deleted at
 * the end). The real working tree, branch and .git/hooks are never touched.
 *
 *   node hallucination-guard/selftest.mjs
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REAL_ROOT = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: HERE, encoding: 'utf8' }).stdout.trim();

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hg-selftest-'));
const clone = path.join(tmp, 'clone');
const remote = path.join(tmp, 'remote.git');

const cleanEnv = { ...process.env };
for (const k of Object.keys(cleanEnv)) {
  if (k.startsWith('SMTP_') || k.startsWith('HALLUCINATION_GUARD_') || k.startsWith('GIT_')) delete cleanEnv[k];
}

function run(cmd, args, cwd = clone, env = cleanEnv) {
  const r = spawnSync(cmd, args, { cwd, env, encoding: 'utf8' });
  return { status: r.status, out: r.stdout ?? '', err: r.stderr ?? '', all: `${r.stdout ?? ''}${r.stderr ?? ''}` };
}
const git = (...args) => run('git', args);
const guard = (...args) => run('node', ['hallucination-guard/guard.mjs', ...args]);

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) {
    failures += 1;
    if (detail) console.log(`      ${detail.split('\n').join('\n      ')}`);
  }
}
const show = (title, text) => console.log(`\n--- ${title}\n${text.trimEnd()}\n---`);
const alertFiles = () => {
  const dir = path.join(clone, 'hallucination-guard', 'alerts');
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')) : [];
};
const write = (rel, text) => {
  fs.mkdirSync(path.dirname(path.join(clone, rel)), { recursive: true });
  fs.writeFileSync(path.join(clone, rel), text);
};

function unshallow(cwd) {
  if (run('git', ['rev-parse', '--is-shallow-repository'], cwd).out.trim() !== 'true') return;
  let deep = run('git', ['fetch', '--unshallow'], cwd);
  if (deep.status !== 0) deep = run('git', ['fetch', '--deepen=2147483647'], cwd);
  if (deep.status !== 0 || run('git', ['rev-parse', '--is-shallow-repository'], cwd).out.trim() === 'true') {
    throw new Error(`could not unshallow ${cwd} (bare remotes reject shallow pushes):\n${deep.all}`);
  }
}

try {
  // ---- throwaway clone + bare remote ---------------------------------------
  // Actions is depth=1 by default; deepen the source first so --local clone is complete.
  unshallow(REAL_ROOT);
  run('git', ['clone', '--local', '--quiet', REAL_ROOT, clone], tmp);
  run('git', ['init', '--bare', '--quiet', remote], tmp);
  git('config', 'user.name', 'selftest');
  git('config', 'user.email', 'selftest@example.invalid');
  git('config', 'commit.gpgsign', 'false');
  unshallow(clone); // belt-and-braces if --local preserved shallow state
  // Mirror Actions: often detached HEAD + remote URL rewrite. Always land on a named branch,
  // wipe stale remote-tracking refs from the source clone, then seed the bare remote.
  git('checkout', '--quiet', '-B', 'selftest-base');
  git('remote', 'set-url', 'origin', remote);
  // Drop stale remote-tracking refs copied from the source clone (Actions often leaves these
  // pointing at the wrong URL after set-url, which made pre-push see the whole history).
  const remotesDir = path.join(clone, '.git', 'refs', 'remotes', 'origin');
  if (fs.existsSync(remotesDir)) fs.rmSync(remotesDir, { recursive: true, force: true });
  const packed = path.join(clone, '.git', 'packed-refs');
  if (fs.existsSync(packed)) {
    const kept = fs.readFileSync(packed, 'utf8').split('\n').filter((l) => l && !l.includes('refs/remotes/origin/'));
    fs.writeFileSync(packed, kept.length ? `${kept.join('\n')}\n` : '');
  }
  const base = 'selftest-base';
  const seed = git('push', '--quiet', '-u', 'origin', base);
  if (seed.status !== 0) throw new Error(`seed push to throwaway remote failed:\n${seed.all}`);
  fs.mkdirSync(path.join(clone, 'hallucination-guard'), { recursive: true });
  for (const f of ['guard.mjs', '.gitignore']) {
    fs.copyFileSync(path.join(HERE, f), path.join(clone, 'hallucination-guard', f));
  }
  const tracked = git('ls-files', 'package.json', 'README.md').out.split('\n').filter(Boolean);
  const editable = tracked.includes('README.md') ? 'README.md' : 'package.json';
  console.log(`throwaway clone: ${clone}\nbase branch: ${base}   editable file used: ${editable}\n`);

  check('install writes both hooks, leaves core.hooksPath unset', (() => {
    const r = guard('install');
    return r.status === 0 && fs.existsSync(path.join(clone, '.git/hooks/pre-commit')) &&
      fs.existsSync(path.join(clone, '.git/hooks/pre-push')) && git('config', '--get', 'core.hooksPath').status !== 0;
  })());

  // ---- allowlist validation ----------------------------------------------------
  check('wildcard allowlist is rejected', guard('allowlist', 'set', '--task', 't', '--why', 'w', '*').status !== 0);
  check('directory allowlist is rejected', guard('allowlist', 'set', '--task', 't', '--why', 'w', 'src').status !== 0);
  check('.env allowlist is rejected', guard('allowlist', 'set', '--task', 't', '--why', 'w', '.env').status !== 0);
  check('path traversal is rejected', guard('allowlist', 'set', '--task', 't', '--why', 'w', '../x').status !== 0);
  check('missing --why is rejected', guard('allowlist', 'set', '--task', 't', editable).status !== 0);

  // ---- no allowlist: fail closed -------------------------------------------------
  write('stray-no-allowlist.txt', 'x\n');
  git('add', 'stray-no-allowlist.txt');
  let r = git('commit', '-m', 'should not land');
  check('no allowlist -> commit blocked (fail closed)', r.status !== 0 && r.all.includes('stray-no-allowlist.txt'), r.all);
  git('reset', '--quiet');
  fs.rmSync(path.join(clone, 'stray-no-allowlist.txt'));
  fs.rmSync(path.join(clone, 'hallucination-guard', 'alerts'), { recursive: true, force: true });

  // ---- (b) allowlisted edit commits --------------------------------------------
  r = guard('allowlist', 'set', '--task', 'selftest: edit one file', '--why', 'selftest says edit this file', editable);
  show('allowlist set', r.out);
  const before = git('rev-parse', 'HEAD').out.trim();
  fs.appendFileSync(path.join(clone, editable), '\n');
  git('add', editable);
  r = git('commit', '-m', 'selftest: allowlisted edit');
  show('(b) git commit of allowlisted file', r.all);
  check('(b) allowlisted edit commits (exit 0, new commit)', r.status === 0 && git('rev-parse', 'HEAD').out.trim() !== before, r.all);
  check('(b) no alert written for allowed commit', alertFiles().length === 0);

  // ---- (a) extra file refused ---------------------------------------------------
  write('hallucinated-notes.md', 'nobody asked for this\n');
  fs.appendFileSync(path.join(clone, editable), '\n');
  git('add', editable, 'hallucinated-notes.md');
  const head = git('rev-parse', 'HEAD').out.trim();
  r = git('commit', '-m', 'selftest: should be refused');
  show('(a) git commit with an extra file staged', r.all);
  check('(a) commit exits non-zero', r.status !== 0);
  check('(a) blocked path is printed', r.all.includes('hallucinated-notes.md'));
  check('(a) allowed file is NOT reported as blocked', !/x .*README\.md|x .*package\.json/.test(r.all));
  check('(a) HEAD did not move', git('rev-parse', 'HEAD').out.trim() === head);
  check('(a) exactly one alert saved', alertFiles().length === 1, JSON.stringify(alertFiles()));
  check('(a) says EMAIL NOT SENT when SMTP is unset', r.all.includes('EMAIL NOT SENT') && r.all.includes('SMTP_HOST is unset'), r.all);
  if (alertFiles().length === 1) {
    const rec = JSON.parse(fs.readFileSync(path.join(clone, 'hallucination-guard/alerts', alertFiles()[0]), 'utf8'));
    show('(a) alert record', JSON.stringify(rec, null, 2));
    check('(a) alert record lists blocked path + email.sent=false',
      rec.blocked.some((b) => b.path === 'hallucinated-notes.md') && rec.email.sent === false && rec.source === 'pre-commit');
  }
  git('reset', '--quiet', 'hallucinated-notes.md');
  check('alert files are git-ignored', git('status', '--porcelain').out.includes('hallucination-guard/alerts') === false);

  // ---- pre-commit variants -----------------------------------------------------------
  git('reset', '--quiet');
  git('checkout', '--quiet', '--', editable);
  git('rm', '--quiet', '--cached', '-f', 'package-lock.json');
  r = git('commit', '-m', 'selftest: delete of non-allowlisted file');
  check('staged deletion of a non-allowlisted file is blocked', r.status !== 0 && r.all.includes('package-lock.json'), r.all);
  git('reset', '--quiet');
  git('checkout', '--quiet', '--', 'package-lock.json');

  git('mv', editable, `${editable}.moved`);
  r = git('commit', '-m', 'selftest: rename');
  check('rename is blocked (old and new paths both need allowlisting)', r.status !== 0 && r.all.includes(`${editable}.moved`), r.all);
  git('reset', '--quiet');
  fs.rmSync(path.join(clone, `${editable}.moved`), { force: true });
  git('checkout', '--quiet', '--', editable);

  write('hallucination-guard/alerts/forged.json', '{}');
  git('add', '-f', 'hallucination-guard/alerts/forged.json');
  r = git('commit', '-m', 'selftest: force-added runtime state');
  check('force-added alert file (runtime state) is blocked', r.status !== 0 && r.all.includes('never committable'), r.all);
  git('reset', '--quiet');

  r = guard('check', 'hallucinated-notes.md', editable);
  check('check <paths> dry run reports blocked + exit 1', r.status === 1 && r.out.includes('hallucinated-notes.md') && !r.out.includes(`BLOCKED  ${editable}`), r.all);

  // ---- agent self-report ---------------------------------------------------------------
  const nBefore = alertFiles().length;
  r = guard('alert', '--path', 'oops.md', '--note', 'selftest: agent created an unrequested file');
  check('alert command writes one record and prints EMAIL NOT SENT',
    r.status === 0 && alertFiles().length === nBefore + 1 && r.all.includes('EMAIL NOT SENT'), r.all);

  // ---- merge commit -----------------------------------------------------------------------
  const preMerge = git('rev-parse', 'HEAD').out.trim();
  git('checkout', '--quiet', '-b', 'side', base);
  write('side-only.txt', 's\n');
  git('add', 'side-only.txt');
  run('git', ['-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', 'side'], clone);
  git('checkout', '--quiet', base);
  fs.appendFileSync(path.join(clone, editable), '\n');
  git('add', editable);
  git('commit', '--quiet', '-m', 'selftest: base-side edit');
  r = git('merge', '--no-ff', '--no-edit', 'side');
  check('merge commit: files merged from another branch are not re-blamed on this commit', r.status === 0, r.all);

  // ---- pre-push -------------------------------------------------------------------------------
  git('checkout', '--quiet', '-b', 'push-test', preMerge);
  write('smuggled.txt', 'sneaky\n');
  git('add', 'smuggled.txt');
  r = run('git', ['commit', '--quiet', '--no-verify', '-m', 'smuggled via --no-verify'], clone);
  const nAlerts = alertFiles().length;
  r = git('push', 'origin', 'push-test');
  show('pre-push of a branch carrying an unreviewed file', r.all);
  check('pre-push blocks smuggled commit (non-zero, path printed)', r.status !== 0 && r.all.includes('smuggled.txt'), r.all);
  check('pre-push saved an alert and said EMAIL NOT SENT', alertFiles().length === nAlerts + 1 && r.all.includes('EMAIL NOT SENT'), r.all);
  check('nothing reached the remote', run('git', ['--git-dir', remote, 'branch', '--list', 'push-test']).out.trim() === '');
  git('reset', '--quiet', '--hard', 'HEAD~1');
  fs.appendFileSync(path.join(clone, editable), '\n');
  git('add', editable);
  git('commit', '--quiet', '-m', 'selftest: clean commit to push');
  r = git('push', 'origin', 'push-test');
  check('pre-push allows a clean allowlisted branch', r.status === 0, r.all);
  check('...and it reached the remote', run('git', ['--git-dir', remote, 'branch', '--list', 'push-test']).out.includes('push-test'));
  git('checkout', '--quiet', base);

  // ---- Cursor-managed core.hooksPath dispatcher ----------------------------------------------------
  guard('uninstall');
  const fakeDir = path.join(tmp, 'agent-hooks');
  fs.mkdirSync(fakeDir);
  const hooksHome = path.join(os.homedir(), '.cursor', 'agent-hooks');
  const realDispatcher = fs.existsSync(hooksHome)
    ? fs.readdirSync(hooksHome).map((d) => path.join(hooksHome, d, '.dispatcher')).find((p) => fs.existsSync(p))
    : undefined;
  if (realDispatcher) fs.copyFileSync(realDispatcher, path.join(fakeDir, '.dispatcher'));
  else {
    fs.writeFileSync(path.join(fakeDir, '.dispatcher'), `#!/bin/bash
set -e
D="$(cd "$(dirname "$0")" && pwd)"; N="$(basename "$0")"
O="$(cat "$D/.cursor-original-hooks-path")"
[ "$N" = pre-push ] && IN="$(cat)"
if [ -x "$O/$N" ]; then if [ "$N" = pre-push ]; then printf '%s\\n' "$IN" | "$O/$N" "$@"; else "$O/$N" "$@"; fi; fi
`);
  }
  fs.chmodSync(path.join(fakeDir, '.dispatcher'), 0o755);
  fs.writeFileSync(path.join(fakeDir, '.cursor-original-hooks-path'), path.join(clone, '.git', 'hooks'));
  for (const h of ['pre-commit', 'pre-push']) fs.symlinkSync('.dispatcher', path.join(fakeDir, h));
  git('config', 'core.hooksPath', fakeDir);
  console.log(`\n(dispatcher under test: ${realDispatcher ? `copy of real ${realDispatcher}` : 'built-in minimal stand-in'})`);

  r = guard('install');
  show('install under Cursor dispatcher', r.out);
  check('install chains via original hooks dir; core.hooksPath unchanged',
    r.status === 0 && git('config', '--get', 'core.hooksPath').out.trim() === fakeDir &&
    fs.existsSync(path.join(clone, '.git/hooks/pre-commit')) && !fs.existsSync(path.join(fakeDir, 'pre-commit.bak')));
  write('via-dispatcher.txt', 'x\n');
  git('add', 'via-dispatcher.txt');
  r = git('commit', '-m', 'selftest: via dispatcher');
  check('dispatcher path: extra file still blocked', r.status !== 0 && r.all.includes('via-dispatcher.txt'), r.all);
  git('reset', '--quiet');
  fs.rmSync(path.join(clone, 'via-dispatcher.txt'));
  fs.appendFileSync(path.join(clone, editable), '\n');
  git('add', editable);
  r = git('commit', '-m', 'selftest: allowed via dispatcher');
  check('dispatcher path: allowlisted edit still commits', r.status === 0, r.all);
  r = guard('status');
  check('status reports hooks installed', /pre-commit: installed/.test(r.out) && /pre-push: installed/.test(r.out), r.all);
} catch (e) {
  failures += 1;
  console.log(`FAIL  selftest crashed: ${e.stack}`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\nthrowaway clone removed: ${!fs.existsSync(tmp)}`);
}

console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
