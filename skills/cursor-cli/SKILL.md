---
name: cursor-cli
description: Delegate coding, refactoring, or code review tasks to Cursor Agent CLI headlessly via cli-runner. Use when the user asks to run Cursor / cursor-agent or wants a task executed by Cursor CLI.
---

# cursor-cli

Runs Cursor Agent CLI (`cursor-agent` or `agent`) headlessly through `cli-runner`.

## Install & Auth

```bash
curl https://cursor.com/install -fsS | bash              # macOS / Linux
irm 'https://cursor.com/install?win32=true' | iex         # Windows PowerShell (%LOCALAPPDATA%\cursor-agent; open a new terminal for PATH)
cursor-agent login                                        # or set CURSOR_API_KEY
```

Verify availability before delegating:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli cursor --check
```

## If Not Installed or Not Logged In

- Run `--check` first. On `NOT_INSTALLED`, tell the user to install Cursor CLI (`curl https://cursor.com/install -fsS | bash` on macOS/Linux, or `irm 'https://cursor.com/install?win32=true' | iex` in Windows PowerShell, which installs to `%LOCALAPPDATA%\cursor-agent` and updates user `PATH` — new terminals are needed to pick up `PATH`) and stop — do **not** install without explicit user OK.
- On `auth=MISSING`/`UNKNOWN` before first use, or `warn=auth_required` after a run, give the user these steps to run in their **own terminal** (Claude's shell is non-interactive; never ask for or accept API keys in chat):
  1. Run `cursor-agent login` in your own terminal (opens browser).
  2. Run `cursor-agent status` to confirm login.
  3. Or set `CURSOR_API_KEY` (bash: `export CURSOR_API_KEY=...`; PowerShell: `$env:CURSOR_API_KEY="..."`).
  4. Re-run `--check` once signed in.

## Run via Bash Tool (`run_in_background: true`)

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli cursor \
  --mode edit \
  --cwd . \
  --prompt-file /tmp/cursor-task.md \
  --verify "npm test"
```

## Modes

| Mode | Cursor flags | Use when |
| --- | --- | --- |
| `plan` | `--mode plan` | Read-only planning, audit, or code review |
| `edit` | `--force` | Auto-approve file edits/actions in headless print mode (default) |
| `full` | `--force` | Same `--force` flag (Cursor CLI has no separate edit vs full flag; confirm scope with user) |

## Models (examples)

Examples only — run `cursor-agent --help` or `cursor-agent models` to confirm current model IDs:
- `sonnet-4` / `gpt-5` / `auto`

Omit `--model` to use Cursor's default model.

## Continue / Fix Round

Resume the previous Cursor CLI session with `--continue` (maps to `--continue`):
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli cursor --mode edit --continue --cwd . \
  --prompt "Fix the failing unit test and keep existing function signatures." \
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
- <Style, compatibility, and security constraints>
## Verify
- Run: <test command>
## Reply format
- Bullet summary of changes, tests run, and any remaining risks.
```

## Post-Run Review Checklist

1. Confirm `AGENT_RUN ... outcome=DONE exit=0` and `verify=PASS`.
2. Inspect `changed=` and run `git diff` to audit every edit.
3. Confirm `leaks=0`; inspect any flagged `file:line(type)` before accepting changes.
4. Read the response tail or `<out>/response.md`.

## Quirks & Safety

- Resolves `cursor-agent` first, then falls back to `agent` on PATH.
- Always passes `--trust` so headless runs do not block on the workspace-trust prompt.
- Prompt is passed as a positional argv argument (`-p --output-format text --trust ... <prompt>`); `cli-runner` enforces a 28,000-char limit.
- **Windows launcher bypass:** `cursor-agent.cmd` chains through PowerShell (`cursor-agent.ps1`) to `versions/<latest>/node.exe` `index.js`. On Windows, the adapter's `resolveLauncher` hook spawns the newest `versions/<ver>/node.exe` + `index.js` directly (with `CURSOR_INVOKED_AS`), so multi-line prompts work without `cmd.exe`.
- **Status exit-code quirk:** `cursor-agent status` prints `Not logged in` and exits `0`; `--check` captures status output and reports `auth=MISSING (status output: not logged in)`.
- Because Cursor CLI uses `--force` for headless edits, treat `edit` carefully and never bypass scope constraints.
- **Safety:** Never pass secrets or `.env` contents in prompts. Only use `--mode full` (or broad shell edits) when the user explicitly agrees.
