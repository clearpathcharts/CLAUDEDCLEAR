#!/usr/bin/env node
/**
 * hallucination-guard: stop this repo from receiving files nobody asked for.
 *
 * Plain Node ESM, no dependencies (nodemailer is imported lazily, only to send
 * alert email). See hallucination-guard/README.md.
 *
 *   node hallucination-guard/guard.mjs help
 */
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const GUARD_DIR = path.dirname(fileURLToPath(import.meta.url));
const ALLOWLIST_FILE = path.join(GUARD_DIR, 'allowlist.json');
const ALERTS_DIR = path.join(GUARD_DIR, 'alerts');
const SHIM_MARKER = '# hallucination-guard-managed';
const HOOK_NAMES = ['pre-commit', 'pre-push'];
const DEFAULT_ALERT_TO = 'clearpathcharts@gmail.com';
const MAX_LISTED = 50;
const ZERO_SHA = /^0+$/;

const out = (s = '') => process.stdout.write(`${s}\n`);
const err = (s = '') => process.stderr.write(`${s}\n`);
const toPosix = (p) => p.split(path.sep).join('/');

function die(message, code = 2) {
  err(`hallucination-guard: ${message}`);
  process.exit(code);
}

const ROOT = (() => {
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' });
  if (r.status !== 0) die('not inside a git working tree.');
  return r.stdout.trim();
})();
const GUARD_REL = toPosix(path.relative(ROOT, GUARD_DIR));

function git(args, { allowFail = false, input } = {}) {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, input });
  if (r.status !== 0) {
    if (allowFail) return null;
    throw new Error(`git ${args.join(' ')} failed: ${(r.stderr || '').trim()}`);
  }
  return r.stdout;
}

const splitZ = (s) => s.split('\0').filter(Boolean);

// ---------------------------------------------------------------------------
// Paths that can never be committed, even if someone lists them.
// ---------------------------------------------------------------------------

function forbiddenReason(p) {
  const base = p.split('/').pop();
  if (/^\.env(\..+)?$/.test(base) && base !== '.env.example') {
    return 'secret env file: never committable';
  }
  if (p === `${GUARD_REL}/allowlist.json` || p.startsWith(`${GUARD_REL}/alerts/`)) {
    return 'guard runtime state (allowlist/alerts): never committable';
  }
  return null;
}

function normalizeRepoPath(input) {
  let p = String(input ?? '').trim();
  if (!p) throw new Error('empty path');
  if (p.includes('\0') || p.includes('\\')) throw new Error(`invalid characters in path: ${JSON.stringify(input)}`);
  if (/[*?[\]{}]/.test(p)) throw new Error(`wildcards are not allowed, name the exact file: ${p}`);
  p = p.replace(/^(\.\/)+/, '');
  if (p.startsWith('/')) throw new Error(`path must be repo-relative: ${p}`);
  if (p.endsWith('/')) throw new Error(`name files, not directories: ${p}`);
  const segs = p.split('/');
  if (segs.some((s) => s === '' || s === '.' || s === '..' || s === '.git')) {
    throw new Error(`invalid path segment in: ${p}`);
  }
  const abs = path.join(ROOT, p);
  if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) {
    throw new Error(`name files, not directories: ${p}`);
  }
  const forb = forbiddenReason(p);
  if (forb) throw new Error(`${p} - ${forb}`);
  return p;
}

// ---------------------------------------------------------------------------
// Allowlist
// ---------------------------------------------------------------------------

function readAllowlist() {
  if (!fs.existsSync(ALLOWLIST_FILE)) return { data: null, problem: 'no allowlist set' };
  try {
    const data = JSON.parse(fs.readFileSync(ALLOWLIST_FILE, 'utf8'));
    if (data?.version !== 1 || !Array.isArray(data.entries)) throw new Error('unexpected shape');
    for (const e of data.entries) {
      if (typeof e?.path !== 'string') throw new Error('bad entry');
    }
    return { data, problem: null };
  } catch (e) {
    return { data: null, problem: `allowlist unreadable (${e.message})` };
  }
}

function writeAllowlist(data) {
  fs.mkdirSync(GUARD_DIR, { recursive: true });
  fs.writeFileSync(ALLOWLIST_FILE, `${JSON.stringify(data, null, 2)}\n`);
}

function evaluate(paths) {
  const { data, problem } = readAllowlist();
  const allowed = new Set((data?.entries ?? []).map((e) => e.path));
  const blocked = [];
  for (const p of [...new Set(paths)].sort()) {
    const forb = forbiddenReason(p);
    if (forb) blocked.push({ path: p, reason: forb });
    else if (!allowed.has(p)) {
      blocked.push({
        path: p,
        reason: data ? 'not on the task allowlist' : `${problem} - nothing is allowed`,
      });
    }
  }
  return { allowlist: data, blocked };
}

