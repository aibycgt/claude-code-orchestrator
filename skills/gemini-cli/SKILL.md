---
name: gemini-cli
description: Delegate coding, large-context analysis, or review tasks to Google Gemini CLI headlessly via cli-runner. Use when the user asks to run Gemini CLI or wants a second opinion or implementation from Gemini.
---

# gemini-cli

Runs Google Gemini CLI (`gemini`) headlessly through `cli-runner` with prompt delivery over stdin.

## Install & Auth

```bash
npm i -g @google/gemini-cli
export GEMINI_API_KEY=...   # recommended; free "Login with Google" may be rejected (IneligibleTierError)
gemini                      # or interactive login for eligible accounts
```

Verify availability before delegating:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli gemini --check
```

## Run via Bash Tool (`run_in_background: true`)

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli gemini \
  --mode edit \
  --cwd . \
  --prompt-file /tmp/gemini-task.md \
  --verify "npm test"
```

Use `--add-dir <dir>` (repeatable) to pass `--include-directories` for extra folders outside `--cwd`.

## Modes

| Mode | Gemini flags | Use when |
| --- | --- | --- |
| `plan` | `--approval-mode plan` | Read-only review, analysis, or planning |
| `edit` | `--approval-mode auto_edit` | Auto-approve file edits (default) |
| `full` | `--approval-mode yolo` | Auto-approve all tool/shell calls (explicit user consent only) |

## Models (examples)

Examples only — confirm current model IDs with `gemini --help` or Gemini CLI docs before specifying `--model`:
- `gemini-2.5-pro` / `gemini-2.5-flash`

Omit `--model` to use the CLI's default routing.

## Continue / Fix Round

Resume the latest Gemini CLI session with `--continue` (maps to `--resume latest`):
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli gemini --mode edit --continue --cwd . \
  --prompt "Address the lint errors reported by verify and re-check." \
  --verify "npm run lint && npm test"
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
- Bullet list of edited files, verification results, and caveats.
```

## Post-Run Review Checklist

1. Confirm `AGENT_RUN ... outcome=DONE exit=0` and `verify=PASS`.
2. Review `changed=` and run `git diff` to inspect all modifications.
3. Confirm `leaks=0`; inspect any flagged `file:line(type)` before accepting changes.
4. Read the response tail or `<out>/response.md` (and `<out>/stderr.log` on failure).

## Quirks & Safety

- Passes `-p "Follow the instructions provided on stdin."` with the full prompt on stdin to avoid Windows argv limits and `.cmd` quoting issues.
- Passes `--skip-trust` for unattended folder execution; if an older/newer Gemini CLI rejects it, check `gemini --help`.
- **Safety:** Never include secrets, tokens, or `.env` contents in prompts. Use `--mode full` (`yolo`) only when the user explicitly agrees.
