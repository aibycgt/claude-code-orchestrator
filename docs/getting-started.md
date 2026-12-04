# Getting Started

## Requirements

- **Node.js >= 18** (pure ESM, zero npm dependencies).
- **Git** (optional): enables `changed=` diff stats, added-line/untracked-file leak scanning, and automatic `.agent-runs/` exclusion in `.git/info/exclude`. Runs still succeed in non-git directories.
- **At least one target agent CLI** installed and authenticated on your `PATH`.

## Install Skills

Run `install.mjs` from the repository root:

| Goal | Command | Target directory |
| --- | --- | --- |
| Install all skills globally | `node install.mjs` | `~/.claude/skills` |
| Install into current project | `node install.mjs --project` | `./.claude/skills` |
| Install selected CLIs only | `node install.mjs --only codex,gemini` | `~/.claude/skills` (`cli-runner` is always included) |
| Preview without writing files | `node install.mjs --dry-run` | — |
| List available skills | `node install.mjs --list` | — |
| Show installer help | `node install.mjs --help` | — |

Notes on `--only`:
- Accepts short names (`codex,gemini`) or full folder names (`codex-cli,gemini-cli`).
- `cli-runner` is always included automatically.
- If you already use another skill for the same CLI, install selectively with `--only`.

### Updating & Uninstalling

- **Update / re-install:** Re-run `node install.mjs` with the same flags. Existing skill directories are printed (`Replacing: <path>`) and replaced cleanly.
- **Uninstall:** Delete the installed skill folders from `~/.claude/skills/` (or `./.claude/skills/` for `--project`).

## Installing & Authenticating Agent CLIs

Install only the CLIs you plan to delegate to. Flags and model IDs below come from each skill's documentation — verify with `<cli> --help` on your local install.

| CLI | Install | Auth / Env Vars |
| --- | --- | --- |
| `codex` | `npm i -g @openai/codex` | `codex login` or `OPENAI_API_KEY` |
| `gemini` | `npm i -g @google/gemini-cli` | `GEMINI_API_KEY` (recommended) or `gemini` interactive login |
| `agy` | Per Google Antigravity CLI docs | `agy login` or Antigravity CLI setup |
| `qwen` | `npm i -g @qwen-code/qwen-code` | `qwen` interactive login, or `OPENAI_API_KEY` / `DASHSCOPE_API_KEY` |
| `opencode` | `npm i -g opencode-ai` (or `brew install anomalyco/tap/opencode`) | `opencode auth login` or provider env vars |
| `aider` | `pip install aider-install && aider-install` (or `pipx install aider-chat`) | Provider key, e.g. `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `DEEPSEEK_API_KEY` |
| `cursor` | `curl https://cursor.com/install -fsS \| bash` (see Cursor docs for Windows) | `cursor-agent login` or `CURSOR_API_KEY` |
| `claude` | `npm i -g @anthropic-ai/claude-code` | `claude auth` / `claude` interactive login or `ANTHROPIC_API_KEY` |
| `copilot` | `npm i -g @github/copilot` | `copilot login` (see `copilot help environment` for env vars) |
| `amp` | `npm i -g @sourcegraph/amp` | `amp login` or `AMP_API_KEY` |
| `crush` | `npm i -g @charmland/crush` | `crush login` or provider config (`crush dirs`) |
| `goose` | `winget install AgenticAIFoundation.gooseCLI` (Windows — NOT `Pressly.Goose`); macOS/Linux: `brew install block-goose-cli` or `curl -fsSL https://github.com/aaif-goose/goose/releases/download/stable/download_cli.sh \| CONFIGURE=false bash` | `goose configure` (verify with `goose doctor`) |
| `droid` | `curl -fsSL https://app.factory.ai/cli \| sh` (macOS/Linux); `irm https://app.factory.ai/cli/windows \| iex` (Windows PowerShell) | `FACTORY_API_KEY` or `droid` interactive login (`droid doctor`) |

## Verify Availability with `--check`

Before delegating, verify that `agent-run.mjs` can locate the binary and run `<bin> --version`:

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli codex --check
```

Example outputs:

```text
CHECK cli=codex status=OK bin=/usr/local/bin/codex version=codex 0.x.y
CHECK cli=codex status=NOT_INSTALLED bins=codex
CHECK cli=codex status=ERROR bin=/usr/local/bin/codex exit=1 msg=...
```

Exit code is `0` for `status=OK` and `1` otherwise.

## First Delegated Run Walkthrough

1. Preview the resolved command without executing it:

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli codex --mode plan --cwd /path/to/project \
  --prompt "Summarize src/auth.js and list edge cases." \
  --dry-run
```

2. Run an edit task with `--verify`:

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli codex --mode edit --cwd /path/to/project \
  --prompt "Add input validation for empty strings in src/parser.js." \
  --verify "npm test"
```

3. Real stdout structure emitted by `agent-run.mjs`:

```text
AGENT_RUN cli=codex outcome=DONE exit=0 secs=18.4 out=.agent-runs/codex-20261204-120000-a1b2
changed=2 files (+14/-2, 1 new) [src/parser.js test/parser.test.js]
leaks=0
verify=PASS
--- response (tail, max 4000 chars) ---
Updated src/parser.js to reject empty input and added a unit test.
```

## How Claude Code Picks a Skill

Each `skills/<name>/SKILL.md` file has YAML frontmatter with `name` and `description`. Claude Code matches user intent against those descriptions:

- Asking *"run this in Codex"* or *"get a second opinion from Gemini"* triggers `codex-cli` or `gemini-cli`.
- Each `*-cli` skill instructs Claude Code to invoke `~/.claude/skills/cli-runner/scripts/agent-run.mjs` (or `./.claude/skills/...` for project installs) via the Bash tool with `run_in_background: true`.
