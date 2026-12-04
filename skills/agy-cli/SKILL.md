---
name: agy-cli
description: Delegate coding, planning, or review tasks to Google Antigravity CLI (agy) headlessly via cli-runner. Use when the user asks to run agy / Antigravity CLI or wants a task delegated to Antigravity.
---

# agy-cli

Runs Google Antigravity CLI (`agy`) headlessly through `cli-runner` (native binary, direct spawn without shell).

## Install & Auth

```bash
# Install Antigravity CLI per Google Antigravity documentation, then sign in:
agy login   # or authenticate via Antigravity CLI setup
```

Verify availability before delegating:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli agy --check
```

## If Not Installed or Not Logged In

- Run `--check` first. On `NOT_INSTALLED`, tell the user to install Antigravity CLI per Google Antigravity documentation and stop — do **not** install without explicit user OK.
- On `auth=MISSING`/`UNKNOWN` before first use, or `warn=auth_required` after a run, give the user these steps to run in their **own terminal** (Claude's shell is non-interactive; never ask for or accept API keys in chat):
  1. Run `agy` interactively once in your own terminal and sign in with your Google account.
  2. Run `agy usage` to confirm quota once signed in.
  3. Re-run `--check` once signed in.

## Run via Bash Tool (`run_in_background: true`)

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli agy \
  --mode edit \
  --cwd . \
  --prompt-file /tmp/agy-task.md \
  --verify "npm test"
```

Pass `--add-dir <dir>` (repeatable) if `agy` needs access to sibling directories.

## Modes

| Mode | agy flags | Use when |
| --- | --- | --- |
| `plan` | `--mode plan` | Read-only analysis, design, or review |
| `edit` | `--mode accept-edits` | Auto-approve file edits (default) |
| `full` | `--dangerously-skip-permissions` | Unattended shell + edits (explicit user consent only) |

## Models (examples)

Examples only — confirm valid model IDs with `agy --help` or `agy models` before passing `--model`:
- `gemini-2.5-pro` / `gemini-2.5-flash`

Omit `--model` to use the configured default.

## Continue / Fix Round

Resume the previous Antigravity session in the same directory with `--continue`:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli agy --mode edit --continue --cwd . \
  --prompt "Fix the failing assertion in test/api.test.mjs and rerun tests." \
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
- <Architecture, style, and security rules>
## Verify
- Run: <test command>
## Reply format
- Concise summary of modified files, checks run, and remaining risks.
```

## Post-Run Review Checklist

1. Confirm `AGENT_RUN ... outcome=DONE exit=0` and `verify=PASS`.
2. Inspect `changed=` and run `git diff` to verify all edits.
3. Confirm `leaks=0`; immediately inspect any flagged `file:line(type)`.
4. Review the response tail or `<out>/response.md`.

## Quirks & Safety
- `plan` mode can read files but cannot run shell commands (auto-denied in headless mode → `warn=empty_response`). Paste needed context into the prompt, or use `edit` mode.

- Prompt is passed via `-p <prompt>` in argv; `cli-runner` fails fast if the prompt exceeds 28,000 chars. For huge specs, write a brief file in the repo and reference its path.
- Native `.exe` on Windows — spawned directly without `cmd.exe`.
- **Safety:** Never send secrets or `.env` contents in prompts. Use `--mode full` (`--dangerously-skip-permissions`) only when the user explicitly agrees.
