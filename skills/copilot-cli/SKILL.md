---
name: copilot-cli
description: Delegate coding, refactoring, or code review tasks to GitHub Copilot CLI headlessly via cli-runner. Use when the user asks to run Copilot CLI or wants a task executed or reviewed by GitHub Copilot.
---

# copilot-cli

Runs GitHub Copilot CLI (`copilot -p ... -s --no-color`) headlessly through `cli-runner` with prompt delivery via argv (`-p`).

## Install & Auth

```bash
npm i -g @github/copilot   # Windows / macOS / Linux
copilot login              # authenticate with GitHub Copilot
```

Verify availability before delegating:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli copilot --check
```

## If Not Installed or Not Logged In

- Run `--check` first. On `NOT_INSTALLED`, tell the user to run `npm i -g @github/copilot` and stop — do **not** install without explicit user OK.
- On `auth=MISSING`/`UNKNOWN` before first use, or `warn=auth_required` after a run, give the user these steps to run in their **own terminal** (Claude's shell is non-interactive; never ask for or accept tokens in chat):
  1. Run `copilot login` in your own terminal to authenticate with GitHub Copilot.
  2. Or run `copilot help environment` to see supported token environment variables.
  3. Re-run `--check` once signed in.

## Run via Bash Tool (`run_in_background: true`)

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli copilot \
  --mode edit \
  --cwd . \
  --prompt-file /tmp/copilot-task.md \
  --verify "npm test"
```

Pass `--add-dir <dir>` (repeatable) if Copilot needs file access to additional directories.

## Modes

| Mode | Copilot flags | Use when |
| --- | --- | --- |
| `plan` | `--mode plan` | Read-only planning, audits, or code review (no allow flags; writes/shell denied) |
| `edit` | `--allow-tool=write` | Auto-approve file edits only; shell commands remain denied (default) |
| `full` | `--allow-all` | Enable all permissions: tools, paths, and URLs (explicit user consent only) |

## Models (examples)

Examples only — confirm available models with `copilot --help` before specifying `--model`:
- `auto` / `gpt-5.6-sol`

Omit `--model` to use Copilot's configured default.

## Continue / Fix Round

Resume the most recent Copilot session with `--continue`:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli copilot --mode edit --continue --cwd . \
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
- <Style, compatibility, and security constraints>
## Verify
- Describe expected tests; runner executes --verify after exit.
## Reply format
- Brief bullet summary of changes and open risks.
```

## Post-Run Review Checklist

1. Confirm `AGENT_RUN ... outcome=DONE exit=0` and `verify=PASS`.
2. Inspect `changed=` and run `git diff` to audit every edit.
3. Confirm `leaks=0`; inspect any flagged `file:line(type)` immediately.
4. Read the response tail or `<out>/response.md`.

## Quirks & Safety

- Prompt is passed via `-p <prompt>` (argv); `cli-runner` enforces a 28,000-char limit. For large specs, write a file in the repo and reference it.
- Passes `-s` (`--silent`, omits stats) and `--no-color` for clean scripting output.
- In `edit` mode (`--allow-tool=write`), Copilot can edit files but cannot run shell commands; allow specific shell commands via `--extra "--allow-tool='shell(npm:*)'"` or all tools via `--extra "--allow-all-tools"` when needed.
- Repo config (`.github/skills`, hooks, MCP) is not auto-trusted; pass `--extra "--trust-folder"` only in trusted repositories.
- `--add-dir` also loads the added directory's `.github/skills` and `.github/agents` as trusted configuration — only add trusted directories.
- **Safety:** Never pass secrets or `.env` contents in prompts. Only use `--mode full` (`--allow-all`) with explicit user approval.
