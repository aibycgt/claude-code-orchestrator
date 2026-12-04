---
name: droid-cli
description: Delegate coding, refactoring, or code review tasks to Factory Droid CLI headlessly via cli-runner. Use when the user asks to run Droid / Factory CLI or wants a task executed or reviewed by Factory Droid.
---

# droid-cli

Runs Factory Droid (`droid exec --output-format text`) headlessly through `cli-runner` with prompt delivery over stdin.

## Install & Auth

```bash
curl -fsSL https://app.factory.ai/cli | sh              # macOS / Linux
irm https://app.factory.ai/cli/windows | iex            # Windows PowerShell
# Create key at https://app.factory.ai/settings/api-keys and set FACTORY_API_KEY
```

Verify availability before delegating:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli droid --check
```

## If Not Installed or Not Logged In

- Run `--check` first. On `NOT_INSTALLED`, tell the user to install Factory Droid (`curl -fsSL https://app.factory.ai/cli | sh` on macOS/Linux, or `irm https://app.factory.ai/cli/windows | iex` in Windows PowerShell) and stop — do **not** install without explicit user OK.
- On `auth=MISSING`/`UNKNOWN` before first use, or `warn=auth_required` after a run, give the user these steps to run in their **own terminal** (Claude's shell is non-interactive; never ask for or accept API keys in chat):
  1. Create an API key at `https://app.factory.ai/settings/api-keys` and set `FACTORY_API_KEY` (bash: `export FACTORY_API_KEY=...`; PowerShell: `$env:FACTORY_API_KEY="..."`).
  2. Or run `droid` interactively in your own terminal to sign in; run `droid doctor` to diagnose auth and setup.
  3. Re-run `--check` once configured.

## Run via Bash Tool (`run_in_background: true`)

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli droid \
  --mode edit \
  --cwd . \
  --prompt-file /tmp/droid-task.md \
  --verify "npm test"
```

Use `--prompt "..."` for short tasks or `--prompt-file` for longer instructions.

## Modes

| Mode | Droid flags | Use when |
| --- | --- | --- |
| `plan` | *(default — no autonomy flags)* | Built-in read-only mode: file reads and git inspection only, no modifications |
| `edit` | `--auto low` | Low-risk file creation/edits only; blocks system changes and package installs (default) |
| `full` | `--skip-permissions-unsafe` | Bypass all permission checks (isolated sandboxes + explicit user consent only) |

For local builds, tests, or git commits inside Droid, pass `--extra "--auto medium"` (or `--extra "--auto high"` for deployments) instead of `--mode edit`/`--mode full` (do not combine `--auto` with `--mode full`).

## Models (examples)

Examples only — confirm current IDs with `droid exec --help` before specifying `--model`:
- `claude-opus-5-5` (default) / `claude-sonnet-5` / `gpt-5.4` / `auto`

Omit `--model` to use Droid's default model.

## Continue / Fix Round

`droid exec` does not have a `--continue` / `--last` flag (those exist only on interactive `droid`). To continue an existing headless session, pass its session ID via `--extra "-s <session-id>"`:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli droid --mode edit --cwd . \
  --extra "-s <session-id>" \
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

- Prompt is piped on stdin to `droid exec --output-format text --cwd <cwd>`, avoiding Windows argv limits.
- `droid exec` defaults to strict read-only mode when no autonomy flag is passed (`plan` mode).
- `--continue` has no effect on `droid exec`; use `--extra "-s <session-id>"` (or `--extra "--fork <session-id>"`) to continue a specific session.
- `--add-dir` is not supported by Droid CLI and is ignored.
- `--skip-permissions-unsafe` (`--mode full`) cannot be combined with `--auto`.
- **Safety:** Never pass secrets or `.env` contents in prompts. Only use `--mode full` in isolated environments (containers/VMs) with explicit user approval.
