---
name: opencode-cli
description: Delegate coding, multi-provider model runs, or reviews to OpenCode CLI headlessly via cli-runner. Use when the user asks to run OpenCode or wants a task executed via an OpenCode provider/model.
---

# opencode-cli

Runs OpenCode CLI (`opencode run`) headlessly through `cli-runner`.

## Install & Auth

```bash
npm i -g opencode-ai   # or brew install anomalyco/tap/opencode
opencode auth login    # configure provider keys (or set provider env vars)
```

Verify availability before delegating:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli opencode --check
```

## Run via Bash Tool (`run_in_background: true`)

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli opencode \
  --mode edit \
  --cwd . \
  --prompt-file /tmp/opencode-task.md \
  --verify "npm test"
```

## Modes

| Mode | OpenCode flags | Use when |
| --- | --- | --- |
| `plan` | `--agent plan` | Read-only planning, architecture, or code review |
| `edit` | `--agent build` | File edits and build tasks (default) |
| `full` | `--agent build` | Same `build` agent; OpenCode permissions follow user config (explicit user consent required) |

## Models (examples)

OpenCode expects `provider/model` format. Examples only — run `opencode models` to list configured IDs:
- `anthropic/claude-sonnet-4-5` / `openai/gpt-5.3-codex` / `openrouter/qwen/qwen3-coder`

Omit `--model` to use the user's configured default.

## Continue / Fix Round

Resume the previous OpenCode session with `--continue`:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli opencode --mode edit --continue --cwd . \
  --prompt "Fix the failing edge case in test/router.test.js and keep the diff minimal." \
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
- Run: <test command>
## Reply format
- Bullet summary of changes, verification output, and open questions.
```

## Post-Run Review Checklist

1. Confirm `AGENT_RUN ... outcome=DONE exit=0` and `verify=PASS`.
2. Review `changed=` and run `git diff` to inspect all edits.
3. Confirm `leaks=0`; inspect any flagged `file:line(type)` immediately.
4. Read the response tail or `<out>/response.md`.

## Quirks & Safety

- Prompt is passed as a positional argv argument; `cli-runner` enforces a 28,000-char limit. Keep prompts concise and point to repo files for long context.
- `--add-dir` is not supported natively by `opencode run`; invoke with `--cwd` set to a common root when needed.
- **Safety:** Never send secrets or `.env` contents in prompts. Confirm OpenCode's tool permissions and get explicit user approval before using `--mode full`.