// ---------------------------------------------------------------------------
// Which paths does a commit / push touch?
// ---------------------------------------------------------------------------

function stagedPaths() {
  const staged = new Set(splitZ(git(['diff', '--cached', '--name-only', '--no-renames', '-z'])));
  const merging = git(['rev-parse', '-q', '--verify', 'MERGE_HEAD'], { allowFail: true });
  if (!merging) return [...staged];
  // Concluding a merge: only paths that differ from BOTH parents are new here.
  const vsOther = new Set(
    splitZ(git(['diff-index', '--cached', '--name-only', '--no-renames', '-z', 'MERGE_HEAD'])),
  );
  return [...staged].filter((p) => vsOther.has(p));
}

/** Tips already on the named remote — used so a new-branch push is not blamed for the whole history. */
function remoteTips(remoteName) {
  const tips = new Set();
  const remote = remoteName || 'origin';
  const tracking = git(['for-each-ref', '--format=%(objectname)', `refs/remotes/${remote}/`], { allowFail: true });
  for (const sha of (tracking || '').split('\n').filter(Boolean)) tips.add(sha);
  // Actions/detached clones often have stale or empty remote-tracking refs after set-url;
  // ask the remote itself what heads it already has.
  const live = git(['ls-remote', '--heads', remote], { allowFail: true });
  for (const line of (live || '').split('\n').filter(Boolean)) {
    const sha = line.split(/[\s\t]/)[0];
    if (sha && !ZERO_SHA.test(sha)) tips.add(sha);
  }
  return [...tips];
}

function pushedPaths(remoteName, stdin) {
  const paths = new Set();
  for (const line of stdin.split('\n').filter(Boolean)) {
    const [, localSha, , remoteSha] = line.split(/\s+/);
    if (!localSha || ZERO_SHA.test(localSha)) continue;
    const tip = git(['rev-parse', '-q', '--verify', `${localSha}^{commit}`], { allowFail: true })?.trim();
    if (!tip) continue;

    const exclude = [];
    if (remoteSha && !ZERO_SHA.test(remoteSha) && git(['cat-file', '-e', `${remoteSha}^{commit}`], { allowFail: true }) !== null) {
      exclude.push(remoteSha);
    } else {
      // New branch (or unknown remote tip): only commits not already on that remote.
      exclude.push(...remoteTips(remoteName));
    }
    // Nothing on the remote yet → first push of history; still check every path (fail closed).
    const listing = exclude.length
      ? git(['rev-list', '--parents', tip, '--not', ...exclude])
      : git(['rev-list', '--parents', tip]);
    for (const row of listing.split('\n').filter(Boolean)) {
      const [commit, ...parents] = row.split(' ');
      const args = ['diff-tree', '-r', '--no-renames', '--name-only', '-z', '--no-commit-id'];
      if (parents.length > 1) args.push('-c');
      else if (parents.length === 0) args.push('--root'); // only true roots (incl. shallow boundary)
      args.push(commit);
      for (const p of splitZ(git(args))) paths.add(p);
    }
  }
  return [...paths];
}

// ---------------------------------------------------------------------------
// Alerts (local record always; email when SMTP env is configured)
// ---------------------------------------------------------------------------

function currentBranch() {
  return git(['symbolic-ref', '--short', '-q', 'HEAD'], { allowFail: true })?.trim() || '(detached HEAD)';
}

function redact(text) {
  let s = String(text ?? '');
  for (const secret of [process.env.SMTP_PASS, process.env.SMTP_USER]) {
    if (secret) s = s.split(secret).join('[redacted]');
  }
  return s;
}

