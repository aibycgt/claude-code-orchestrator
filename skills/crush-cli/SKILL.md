---
name: crush-cli
description: Delegate coding, refactoring, or code review tasks to Charm Crush CLI headlessly via cli-runner. Use when the user asks to run Crush or wants a task executed or reviewed by Charm Crush.
---

# crush-cli

Runs Charm Crush (`crush run --quiet`) headlessly through `cli-runner` with prompt delivery over stdin.

## Install & Auth

```bash
npm i -g @charmland/crush   # Windows / macOS / Linux
crush login                 # authenticate with a platform/provider
```

Verify availability before delegating:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli crush --check
```

## If Not Installed or Not Logged In

- Run `--check` first. On `NOT_INSTALLED`, tell the user to run `npm i -g @charmland/crush` and stop — do **not** install without explicit user OK.
- On `auth=MISSING`/`UNKNOWN` before first use, or `warn=auth_required` after a run, give the user these steps to run in their **own terminal** (Claude's shell is non-interactive; never ask for or accept API keys in chat):
  1. Run `crush login` in your own terminal to log in to a platform/provider.
  2. Or configure a provider API key in Crush's config directory (run `crush dirs` to see config paths).
  3. Re-run `--check` once configured (`crush models` lists available models).

## Run via Bash Tool (`run_in_background: true`)

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli crush \
  --mode edit \
  --cwd . \
  --prompt-file /tmp/crush-task.md \
  --verify "npm test"
```

Use `--prompt "..."` for short tasks or `--prompt-file` for longer instructions.

## Modes

| Mode | Crush flags | Use when |
| --- | --- | --- |
| `plan` | `--normal` *(prompt-enforced only)* | Read-only reviews/plans; overrides any `yolo`/`sysadmin` config default and passes no auto-approve flag |
| `edit` | `-y` | Skip permission prompts while blocking dangerous commands (Crush's most limited auto mode; default) |
| `full` | `-yy` | Sysadmin mode: skip permission prompts and allow dangerous commands too (explicit user consent only) |

## Models (examples)

Run `crush models` to list available models from configured providers. `--model` accepts `model` or `provider/model` to disambiguate across providers.

Omit `--model` to use Crush's configured default.

## Continue / Fix Round

Resume the most recent Crush session with `--continue`:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli crush --mode edit --continue --cwd . \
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
2. Inspect `changed=` and run `git diff` to audit every edit.
3. Confirm `leaks=0`; inspect any flagged `file:line(type)` immediately.
4. Read the response tail or `<out>/response.md`.

## Quirks & Safety

- Prompt is piped on stdin to `crush run --quiet --cwd <cwd>`, avoiding Windows argv limits and spinner noise.
- **`plan` is prompt-enforced only:** Crush has no dedicated read-only mode flag. `--normal` overrides any `yolo`/`sysadmin` `default_mode` so commands are not auto-approved, but always instruct Crush not to edit files and check `changed=0`.
- **`edit` (`-y`) scope:** `-y` skips permission prompts for non-dangerous commands as well as edits (Crush has no edit-only auto flag); keep prompts tightly scoped.
- `--add-dir` is not supported by Crush CLI and is ignored.
- Pass `--extra "--reasoning-effort <level>"` if needed for reasoning-capable models.
- **Safety:** Never pass secrets or `.env` contents in prompts. Only use `--mode full` (`-yy`) with explicit user approval.
