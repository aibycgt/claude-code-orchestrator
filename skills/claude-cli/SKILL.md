---
name: claude-cli
description: Delegate coding, refactoring, code review, or isolated second-opinion tasks to Claude Code CLI headlessly via cli-runner. Use when the user asks to run Claude Code as a separate headless worker or wants a task executed or reviewed by a fresh Claude CLI session.
---

# claude-cli

Runs Anthropic Claude Code (`claude -p --output-format text`) headlessly through `cli-runner` with prompt delivery over stdin.

## Install & Auth

```bash
npm i -g @anthropic-ai/claude-code   # Windows / macOS / Linux
claude auth                           # or run `claude` interactively, or set ANTHROPIC_API_KEY
```

Verify availability before delegating:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli claude --check
```

## If Not Installed or Not Logged In

- Run `--check` first. On `NOT_INSTALLED`, tell the user to run `npm i -g @anthropic-ai/claude-code` and stop — do **not** install without explicit user OK.
- On `auth=MISSING`/`UNKNOWN` before first use, or `warn=auth_required` after a run, give the user these steps to run in their **own terminal** (Claude's shell is non-interactive; never ask for or accept API keys in chat):
  1. Run `claude` interactively (or `claude auth` / `claude setup-token`) in your own terminal to sign in.
  2. Or set `ANTHROPIC_API_KEY` (bash: `export ANTHROPIC_API_KEY=...`; PowerShell: `$env:ANTHROPIC_API_KEY="..."`).
  3. Re-run `--check` once signed in (`claude doctor` also checks installation health).

## Run via Bash Tool (`run_in_background: true`)

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli claude \
  --mode edit \
  --cwd . \
  --prompt-file /tmp/claude-task.md \
  --verify "npm test"
```

Use `--prompt "..."` for short tasks or `--prompt-file` for longer instructions. Pass `--add-dir <dir>` (repeatable) if Claude needs tool access outside `--cwd`.

## Modes

| Mode | Claude flags | Use when |
| --- | --- | --- |
| `plan` | `--permission-mode plan` | Read-only audits, code reviews, architecture plans (no edits) |
| `edit` | `--permission-mode acceptEdits` | Auto-approve file edits in workspace (default) |
| `full` | `--dangerously-skip-permissions` | Bypass all permission checks (isolated sandboxes + explicit user consent only) |

## Models (examples)

Examples only — confirm current aliases/IDs with `claude --help` before specifying `--model`:
- `sonnet` / `opus` / `fable` (or a full model ID)

Omit `--model` to use the user's configured default.

## Continue / Fix Round

Resume the most recent Claude conversation in the same `--cwd` with `--continue`:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli claude --mode edit --continue --cwd . \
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
- <Style/security constraints; do not invoke nested claude-cli runs>
## Verify
- Run: <test or lint command>
## Reply format
- Brief bullet summary of changes, commands run, and open risks.
```

## Post-Run Review Checklist

1. Check `AGENT_RUN ... outcome=DONE exit=0` and `verify=PASS`.
2. Inspect `changed=` and run `git diff` to audit every edit.
3. Confirm `leaks=0`; inspect any flagged `file:line(type)` immediately.
4. Read the response tail or `<out>/response.md`.

## Quirks & Safety

- Prompt is piped on stdin to `claude -p --output-format text`, avoiding Windows argv limits.
- The adapter strips `CLAUDECODE` and `CLAUDE_CODE_ENTRYPOINT` from the child environment so `claude -p` can run from inside a Claude Code session.
- **Recursion & cost risk:** Spawning Claude Code from Claude Code doubles token/API spend and can recurse if the child invokes `claude-cli` again. Always tell the child prompt not to spawn sub-CLIs, consider passing `--extra "--max-budget-usd <n>"` or `--extra "--disable-slash-commands"`, and confirm with the user before nesting.
- `-p` skips the workspace trust dialog; only run in trusted directories.
- **Safety:** Never pass secrets, API keys, or `.env` contents in prompts. Only use `--mode full` (`--dangerously-skip-permissions`) in isolated sandboxes with explicit user approval.