async function sendAlertEmail(alert) {
  const to = process.env.HALLUCINATION_GUARD_ALERT_TO || DEFAULT_ALERT_TO;
  const base = { to, attempted: false, sent: false };
  const host = process.env.SMTP_HOST;
  if (!host) return { ...base, status: 'SMTP not configured (SMTP_HOST is unset)' };
  const from = process.env.HALLUCINATION_GUARD_ALERT_FROM || process.env.SMTP_FROM || process.env.SMTP_USER;
  if (!from) return { ...base, status: 'no sender (set SMTP_FROM, SMTP_USER or HALLUCINATION_GUARD_ALERT_FROM)' };

  let nodemailer;
  try {
    const mod = await import('nodemailer');
    nodemailer = mod.default ?? mod;
  } catch {
    return { ...base, status: 'nodemailer is not installed (run npm install)' };
  }

  const lines = [
    `Hallucination guard blocked a ${alert.source}.`,
    '',
    `Time:   ${alert.createdAt}`,
    `Repo:   ${path.basename(ROOT)}  branch: ${alert.branch}  head: ${alert.headSha}`,
    `Task:   ${alert.allowlist ? alert.allowlist.task : '(no allowlist set)'}`,
    alert.note ? `Note:   ${alert.note}` : null,
    '',
    `Blocked paths (${alert.blocked.length}):`,
    ...alert.blocked.slice(0, MAX_LISTED).map((b) => `  ${b.path}  [${b.reason}]`),
    alert.blocked.length > MAX_LISTED ? `  ...and ${alert.blocked.length - MAX_LISTED} more` : null,
    '',
    `Full record: ${GUARD_REL}/alerts/${alert.file}`,
  ].filter((l) => l !== null);

  const transport = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? '' } : undefined,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });
  try {
    await transport.sendMail({
      from,
      to,
      subject: `[ClearPath guard] BLOCKED ${alert.source}: ${alert.blocked.length} unrequested path(s)`,
      text: lines.join('\n'),
    });
    return { to, attempted: true, sent: true, status: 'sent' };
  } catch (e) {
    return { to, attempted: true, sent: false, status: `send failed: ${redact(e?.message)}` };
  } finally {
    transport.close();
  }
}

async function raiseAlert({ source, blocked, note, extra }) {
  const now = new Date();
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const file = `${stamp}-${source}-${crypto.randomBytes(2).toString('hex')}.json`;
  const { data: allowlist } = readAllowlist();
  const alert = {
    file,
    createdAt: now.toISOString(),
    source,
    branch: currentBranch(),
    headSha: git(['rev-parse', '--short', '-q', '--verify', 'HEAD'], { allowFail: true })?.trim() || '(none)',
    blocked,
    note: note || null,
    allowlist: allowlist ? { task: allowlist.task, setAt: allowlist.setAt, entries: allowlist.entries.length } : null,
    ...extra,
    email: null,
  };
  fs.mkdirSync(ALERTS_DIR, { recursive: true });
  const target = path.join(ALERTS_DIR, file);
  fs.writeFileSync(target, `${JSON.stringify(alert, null, 2)}\n`);
  err(`hallucination-guard: alert saved: ${GUARD_REL}/alerts/${file}`);

  alert.email = await sendAlertEmail(alert);
  fs.writeFileSync(target, `${JSON.stringify(alert, null, 2)}\n`);
  if (alert.email.sent) err(`hallucination-guard: alert email sent to ${alert.email.to}`);
  else err(`hallucination-guard: EMAIL NOT SENT to ${alert.email.to} - ${alert.email.status}`);
  return alert;
}

function printBlocked(source, blocked, allowlist) {
  err('');
  err(`hallucination-guard: BLOCKED ${source} - ${blocked.length} path(s) the task did not ask for:`);
  for (const b of blocked.slice(0, MAX_LISTED)) err(`  x ${b.path}   (${b.reason})`);
  if (blocked.length > MAX_LISTED) err(`  ...and ${blocked.length - MAX_LISTED} more`);
  err('');
  err(allowlist ? `Task: ${allowlist.task}` : 'No allowlist is set for this task.');
  err('If the founder really asked for these files, add them with:');
  err('  node hallucination-guard/guard.mjs allowlist add --why "<what the user said>" <path>...');
  err('Otherwise unstage / remove them. Do not use --no-verify.');
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const flags = {};
  const positional = [];
  const boolFlags = new Set(['staged', 'force']);
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      positional.push(a);
      continue;
    }
    const eq = a.indexOf('=');
    const key = eq > 0 ? a.slice(2, eq) : a.slice(2);
    if (boolFlags.has(key)) flags[key] = true;
    else {
      const value = eq > 0 ? a.slice(eq + 1) : argv[(i += 1)];
      if (value === undefined) die(`--${key} needs a value`);
      if (key === 'path') (flags.path ??= []).push(value);
      else flags[key] = value;
    }
  }
  return { flags, positional };
}

async function cmdHook(name, args) {
  if (!HOOK_NAMES.includes(name)) die(`unknown hook: ${name}`);
  let paths;
  try {
    paths = name === 'pre-commit' ? stagedPaths() : pushedPaths(args[0], fs.readFileSync(0, 'utf8'));
  } catch (e) {
    err(`hallucination-guard: could not determine changed paths (${e.message}). Refusing (fail closed).`);
    return 1;
  }
  if (paths.length === 0) return 0;
  const { allowlist, blocked } = evaluate(paths);
  if (blocked.length === 0) {
    err(`hallucination-guard: ${paths.length} path(s) checked, all on the allowlist.`);
    return 0;
  }
  printBlocked(name, blocked, allowlist);
  await raiseAlert({ source: name, blocked, extra: name === 'pre-push' ? { remote: args[0] || null } : {} });
  return 1;
}

