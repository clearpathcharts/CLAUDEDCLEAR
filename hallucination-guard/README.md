# Hallucination guard

One job: stop this repo from receiving files nobody asked for.

Before an agent edits anything, the exact files the task may touch are recorded in an allowlist. Git `pre-commit` and `pre-push` hooks refuse any commit or push that touches a path not on it. A refusal prints the blocked paths, saves an alert record, and emails the founder when SMTP is configured.

No dependencies. Plain Node (`guard.mjs`). The always-apply Cursor rule is `.cursor/rules/hallucination-guard.mdc`.

## Install the hooks (once per clone)

```bash
npm run hallucination-guard:install
# same as: node hallucination-guard/guard.mjs install
npm run test:hallucination-guard   # optional local self-test (also runs in CI)
node hallucination-guard/guard.mjs status     # confirm
```

Hooks live in `.git/`, so every fresh clone or cloud VM must run `install` itself. `AGENTS.md` carries the one-line setup note so agents do not skip it. CI runs `npm run test:hallucination-guard` on every PR to `main`.

- `install` never changes `core.hooksPath`. It writes `pre-commit` and `pre-push` into the hooks directory git actually uses. Inside Cursor Cloud Agents, `core.hooksPath` points at Cursor's dispatcher (secrets scanner, co-author hook); the guard installs into the original hooks directory the dispatcher chains to, so both keep working.
- It refuses to overwrite a hook that is not its own.
- Remove with `node hallucination-guard/guard.mjs uninstall`.
- The hooks fail closed: if `node` or `guard.mjs` is missing they refuse, and tell you how to uninstall.

## Set the allowlist (before any edit)

Exact repo-relative files only. No wildcards, no directories. `--why` is mandatory: quote the user's words, or say `required by <file the user named>`.

```bash
node hallucination-guard/guard.mjs allowlist set \
  --task "fix neurodivergent search freeze" \
  --why "founder: 'fix the search freeze in the neurodivergent desk'" \
  src/components/SomeFile.tsx src/components/OtherFile.tsx

node hallucination-guard/guard.mjs allowlist add --why "required by SomeFile.tsx import" src/lib/helper.ts
node hallucination-guard/guard.mjs allowlist show
node hallucination-guard/guard.mjs allowlist clear
```

- With **no allowlist, everything is blocked** (fail closed).
- Keep the allowlist until the work is pushed; `pre-push` checks the same list against every commit being pushed.
- The monitor's own files (`hallucination-guard/*`, `.cursor/rules/hallucination-guard.mdc`) are ordinary files: add them to the allowlist to commit them.
- Never committable, even if listed: `.env*` (except `.env.example`), `hallucination-guard/allowlist.json`, `hallucination-guard/alerts/*`. These runtime files are git-ignored by `hallucination-guard/.gitignore`.

Dry run: `node hallucination-guard/guard.mjs check` (staged files) or `check <path>...`.

## What a block does

1. Prints each blocked path and why. Exit code is non-zero, so git aborts.
2. Saves `hallucination-guard/alerts/<timestamp>-<source>-<id>.json` (paths, branch, head, task, email result).
3. Emails `clearpathcharts@gmail.com` if SMTP is configured. Otherwise prints `EMAIL NOT SENT ... SMTP not configured` and keeps the local record.

An agent that notices it created an unrequested file runs (once), then stops:

```bash
node hallucination-guard/guard.mjs alert --path path/to/stray.md --note "what happened"
```

## Email settings (environment variables only)

Read from the shell environment. Hooks do not load `.env`. Nothing secret is stored in the repo. Names are listed in `.env.example`.

`SMTP_HOST` (required to send), `SMTP_PORT` (587), `SMTP_SECURE` (`true` for TLS), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, plus `HALLUCINATION_GUARD_ALERT_TO` (default `clearpathcharts@gmail.com`) and `HALLUCINATION_GUARD_ALERT_FROM` (default `SMTP_FROM`, then `SMTP_USER`).

To send from a local shell with your `.env`: `set -a; . ./.env; set +a`. Email needs `nodemailer` (already a project dependency; run `npm install`). If it is missing, the alert is still saved and the guard says email was not sent.

## Self-test

```bash
node hallucination-guard/selftest.mjs
```

Runs everything inside a throwaway clone that is deleted afterwards. It does not touch your branch or `.git/hooks`.

## Limits (honest)

- `git commit --no-verify` / `git push --no-verify` skip client hooks. The rule forbids them, but a determined actor can still bypass. A server-side check (branch protection or CI) would be the only hard stop; this guard deliberately does not change either.
- The allowlist is a local file the agent could also edit. The mandatory `--why` and the saved alert make that visible; they do not make it impossible.
- Hooks only run in clones where `install` has been run.
- Rebases and cherry-picks run `pre-commit` as normal commits, so their paths must be allowlisted too.
