# Claude Code CLI Agent Skills

**English** | [Türkçe](README.tr.md)

A zero-dependency collection of **Claude Code skills** and a cross-platform Node.js watchdog runner (`cli-runner`) that let Claude Code delegate coding, review, and second-opinion tasks to external terminal AI agent CLIs headlessly.

## How It Works

Each supported CLI has a lightweight `SKILL.md` that teaches Claude Code when to delegate to it, paired with a shared Node.js runner (`skills/cli-runner/scripts/agent-run.mjs`) and per-CLI adapters (`skills/cli-runner/scripts/adapters/*.mjs`). The runner resolves the CLI binary (unwrapping Windows npm `.cmd` shims when possible), enforces wall-clock and silence watchdogs, captures artifacts in `.agent-runs/` (auto-excluded via `.git/info/exclude`), runs optional `--verify` checks, and prints a compact `changed=`, `leaks=`, and response-tail summary for Claude Code to review.

## Compatibility

| CLI | Skill | Tested Status |
| --- | --- | --- |
| `agy` | `agy-cli` | Runner + auth check verified; model call depends on provider config |
| `codex` | `codex-cli` | Runner + auth check verified; model call depends on provider config |
| `gemini` | `gemini-cli` | Installed and run for real: runner, auth detection verified; no successful model call without credentials |
| `qwen` | `qwen-cli` | Installed and run for real: runner, auth detection verified; no successful model call without credentials |
| `opencode` | `opencode-cli` | Installed and run for real: runner, auth detection verified; no successful model call without credentials |
| `aider` | `aider-cli` | Installed and run for real: runner, auth detection verified; no successful model call without credentials |
| `cursor` | `cursor-cli` | Installed and run for real: runner, launcher bypass and auth detection verified; no model call without login |
| `claude` | `claude-cli` | Verified end-to-end (real model answer) |
| `copilot` | `copilot-cli` | Verified end-to-end (real model answer) |
| `amp` | `amp-cli` | Installed and run for real: runner, login preflight and auth detection verified; model call failed on the service side (network timeout) during testing |
| `crush` | `crush-cli` | Installed and run for real: runner and auth detection verified; no model call without a configured provider |
| `goose` | `goose-cli` | Installed and run for real: runner and auth detection verified; no model call without a configured provider |
| `droid` | `droid-cli` | Installed and run for real: runner and auth detection verified; no model call without login |

## Documentation

- [Documentation Index](docs/README.md)
- [Getting Started](docs/getting-started.md)
- [How It Works](docs/how-it-works.md)
- [Runner Reference](docs/runner-reference.md)
- [CLI Matrix](docs/cli-matrix.md)
- [Workflows](docs/workflows.md)
- [Security](docs/security.md)
- [Troubleshooting](docs/troubleshooting.md)
- [Adding a CLI](docs/adding-a-cli.md)
- [Contributing](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)

## Why

- **One uniform interface** across 13 agent CLIs (`plan`, `edit`, `full`, `--continue`, `--verify`, `--check`, `--dry-run`).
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
| `claude-cli` | `claude` | stdin | Claude Code CLI (`claude -p --output-format text`, strips nested env) |
| `copilot-cli` | `copilot` | argv (`-p`) | GitHub Copilot CLI (`-p ... -s --no-color`, `--allow-tool=write` / `--allow-all`) |
| `amp-cli` | `amp` | stdin | Sourcegraph Amp CLI (`amp --no-color --no-ide -x`, `amp last`) |
| `crush-cli` | `crush` | stdin | Charm Crush CLI (`crush run --quiet`, `--normal` / `-y` / `-yy`) |
| `goose-cli` | `goose` | stdin (`-i -`) | Block/AAIF goose CLI (`goose run -i - -q --output-format text`, `--resume`) |
| `droid-cli` | `droid` | stdin | Factory Droid CLI (`droid exec --output-format text`, `--auto low` / `--skip-permissions-unsafe`) |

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

Existing skill folders are printed before being replaced. If you already use another skill for the same CLI, install selectively with `--only`.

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
| `cursor` | `--mode plan` | `--force` | `--force` | `--continue` |
| `claude` | `--permission-mode plan` | `--permission-mode acceptEdits` | `--dangerously-skip-permissions` | `--continue` |
| `copilot` | `--mode plan` | `--allow-tool=write` | `--allow-all` | `--continue` |
| `amp` | *(prompt-enforced only)* | *(settings)* | *(settings)* | `amp last ... -x` |
| `crush` | `--normal` *(prompt-enforced)* | `-y` | `-yy` | `--continue` |
| `goose` | *(prompt-enforced only)* | *(settings)* | *(settings)* | `--resume` |
| `droid` | *(default read-only)* | `--auto low` | `--skip-permissions-unsafe` | *(`--extra "-s <id>"`)* |

## Safety Notes

- **Review every diff:** Inspect `changed=`, `git diff`, `leaks=`, and `verify=` after every run before committing or accepting edits.
- **No secrets in prompts:** Never paste `.env` contents, API keys, tokens, or private keys into delegated prompts or `--files`.
- **Gate `--mode full`:** Only use `--mode full` (unsandboxed / YOLO / skip-permissions) when the user explicitly approves it.
- **Argv length guard:** CLIs that accept prompts only via argv (`agy`, `opencode`, `cursor`, `copilot`) fail fast above 28,000 characters; put large specs in a repo file and reference it.
- **Leak scanner:** Scans added lines and untracked files for private keys, AWS, GitHub, OpenAI, Anthropic, Google, and generic secret assignments, reporting `file:line(type)` without ever printing matched secret values.

## Development & Tests

```bash
node --test "skills/cli-runner/scripts/test/*.test.mjs"
```

## License

[MIT](LICENSE) © 2026 aibycgt — free for any use, including commercial, no permission needed. Just keep the copyright notice and give credit ("aibycgt" with a link to this repository).
