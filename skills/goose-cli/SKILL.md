---
name: goose-cli
description: Delegate coding, refactoring, or code review tasks to Block/AAIF goose CLI headlessly via cli-runner. Use when the user asks to run goose or wants a task executed or reviewed by goose.
---

# goose-cli

Runs Block/AAIF goose (`goose run -i - -q --output-format text`) headlessly through `cli-runner` with prompt delivery over stdin.

## Install & Auth

```bash
# Windows (NOTE: NOT Pressly.Goose, which is an unrelated DB migration tool)
winget install AgenticAIFoundation.gooseCLI

# macOS / Linux
curl -fsSL https://github.com/aaif-goose/goose/releases/download/stable/download_cli.sh | CONFIGURE=false bash
# or: brew install block-goose-cli

goose configure   # choose provider and set credentials
```

Verify availability before delegating:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli goose --check
```

## If Not Installed or Not Logged In

- Run `--check` first. On `NOT_INSTALLED`, give the user the install command for their OS (on Windows, explicitly warn to use `AgenticAIFoundation.gooseCLI`, **not** `Pressly.Goose`) and stop — do **not** install without explicit user OK.
- On `auth=MISSING`/`UNKNOWN` before first use, or `warn=auth_required` after a run, give the user these steps to run in their **own terminal** (Claude's shell is non-interactive; never ask for or accept API keys in chat):
  1. Run `goose configure` in your own terminal to choose a provider (e.g. `openai`, `anthropic`, `ollama`, `databricks`) and set credentials.
  2. Run `goose doctor` to verify that Goose is configured and working.
  3. Re-run `--check` once configured.

## Run via Bash Tool (`run_in_background: true`)

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli goose \
  --mode edit \
  --cwd . \
  --prompt-file /tmp/goose-task.md \
  --verify "npm test"
```

Use `--prompt "..."` for short tasks or `--prompt-file` for longer instructions.

## Modes

| Mode | Goose flags | Use when |
| --- | --- | --- |
| `plan` | `GOOSE_MODE=chat` (env, set by runner) | Read-only: goose answers without calling tools |
| `edit` | *(none — uses configured goose settings)* | Scoped edits using configured extensions/provider (default) |
| `full` | *(none — same as `edit`)* | Unattended runs (confirm scope with user) |

## Models (examples)

Model IDs depend on the configured provider (`GOOSE_PROVIDER` / `GOOSE_MODEL`). Override the provider for one run with `--extra "--provider <name>"` alongside `--model <id>` (providers listed in `goose run --help` include `openai`, `anthropic`, `ollama`, `databricks`, `gemini-cli`, `claude-code`).

Omit `--model` to use Goose's configured default.

## Continue / Fix Round

Continue from the previous Goose run with `--continue` (maps to `--resume`):
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli goose --mode edit --continue --cwd . \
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
2. Inspect `changed=` and run `git diff` to audit every edit (`edit` and `full` both run tools without approval).
3. Confirm `leaks=0`; inspect any flagged `file:line(type)` immediately.
4. Read the response tail or `<out>/response.md`.

## Quirks & Safety

- Prompt is piped on stdin via `goose run -i - -q --output-format text`, avoiding Windows argv limits and suppressing non-response output.
- **Modes via env:** the runner sets `GOOSE_MODE=chat` for `plan` (no tool calls) and `GOOSE_MODE=auto` for `edit`/`full` (headless runs cannot answer approval prompts, so `edit` is as permissive as `full`).
- `--add-dir` is not supported by Goose CLI and is ignored.
- Useful `--extra` flags from `goose run --help`: `--max-turns <n>`, `--max-tool-repetitions <n>`, `--no-session`, `--provider <name>`.
- **Safety:** Never pass secrets or `.env` contents in prompts. Review every diff before accepting edits.