function cmdAllowlist(sub, argv) {
  const { flags, positional } = parseArgs(argv);
  if (sub === 'show') return cmdShow();
  if (sub === 'clear') {
    fs.rmSync(ALLOWLIST_FILE, { force: true });
    out('allowlist cleared. Every commit/push is now blocked until a new allowlist is set.');
    return 0;
  }
  if (sub !== 'set' && sub !== 'add') die('usage: allowlist <set|add|show|clear> ...');
  const rawPaths = [...(flags.path ?? []), ...positional];
  if (rawPaths.length === 0) die(`allowlist ${sub}: name at least one exact repo-relative file path.`);
  const why = (flags.why ?? '').trim();
  if (!why) die(`allowlist ${sub}: --why is required (quote the user's request, or say "required by <file the user named>").`);
  let paths;
  try {
    paths = [...new Set(rawPaths.map(normalizeRepoPath))];
  } catch (e) {
    die(e.message);
  }
  const now = new Date().toISOString();
  let data;
  if (sub === 'set') {
    const task = (flags.task ?? '').trim();
    if (!task) die('allowlist set: --task "<short description>" is required.');
    data = { version: 1, task, setAt: now, entries: [] };
  } else {
    const current = readAllowlist().data;
    if (!current) die('allowlist add: no allowlist yet. Use "allowlist set --task ..." first.');
    data = current;
  }
  for (const p of paths) {
    data.entries = data.entries.filter((e) => e.path !== p);
    data.entries.push({ path: p, why, addedAt: now });
  }
  data.entries.sort((a, b) => a.path.localeCompare(b.path));
  writeAllowlist(data);
  out(`allowlist ${sub}: ${paths.length} path(s) recorded (${data.entries.length} total).`);
  return cmdShow();
}

function cmdShow() {
  const { data, problem } = readAllowlist();
  if (!data) {
    out(`Allowlist: NONE (${problem}). Every commit and push is blocked.`);
    return 0;
  }
  out(`Task:    ${data.task}`);
  out(`Set at:  ${data.setAt}`);
  out(`Allowed: ${data.entries.length} exact path(s)`);
  for (const e of data.entries) out(`  ${e.path}    -- ${e.why}`);
  return 0;
}

function cmdCheck(argv) {
  const { flags, positional } = parseArgs(argv);
  const paths = positional.length && !flags.staged ? positional : stagedPaths();
  if (paths.length === 0) {
    out('Nothing to check.');
    return 0;
  }
  const { blocked } = evaluate(paths);
  if (blocked.length === 0) {
    out(`OK: ${paths.length} path(s) all on the allowlist.`);
    return 0;
  }
  for (const b of blocked) out(`BLOCKED  ${b.path}   (${b.reason})`);
  return 1;
}

async function cmdAlert(argv) {
  const { flags, positional } = parseArgs(argv);
  const paths = [...(flags.path ?? []), ...positional];
  if (paths.length === 0) die('alert: name the unrequested path(s) with --path <p>.');
  const note = (flags.note ?? '').trim();
  if (!note) die('alert: --note "<what happened>" is required.');
  const blocked = paths.map((p) => ({ path: p, reason: 'self-reported by agent: created without being asked' }));
  await raiseAlert({ source: 'agent-self-report', blocked, note });
  return 0;
}

// ---- hook installation -----------------------------------------------------

function effectiveHooksDir() {
  const hp = git(['config', '--get', 'core.hooksPath'], { allowFail: true })?.trim();
  if (hp) {
    const abs = path.resolve(ROOT, hp);
    const marker = path.join(abs, '.cursor-original-hooks-path');
    if (fs.existsSync(marker) && fs.existsSync(path.join(abs, '.dispatcher'))) {
      const original = fs.readFileSync(marker, 'utf8').trim();
      if (!original) {
        die(
          'the Cursor hook dispatcher has no original hooks directory to chain to, so a hook cannot be added ' +
            'without changing core.hooksPath. Refusing to touch it.',
        );
      }
      return {
        dir: path.resolve(ROOT, original),
        mode: `core.hooksPath is Cursor-managed (${hp}); installing into the original hooks dir it chains to`,
      };
    }
    return { dir: abs, mode: `core.hooksPath=${hp}` };
  }
  return { dir: path.resolve(ROOT, git(['rev-parse', '--git-path', 'hooks']).trim()), mode: 'default git hooks dir' };
}

