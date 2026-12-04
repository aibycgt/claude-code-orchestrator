# CLI Matrix

All flags below are derived directly from `skills/cli-runner/scripts/adapters/*.mjs` and each skill's `SKILL.md`. Model IDs and upstream CLI flags not verified on a local install should be confirmed with `<cli> --help`.

## Binaries & Prompt Delivery

| `--cli` | Binary names (`bins`) | Delivery | Mechanism | Argv limit |
| --- | --- | --- | --- | --- |
| `codex` | `codex` | `stdin` | `codex exec ... -` | None |
| `gemini` | `gemini` | `stdin` | `-p "Follow the instructions provided on stdin."` | None |
| `qwen` | `qwen` | `stdin` | `-p "Follow the instructions provided on stdin."` | None |
| `agy` | `agy` | `argv` | `-p <prompt>` | 28,000 chars |
| `opencode` | `opencode` | `argv` | `opencode run ... <prompt>` | 28,000 chars |
| `aider` | `aider` | `file` | `--message-file <outDir>/prompt.md` | None |
| `cursor` | `cursor-agent`, `agent` | `argv` | `-p --output-format text --trust ... <prompt>` | 28,000 chars |

## Mode Flags (`--mode`)

| `--cli` | `plan` (read-only) | `edit` (default) | `full` (auto-approve all) |
| --- | --- | --- | --- |
| `codex` | `--sandbox read-only` | `--full-auto` | `--dangerously-bypass-approvals-and-sandbox` |
| `gemini` | `--approval-mode plan` | `--approval-mode auto_edit` | `--approval-mode yolo` |
| `qwen` | `--approval-mode plan` | `--approval-mode auto-edit` | `--approval-mode yolo` |
| `agy` | `--mode plan` | `--mode accept-edits` | `--dangerously-skip-permissions` |
| `opencode` | `--agent plan` | `--agent build` | `--agent build` |
| `aider` | `--chat-mode ask` | *(default edit)* + `--yes-always --no-auto-commits` | *(same as `edit`)* |
| `cursor` | `--mode plan` | `--force` | `--force` |

## Model, Continue, `--add-dir`, and `--files`

| `--cli` | `--model` flag | Example `--model` (verify with `<cli> --help`) | `--continue` flag | `--add-dir` support | `--files` support |
| --- | --- | --- | --- | --- | --- |
| `codex` | `-m <id>` | `gpt-5.4`, `gpt-5.3-codex`, `o3` | `exec resume --last` | `--add-dir <dir>` | Ignored |
| `gemini` | `-m <id>` | `gemini-2.5-pro`, `gemini-2.5-flash` | `--resume latest` | `--include-directories <dir>` | Ignored |
| `qwen` | `-m <id>` | `qwen3-coder-plus`, `qwen3-coder-480b` | `--continue` | `--include-directories <dir>` | Ignored |
| `agy` | `--model <id>` | `gemini-2.5-pro`, `gemini-2.5-flash` | `--continue` | `--add-dir <dir>` | Ignored |
| `opencode` | `-m <id>` | `anthropic/claude-sonnet-4-5`, `openai/gpt-5.3-codex` | `--continue` | Not supported | Ignored |
| `aider` | `--model <id>` | `sonnet`, `gpt-4o`, `deepseek/deepseek-chat` | `--restore-chat-history` | Ignored | Positional file args |
| `cursor` | `--model <id>` | `sonnet-4`, `gpt-5`, `auto` | `--continue` | Ignored | Ignored |

## Auth & Environment Variables

| `--cli` | Login / Auth Command | Auth Env Vars (`--check` `envVars`) | Status Check (`statusArgs`) |
| --- | --- | --- | --- |
| `codex` | `codex login` (browser) or `codex login --with-api-key` | `OPENAI_API_KEY` | `codex login status` |
| `gemini` | `gemini` (interactive) or API key / Vertex AI | `GEMINI_API_KEY`, `GOOGLE_API_KEY` | *(none)* |
| `qwen` | `qwen` (interactive Qwen OAuth) or OpenAI-compatible env vars | `OPENAI_API_KEY` | *(none)* |
| `agy` | `agy` (interactive Google sign-in) | *(none)* | *(none; `agy usage` shows quota)* |
| `opencode` | `opencode auth login` | *(none)* | *(none; `opencode auth list` lists providers)* |
| `aider` | *(none — API key env var, `.env`, or `~/.aider.conf.yml`)* | `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `DEEPSEEK_API_KEY` | *(none)* |
| `cursor` | `cursor-agent login` (browser) | `CURSOR_API_KEY` | `cursor-agent status` |

## Known Quirks

| `--cli` | Quirks |
| --- | --- |
| `agy` | `plan` mode can read files but cannot run shell commands (auto-denied in headless mode → `warn=empty_response`). Native `.exe` on Windows; 28k argv limit. |
| `gemini` | Free "Login with Google" may fail with `IneligibleTierError` — set `GEMINI_API_KEY` instead. Adapter passes `--skip-trust`; verify with `gemini --help` if your version differs. |
| `qwen` | Gemini CLI fork, but uses `auto-edit` (hyphen, not underscore), `--continue`, and does **not** pass `--skip-trust`. If `"No auth type is selected"`, run `qwen` interactively once or set `OPENAI_API_KEY`/`OPENAI_BASE_URL`/`OPENAI_MODEL` + `--extra "--auth-type openai"`. |
| `codex` | Always passes `--skip-git-repo-check`, `-C <cwd>`, and `--output-last-message <outDir>/last.md` (runner prefers `last.md` for tail). Reads `~/.codex/config.toml` (override with `--model` or `--extra "-c model_provider=openai"`); `503`/`Reconnecting... 5/5` is upstream provider availability. |
| `cursor` | Searches `cursor-agent` first, then `agent`. Always passes `--trust`; `edit` and `full` both map to `--force`. On Windows, `resolveLauncher` bypasses `cursor-agent.cmd` → `.ps1` to spawn `versions/<latest>/node.exe` `index.js` directly (enables multi-line argv prompts). `cursor-agent status` exits `0` when `Not logged in` (`checkAuth` inspects stdout+stderr). 28k argv limit. |
| `aider` | Passes `--yes-always --no-auto-commits --no-pretty --no-stream --no-gitignore --no-fancy-input --no-check-update --no-show-release-notes --analytics-disable`. Preflight returns `AUTH_REQUIRED` without a configured key (prevents browser OAuth flow; revoke unwanted keys at `https://openrouter.ai/settings/keys`); `errorPatterns` catches exit-0 `litellm.*Error` / `OpenrouterException`. Pass files via `--files a,b`. |
| `opencode` | `edit` and `full` both map to `--agent build`. No `--add-dir` support; 28k argv limit. `"Database is not empty and has no session table"` → back up/move `~/.local/share/opencode/opencode.db` or set `XDG_DATA_HOME`. With no provider configured, run `opencode auth login` and pass `--model provider/model`. |
