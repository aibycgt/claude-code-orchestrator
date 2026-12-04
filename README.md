# Claude Code CLI Agent Skills

A zero-dependency collection of **Claude Code skills** and a cross-platform Node.js watchdog runner (`cli-runner`) that let Claude Code delegate coding, review, and second-opinion tasks to external terminal AI agent CLIs headlessly.

## Why

- **One uniform interface** across 7 agent CLIs (`plan`, `edit`, `full`, `--continue`, `--verify`, `--check`, `--dry-run`).
- **Watchdog safety**: hard wall-clock timeouts (`--max-sec`), silence/stall detection (`--stall-sec`), and full process-tree termination on Windows (`taskkill /T /F`) and POSIX (process groups).
- **Windows-safe spawning**: resolves `PATH` + `PATHEXT`, prefers stdin/file prompt delivery to avoid the ~30k argv limit, spawns `.exe` directly, and double-escapes `.cmd`/`.bat` shim arguments safely.
- **Compact review output**: prints git diff stats (including untracked files), scans added lines and new files for accidental secret leaks without echoing values, and auto-adds `.agent-runs/` to `.git/info/exclude`.
- **Zero npm dependencies**: pure ESM, requires only Node >= 18.

## Skills

| Skill | CLI | Prompt delivery | Purpose |
| --- | --- | --- | --- |
| `cli-runner` | *(shared)* | — | Generic watchdog runner, leak scanner, and adapter registry |
| `codex-cli` | `codex` | stdin (`-`) | OpenAI Codex CLI (`codex exec` / `resume --last`) |
| `gemini-cli` | `gemini` | stdin | Google Gemini CLI (`--approval-mode`, `--resume latest`) |
| `agy-cli` | `agy` | argv (`-p`) | Google Antigravity CLI (`.exe`, `--mode`, `--continue`) |
| `qwen-cli` | `qwen` | stdin | Qwen Code CLI (`--approval-mode`, `--continue`) |
| `opencode-cli` | `opencode` | argv | OpenCode CLI (`opencode run --agent plan\|build`) |
| `aider-cli` | `aider` | file (`--message-file`) | Aider CLI (`--yes-always --no-auto-commits`, `--files`) |
| `cursor-cli` | `cursor-agent` / `agent` | argv | Cursor Agent CLI (`-p --output-format text`) |

## Install

Requires Node.js >= 18.

```bash
# Install all skills globally into ~/.claude/skills
node install.mjs

# Install into the current project's ./.claude/skills
node install.mjs --project

# Install only selected CLI skills (cli-runner is always included)
node install.mjs --only codex,gemini

# Preview what would be installed or replaced without changing files
node install.mjs --dry-run

# List available skills
node install.mjs --list
```

Existing skill folders are printed before being replaced.

## Usage Examples

Check whether a CLI is installed and responds to `--version`:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli codex --check
```

Preview the resolved command without running it:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli gemini --mode plan --prompt "Review src/auth.js for edge cases" --dry-run
```

Delegate a scoped edit with automatic verification:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli codex --mode edit --cwd . \
  --prompt-file /tmp/task.md \
  --verify "npm test"
```

Run a follow-up fix round in the same session:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli codex --mode edit --continue --cwd . \
  --prompt "Fix the failing unit test reported above." \
  --verify "npm test"
```

Pass explicit files to Aider:
```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli aider --mode edit --cwd . \
  --files "src/parser.js,test/parser.test.js" \
  --prompt "Handle empty input without throwing." \
  --verify "npm test"
```

## Mode Mapping

| CLI | `plan` (read-only) | `edit` (auto-approve edits) | `full` (auto-approve all) | `--continue` |
| --- | --- | --- | --- | --- |
| `codex` | `--sandbox read-only` | `--full-auto` | `--dangerously-bypass-approvals-and-sandbox` | `exec resume --last` |
| `gemini` | `--approval-mode plan` | `--approval-mode auto_edit` | `--approval-mode yolo` | `--resume latest` |
| `qwen` | `--approval-mode plan` | `--approval-mode auto-edit` | `--approval-mode yolo` | `--continue` |
| `agy` | `--mode plan` | `--mode accept-edits` | `--dangerously-skip-permissions` | `--continue` |
| `opencode` | `--agent plan` | `--agent build` | `--agent build` | `--continue` |
| `aider` | `--chat-mode ask` | default edit + `--yes-always --no-auto-commits` | same as `edit` | `--restore-chat-history` |
| `cursor` | `--mode plan` | `--force` | `--force` | `--resume` |

## Safety Notes

- **Review every diff:** Inspect `changed=`, `git diff`, `leaks=`, and `verify=` after every run before committing or accepting edits.
- **No secrets in prompts:** Never paste `.env` contents, API keys, tokens, or private keys into delegated prompts or `--files`.
- **Gate `--mode full`:** Only use `--mode full` (unsandboxed / YOLO / skip-permissions) when the user explicitly approves it.
- **Argv length guard:** CLIs that accept prompts only via argv (`agy`, `opencode`, `cursor`) fail fast above 28,000 characters; put large specs in a repo file and reference it.
- **Leak scanner:** Scans added lines and untracked files for private keys, AWS, GitHub, OpenAI, Anthropic, Google, and generic secret assignments, reporting `file:line(type)` without ever printing matched secret values.

## Development & Tests

```bash
node --test "skills/cli-runner/scripts/test/*.test.mjs"
```

## License

[MIT](LICENSE) © 2026 aibycgt