function shimFor(name) {
  return `#!/bin/sh
${SHIM_MARKER}
# Installed by hallucination-guard/guard.mjs. Remove with: node hallucination-guard/guard.mjs uninstall
ROOT="$(git rev-parse --show-toplevel 2>/dev/null)" || { echo "hallucination-guard: not in a work tree" >&2; exit 1; }
GUARD="$ROOT/hallucination-guard/guard.mjs"
if ! command -v node >/dev/null 2>&1; then
  echo "hallucination-guard: node not found - refusing (fail closed). Uninstall: remove this hook." >&2
  exit 1
fi
if [ ! -f "$GUARD" ]; then
  echo "hallucination-guard: $GUARD is missing - refusing (fail closed). To drop the guard, delete this hook file: $0" >&2
  exit 1
fi
exec node "$GUARD" hook ${name} "$@"
`;
}

function cmdInstall() {
  const { dir, mode } = effectiveHooksDir();
  out(`Hooks dir: ${dir}`);
  out(`Mode:      ${mode}`);
  fs.mkdirSync(dir, { recursive: true });
  for (const name of HOOK_NAMES) {
    const target = path.join(dir, name);
    if (fs.existsSync(target) && !fs.readFileSync(target, 'utf8').includes(SHIM_MARKER)) {
      die(`${target} already exists and is not ours. Merge manually (call "node hallucination-guard/guard.mjs hook ${name} \\"$@\\"" from it); nothing was changed.`);
    }
  }
  for (const name of HOOK_NAMES) {
    const target = path.join(dir, name);
    fs.writeFileSync(target, shimFor(name), { mode: 0o755 });
    fs.chmodSync(target, 0o755);
    out(`installed  ${name}`);
  }
  out('core.hooksPath was not modified.');
  return 0;
}

function cmdUninstall() {
  const { dir } = effectiveHooksDir();
  for (const name of HOOK_NAMES) {
    const target = path.join(dir, name);
    if (fs.existsSync(target) && fs.readFileSync(target, 'utf8').includes(SHIM_MARKER)) {
      fs.rmSync(target);
      out(`removed    ${name}`);
    } else out(`skipped    ${name} (not ours or absent)`);
  }
  return 0;
}

function cmdStatus() {
  const { dir, mode } = effectiveHooksDir();
  out(`Hooks dir: ${dir}  (${mode})`);
  for (const name of HOOK_NAMES) {
    const target = path.join(dir, name);
    let state = 'NOT INSTALLED';
    if (fs.existsSync(target)) {
      const ours = fs.readFileSync(target, 'utf8').includes(SHIM_MARKER);
      const exec = (fs.statSync(target).mode & 0o111) !== 0;
      state = !ours ? 'present but NOT ours' : exec ? 'installed' : 'installed but NOT executable';
    }
    out(`  ${name}: ${state}`);
  }
  out(`SMTP configured: ${process.env.SMTP_HOST ? 'yes' : 'no (alerts are saved locally, email NOT sent)'}`);
  out(`Alert recipient: ${process.env.HALLUCINATION_GUARD_ALERT_TO || DEFAULT_ALERT_TO}`);
  return cmdShow();
}

const HELP = `hallucination-guard - only allow files the task asked for

  allowlist set --task "<label>" --why "<user's words>" <path>...   replace allowlist (exact files only)
  allowlist add --why "<user's words>" <path>...                    append to allowlist
  allowlist show | clear
  check [--staged | <path>...]    dry run, no alert
  alert --path <p>... --note "<what happened>"   record an unrequested file you created
  install | uninstall | status    git pre-commit / pre-push hooks
`;

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  switch (cmd) {
    case 'hook':
      return cmdHook(rest[0], rest.slice(1));
    case 'allowlist':
      return cmdAllowlist(rest[0], rest.slice(1));
    case 'show':
      return cmdShow();
    case 'check':
      return cmdCheck(rest);
    case 'alert':
      return cmdAlert(rest);
    case 'install':
      return cmdInstall();
    case 'uninstall':
      return cmdUninstall();
    case 'status':
      return cmdStatus();
    case undefined:
    case 'help':
    case '--help':
      out(HELP);
      return 0;
    default:
      err(HELP);
      return die(`unknown command: ${cmd}`);
  }
}

main().then(
  (code) => process.exit(code ?? 0),
  (e) => {
    err(`hallucination-guard: unexpected error: ${e?.stack || e}`);
    process.exit(1);
  },
);
