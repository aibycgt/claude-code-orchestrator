---
name: qwen-cli
description: Delegate coding, refactoring, or code review tasks to Qwen Code CLI headlessly via cli-runner. Use when the user asks to run Qwen / qwen-code or wants a task executed by Qwen CLI.
---

# qwen-cli

Runs Qwen Code CLI (`qwen`, Gemini CLI fork) headlessly through `cli-runner` with prompt delivery over stdin.

## Install & Auth

```bash
npm i -g @qwen-code/qwen-code
qwen   # interactive login, or set OPENAI_API_KEY / DASHSCOPE_API_KEY
```

Verify availability before delegating:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli qwen --check
```

## If Not Installed or Not Logged In

- Run `--check` first. On `NOT_INSTALLED`, tell the user to run `npm i -g @qwen-code/qwen-code` and stop — do **not** install without explicit user OK.
- On `auth=MISSING`/`UNKNOWN` before first use, or `warn=auth_required` after a run, give the user these steps to run in their **own terminal** (Claude's shell is non-interactive; never ask for or accept API keys in chat):
  1. Run `qwen` interactively in your own terminal and choose Qwen OAuth (opens browser).
  2. Or set `OPENAI_API_KEY`, `OPENAI_BASE_URL`, and `OPENAI_MODEL` (bash: `export OPENAI_API_KEY=...`; PowerShell: `$env:OPENAI_API_KEY="..."`) for an OpenAI-compatible endpoint.
  3. Re-run `--check` once configured.

## Run via Bash Tool (`run_in_background: true`)

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli qwen \
  --mode edit \
  --cwd . \
  --prompt-file /tmp/qwen-task.md \
  --verify "npm test"
```

Pass `--add-dir <dir>` (repeatable) to forward `--include-directories` for extra folders.

## Modes

| Mode | Qwen flags | Use when |
| --- | --- | --- |
| `plan` | `--approval-mode plan` | Read-only audit, planning, or review |
| `edit` | `--approval-mode auto-edit` | Auto-approve file edits (default) |
| `full` | `--approval-mode yolo` | Auto-approve all tool/shell calls (explicit user consent only) |

## Models (examples)

Examples only — confirm current model IDs with `qwen --help` or provider docs before passing `--model`:
- `qwen3-coder-plus` / `qwen3-coder-480b`

Omit `--model` to use the user's configured default.

## Continue / Fix Round

Resume the latest Qwen session with `--continue`:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli qwen --mode edit --continue --cwd . \
  --prompt "Fix the type error reported by verify without changing public exports." \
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
- <Compatibility, style, and security constraints>
## Verify
- Run: <test command>
## Reply format
- Concise summary of files changed, commands run, and caveats.
```

## Post-Run Review Checklist

1. Confirm `AGENT_RUN ... outcome=DONE exit=0` and `verify=PASS`.
2. Inspect `changed=` and run `git diff` to review every edit.
3. Confirm `leaks=0`; inspect any flagged `file:line(type)` before keeping changes.
4. Read the response tail or `<out>/response.md` (and `<out>/stderr.log` if failed).

## Quirks & Safety

- Passes `-p "Follow the instructions provided on stdin."` with the full prompt on stdin (avoids Windows argv limits and `.cmd` quoting issues).
- Unlike Gemini CLI, uses `auto-edit` (hyphen), `--continue`, and does **not** pass `--skip-trust`.
- `"No auth type is selected"` → run `qwen` interactively once in your terminal and pick an auth type, or set `OPENAI_API_KEY`, `OPENAI_BASE_URL`, and `OPENAI_MODEL` and pass `--extra "--auth-type openai"`.
- **Safety:** Never pass secrets or `.env` files in prompts. Only use `--mode full` (`yolo`) after explicit user approval.
