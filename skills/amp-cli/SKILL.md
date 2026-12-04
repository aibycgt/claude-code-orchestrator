---
name: amp-cli
description: Delegate coding, refactoring, or code review tasks to Sourcegraph Amp CLI headlessly via cli-runner. Use when the user asks to run Amp or wants a task executed or reviewed by Sourcegraph Amp.
---

# amp-cli

Runs Sourcegraph Amp (`amp -x`) headlessly through `cli-runner` with prompt delivery over stdin.

## Install & Auth

```bash
npm i -g @sourcegraph/amp   # Windows / macOS / Linux
amp login                   # or set AMP_API_KEY
```

Verify availability before delegating:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli amp --check
```

## If Not Installed or Not Logged In

- Run `--check` first. On `NOT_INSTALLED`, tell the user to run `npm i -g @sourcegraph/amp` and stop — do **not** install without explicit user OK.
- On `auth=MISSING`/`UNKNOWN` before first use, or `warn=auth_required` after a run, give the user these steps to run in their **own terminal** (Claude's shell is non-interactive; never ask for or accept API keys in chat):
  1. Run `amp login` in your own terminal to sign in to Amp.
  2. Or set `AMP_API_KEY` (create a token at `/settings/security#access-token` on your Amp server; bash: `export AMP_API_KEY=...`; PowerShell: `$env:AMP_API_KEY="..."`).
  3. Re-run `--check` once signed in (`amp account list` shows saved accounts).

## Run via Bash Tool (`run_in_background: true`)

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli amp \
  --mode edit \
  --cwd . \
  --prompt-file /tmp/amp-task.md \
  --verify "npm test"
```

Use `--prompt "..."` for short tasks or `--prompt-file` for longer instructions.

## Modes

| Mode | Amp flags | Use when |
| --- | --- | --- |
| `plan` | *(none — prompt-enforced only)* | Read-only reviews or plans; instruct Amp not to edit files or run commands |
| `edit` | *(none — uses `amp.permissions` config)* | Scoped edits governed by `~/.config/amp/settings.json` (default) |
| `full` | *(none — no CLI flag in `amp --help`)* | Unattended runs; configure `amp.dangerouslyAllowAll` in settings or pass `--extra "--settings-file <path>"` with user consent |

## Models (examples)

Examples only — confirm available `provider/name` models with `amp --help` before specifying `--model`:
- `openai/gpt-6-astra`

Omit `--model` to use Amp's default. Amp's own `--mode` flag (`low|medium|high|ultra|claude-code`) selects agent/model tier and can be passed via `--extra "-m <tier>"`.

## Continue / Fix Round

Continue the last Amp thread with `--continue` (maps to `amp last ... -x`):
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli amp --mode edit --continue --cwd . \
  --prompt "Fix the failing unit test in src/parser.test.js; keep existing API." \
  --verify "npm test"
```

## Prompt Template

```markdown
## Goal
<Concrete outcome in 1-3 sentences>
## Files
- Focus on: <paths>
- Do not modify: <paths>
## Constraints
- <For plan mode: state explicitly "Do not edit any files or run shell commands.">
- <Style and security constraints>
## Verify
- Run: <test or lint command>
## Reply format
- Brief bullet summary of changes, commands run, and open risks.
```

## Post-Run Review Checklist

1. Confirm `AGENT_RUN ... outcome=DONE exit=0` and `verify=PASS`.
2. Inspect `changed=` and run `git diff` to audit every edit (especially after `plan` mode since it is prompt-enforced).
3. Confirm `leaks=0`; inspect any flagged `file:line(type)` immediately.
4. Read the response tail or `<out>/response.md`.

## Quirks & Safety

- Prompt is piped on stdin to `amp --no-color --no-ide -x`, printing only the last assistant message and avoiding Windows argv limits.
- **No CLI read-only/permission flags:** `plan` is **prompt-enforced only** — always instruct Amp not to edit files and verify `changed=0` afterwards. Tool permissions (`amp.permissions`, `amp.tools.disable`, `amp.dangerouslyAllowAll`) are configured in `~/.config/amp/settings.json`.
- **Login preflight:** without `AMP_API_KEY` or saved credentials (`~/.local/share/amp/secrets.json`), `amp -x` would start a browser device-login flow by itself. The runner blocks such runs with `outcome=AUTH_REQUIRED`; ask the user to run `amp login` in their own terminal.
- `--add-dir` is not supported by Amp CLI and is ignored.
- Threads are archived after `-x` unless `--extra "--no-archive-after-execute"` is passed.
- **Safety:** Never pass secrets or `.env` contents in prompts. Only enable `amp.dangerouslyAllowAll` with explicit user approval.
