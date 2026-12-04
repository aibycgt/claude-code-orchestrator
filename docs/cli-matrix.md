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
| `claude` | `claude` | `stdin` | `-p --output-format text` | None |
| `copilot` | `copilot` | `argv` | `-p <prompt> -s --no-color` | 28,000 chars |
| `amp` | `amp` | `stdin` | `--no-color --no-ide ... -x` | None |
| `crush` | `crush` | `stdin` | `crush run --quiet --cwd <cwd>` | None |
| `goose` | `goose` | `stdin` | `goose run -i - -q --output-format text` | None |
| `droid` | `droid` | `stdin` | `droid exec --output-format text --cwd <cwd>` | None |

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
| `claude` | `--permission-mode plan` | `--permission-mode acceptEdits` | `--dangerously-skip-permissions` |
| `copilot` | `--mode plan` | `--allow-tool=write` | `--allow-all` |
| `amp` | *(none — prompt-enforced only)* | *(none — `amp.permissions`)* | *(none — `amp.dangerouslyAllowAll` in settings)* |
| `crush` | `--normal` *(prompt-enforced only)* | `-y` | `-yy` |
| `goose` | `GOOSE_MODE=chat` (env) | `GOOSE_MODE=auto` (env) | `GOOSE_MODE=auto` (env) |
| `droid` | *(default read-only)* | `--auto low` | `--skip-permissions-unsafe` |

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
| `claude` | `--model <id>` | `sonnet`, `opus`, `fable` | `--continue` | `--add-dir <dir>` | Ignored |
| `copilot` | `--model <id>` | `auto`, `gpt-5.6-sol` | `--continue` | `--add-dir <dir>` | Ignored |
| `amp` | `--model <provider/name>` | `openai/gpt-6-astra` | `amp last ... -x` | Not supported | Ignored |
| `crush` | `--model <id>` | `model` or `provider/model` (`crush models`) | `--continue` | Not supported | Ignored |
| `goose` | `--model <id>` | Provider-dependent (combine with `--extra "--provider <p>"`) | `--resume` | Not supported | Ignored |
| `droid` | `--model <id>` | `claude-opus-5-5`, `claude-sonnet-5`, `gpt-5.4`, `auto` | Not supported (`--extra "-s <id>"`) | Not supported | Ignored |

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
| `claude` | `claude` / `claude auth` / `claude setup-token` | `ANTHROPIC_API_KEY` | *(none)* |
| `copilot` | `copilot login` | *(none listed in `--help`; see `copilot help environment`)* | *(none)* |
| `amp` | `amp login` | `AMP_API_KEY` | *(none)* |
| `crush` | `crush login` | *(none listed in `--help`)* | *(none)* |
| `goose` | `goose configure` | *(none listed in `--help`)* | *(none; `goose doctor` checks setup)* |
| `droid` | `droid` (interactive) or API key | `FACTORY_API_KEY` | *(none; `droid doctor` checks setup)* |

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
| `claude` | Strips `CLAUDECODE` and `CLAUDE_CODE_ENTRYPOINT` from child env so `claude -p` can run inside Claude Code (watch recursion/cost; consider `--extra "--max-budget-usd <n>"`). `-p` skips workspace trust dialog. |
| `copilot` | Prompt delivered via `-p` argv (28k char limit) with `-s --no-color`. `edit` uses `--allow-tool=write` (shell commands denied unless added via `--extra`); repo config is not auto-trusted without `--extra "--trust-folder"`. |
| `amp` | No CLI mode/permission flags in `amp --help`; `plan` is prompt-enforced only and permissions live in `~/.config/amp/settings.json`. Keeps `-x` last because it accepts an optional `[message]`. No `--add-dir` support. |
| `crush` | `plan` passes `--normal` (overrides `yolo`/`sysadmin` config defaults; prompt-enforced only). `edit` uses `-y` (blocks dangerous commands but auto-approves non-dangerous tools/shell); `full` uses `-yy`. No `--add-dir` support. |
| `goose` | Modes are set through the `GOOSE_MODE` env var (`chat` = no tools, `auto` = no approvals); `edit` equals `full`. On Windows install `AgenticAIFoundation.gooseCLI` (not `Pressly.Goose`). No `--add-dir` support. |
| `droid` | `droid exec` defaults to strict read-only (`plan`); `edit` uses `--auto low` (pass `--extra "--auto medium"` for builds/tests); `full` uses `--skip-permissions-unsafe` (cannot combine with `--auto`). No `--continue`/`--last` on `droid exec` (use `--extra "-s <session-id>"`). No `--add-dir` support. |
