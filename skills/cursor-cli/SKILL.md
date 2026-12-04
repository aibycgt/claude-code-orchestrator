---
name: cursor-cli
description: Delegate coding, refactoring, or code review tasks to Cursor Agent CLI headlessly via cli-runner. Use when the user asks to run Cursor / cursor-agent or wants a task executed by Cursor CLI.
---

# cursor-cli

Runs Cursor Agent CLI (`cursor-agent` or `agent`) headlessly through `cli-runner`.

## Install & Auth

```bash
curl https://cursor.com/install -fsS | bash   # or see Cursor CLI docs for Windows
cursor-agent login                            # or set CURSOR_API_KEY
```

Verify availability before delegating:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli cursor --check
```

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

Resume the previous Cursor CLI session with `--continue` (maps to `--resume`):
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
- Prompt is passed as a positional argv argument (`-p --output-format text ... <prompt>`); `cli-runner` enforces a 28,000-char limit.
- Because Cursor CLI uses `--force` for headless edits, treat `edit` carefully and never bypass scope constraints.
- **Safety:** Never pass secrets or `.env` contents in prompts. Only use `--mode full` (or broad shell edits) when the user explicitly agrees.
