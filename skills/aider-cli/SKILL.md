---
name: aider-cli
description: Delegate targeted file edits or ask-mode code analysis to Aider CLI headlessly via cli-runner. Use when the user asks to run Aider or wants scoped edits across an explicit list of files.
---

# aider-cli

Runs Aider (`aider`) headlessly through `cli-runner` with prompt delivery via `--message-file <out>/prompt.md`.

## Install & Auth

```bash
pip install aider-install && aider-install   # or pipx install aider-chat
# Set provider API key, e.g. OPENAI_API_KEY, ANTHROPIC_API_KEY, or DEEPSEEK_API_KEY
```

Verify availability before delegating:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli aider --check
```

## Run via Bash Tool (`run_in_background: true`)

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli aider \
  --mode edit \
  --cwd . \
  --files "src/parser.js,test/parser.test.js" \
  --prompt-file /tmp/aider-task.md \
  --verify "npm test"
```

Always list target files with `--files a,b` so Aider has exact file context without scanning unnecessary files.

## Modes

| Mode | Aider flags | Use when |
| --- | --- | --- |
| `plan` | `--chat-mode ask` | Read-only Q&A, review, or edit plan (no file changes) |
| `edit` | default edit mode + `--yes-always --no-auto-commits` | Targeted edits to `--files` (default) |
| `full` | same flags (`--yes-always --no-auto-commits`) | Unattended runs; combine with `--extra` only with explicit user consent |

## Models (examples)

Examples only — run `aider --list-models <prefix>` to confirm supported model IDs:
- `sonnet` / `gpt-4o` / `deepseek/deepseek-chat` / `openrouter/anthropic/claude-sonnet-4`

Omit `--model` to use Aider's configured default.

## Continue / Fix Round

Restore chat history for a follow-up round with `--continue` (maps to `--restore-chat-history`):
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli aider --mode edit --continue --cwd . \
  --files "src/parser.js,test/parser.test.js" \
  --prompt "Fix the failing empty-input test case." \
  --verify "npm test"
```

## Prompt Template

```markdown
## Goal
<Concrete outcome in 1-3 sentences>
## Files
- Only edit the attached files listed in --files.
## Constraints
- <API, style, and security constraints; do not commit>
## Verify
- Mention tests to run; runner executes --verify after exit.
## Reply format
- Brief bullet summary of changes and edge cases handled.
```

## Post-Run Review Checklist

1. Confirm `AGENT_RUN ... outcome=DONE exit=0` and `verify=PASS`.
2. Inspect `changed=` and run `git diff` (Aider runs with `--no-auto-commits` so edits stay unstaged for review).
3. Confirm `leaks=0`; inspect any flagged `file:line(type)` immediately.
4. Read the response tail or `<out>/response.md`.

## Quirks & Safety

- Reads prompt from `<out>/prompt.md` via `--message-file`, avoiding Windows argv limits.
- Always passes `--yes-always --no-auto-commits --no-pretty --no-stream` for clean headless output and reviewable diffs.
- **Safety:** Never pass `.env` or secret files via `--files` or in the prompt. Only use `--mode full` when the user explicitly agrees.
