---
name: codex-cli
description: Delegate coding, refactoring, code review, or second-opinion tasks to OpenAI Codex CLI headlessly via cli-runner. Use when the user asks to run Codex or wants a task executed or reviewed by Codex.
---

# codex-cli

Runs OpenAI Codex CLI (`codex exec`) headlessly through `cli-runner` with prompt delivery over stdin.

## Install & Auth

```bash
npm i -g @openai/codex
codex login   # or set OPENAI_API_KEY
```

Verify availability before delegating:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli codex --check
```

## If Not Installed or Not Logged In

- Run `--check` first. On `NOT_INSTALLED`, tell the user to run `npm i -g @openai/codex` and stop — do **not** install without explicit user OK.
- On `auth=MISSING`/`UNKNOWN` before first use, or `warn=auth_required` after a run, give the user these steps to run in their **own terminal** (Claude's shell is non-interactive; never ask for or accept API keys in chat):
  1. Run `codex login` in your own terminal (opens browser, sign in with ChatGPT).
  2. Or set `OPENAI_API_KEY` (bash: `export OPENAI_API_KEY=...`; PowerShell: `$env:OPENAI_API_KEY="..."`), then run `codex login --with-api-key` (reads key from stdin).
  3. Re-run `--check` once signed in (`codex login status` exits `0`).

## Run via Bash Tool (`run_in_background: true`)

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli codex \
  --mode edit \
  --cwd . \
  --prompt-file /tmp/codex-task.md \
  --verify "npm test"
```

Use `--prompt "..."` for short tasks or `--prompt-file` for longer instructions. Pass `--add-dir <dir>` (repeatable) if Codex needs read/write access outside `--cwd`.

## Modes

| Mode | Codex flags | Use when |
| --- | --- | --- |
| `plan` | `--sandbox read-only` | Audits, code reviews, architecture plans (no edits) |
| `edit` | `--full-auto` | Scoped edits inside workspace sandbox (default) |
| `full` | `--dangerously-bypass-approvals-and-sandbox` | Unsandboxed commands/network (explicit user consent only) |

## Models (examples)

Examples only — confirm current model IDs with `codex --help` or OpenAI docs before specifying `--model`:
- `gpt-5.4` / `gpt-5.3-codex` / `o3`

Omit `--model` to use the user's configured default.

## Continue / Fix Round

If tests fail or review finds issues, resume the last Codex session in the same `--cwd`:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli codex --mode edit --continue --cwd . \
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
- <Language/style/security constraints; no new deps>
## Verify
- Run: <test or lint command>
## Reply format
- Brief bullet summary of changes, commands run, and open risks.
```

## Post-Run Review Checklist

1. Check `AGENT_RUN ... outcome=DONE exit=0` and `verify=PASS`.
2. Inspect `changed=` and run `git diff` to audit every edit.
3. Confirm `leaks=0` (if non-zero, inspect flagged `file:line(type)` immediately and scrub).
4. Read the response tail (full final message is saved in `<out>/last.md`, raw stdout in `<out>/response.md`).

## Quirks & Safety

- Prompt is piped on stdin (`-`), avoiding Windows argv length limits.
- `--skip-git-repo-check` is always passed so non-git directories work.
- `--output-last-message <out>/last.md` captures Codex's final message separately from stdout logs.
- Runs use `~/.codex/config.toml` (any configured custom provider/model applies); override with `--model <id>` or `--extra "-c model_provider=openai"`.
- `503 Service Unavailable` or `Reconnecting... 5/5` reflects upstream provider/model availability, not the runner.
- **Safety:** Never pass secrets, API keys, or `.env` contents in prompts. Only use `--mode full` after explicit user approval.
