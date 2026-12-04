# Changelog

## 0.3.1 - 2026-12-04

- **Turkish documentation:** added `README.tr.md` (full Turkish README) and `docs/tr/kurulum.md` (detailed Turkish install guide); English/Türkçe language switch in `README.md`, link in `docs/README.md`.
- **License note:** README license section clarifies MIT terms — free for any use including commercial, no permission needed; keep the copyright notice and give credit.

## 0.3.0 - 2026-12-04

- **6 new CLI skills & adapters (13 CLIs total):**
  - `claude` (`claude-cli`): stdin delivery (`-p --output-format text`), `--permission-mode plan|acceptEdits` / `--dangerously-skip-permissions`, `--continue`, `--add-dir`, and strips nested-session env vars (`CLAUDECODE`, `CLAUDE_CODE_ENTRYPOINT`).
  - `copilot` (`copilot-cli`): argv delivery (`-p ... -s --no-color`), `--mode plan` / `--allow-tool=write` / `--allow-all`, `--continue`, `--add-dir`.
  - `amp` (`amp-cli`): stdin delivery (`--no-color --no-ide -x`), `amp last` for `--continue`; **login preflight**: blocks the run (`AUTH_REQUIRED`) when neither `AMP_API_KEY` nor saved credentials exist, because `amp -x` would otherwise start a browser device-login flow on its own; `plan` is prompt-enforced (permissions are settings-only).
  - `crush` (`crush-cli`): stdin delivery (`crush run --quiet --cwd`), `--normal` (prompt-enforced `plan`) / `-y` / `-yy`, `--continue`.
  - `goose` (`goose-cli`): stdin delivery (`goose run -i - -q --output-format text`), `--resume` for `--continue`; modes via `GOOSE_MODE` env (`plan`=`chat`, no tool calls; `edit`/`full`=`auto`).
  - `droid` (`droid-cli`): stdin delivery (`droid exec --output-format text --cwd`), default read-only `plan` / `--auto low` / `--skip-permissions-unsafe`, `FACTORY_API_KEY` auth check.
- **Auth detection:** new pattern for "No provider(s) configured" (crush, goose); `claude auth status` used by `--check`.
- **Runner env-var stripping:** `agent-run.mjs` now deletes keys set to `undefined`/`null` in `built.env` (case-insensitively on Windows) before spawning child processes.
- **Docs & tests:** Updated `docs/cli-matrix.md`, `docs/getting-started.md`, `README.md`, `skills/cli-runner/SKILL.md`, and unit/runner/install tests for all 13 CLIs.

## 0.2.0 - 2026-12-04

- **Install & auth metadata on every adapter:** Added `install` commands and `auth` (`steps`, `envVars`, optional `statusArgs`) to all 7 adapters (`codex`, `gemini`, `qwen`, `agy`, `opencode`, `aider`, `cursor`).
- **Actionable `--check` and `NOT_INSTALLED` output:**
  - `NOT_INSTALLED` (both `--check` and normal runs) now prints `install=` lines and a `hint=` instructing the user to install in their own terminal.
  - `--check` when installed checks `envVars` or `statusArgs` (15s timeout) and prints `auth=OK|MISSING|UNKNOWN (<reason>)` plus `auth_step=` lines when not `OK`, exiting `0` whenever installed.
- **Post-run auth error detection:** Added exported `detectAuthError(text)` in `agent-run.mjs`; failed or empty runs matching auth error patterns print `warn=auth_required`, `auth_step=` lines, and an interactive-login `hint=`, and record `authRequired: true` in `status.json`. Expanded `AUTH_ERROR_PATTERNS` for `"No auth type"` (Qwen) and missing `*_API_KEY`/`*_ACCOUNT_ID`/`*_GATEWAY_ID`/`*_TOKEN` env vars (OpenCode).
- **Pre-spawn `preflight` hook & `AUTH_REQUIRED` outcome:** Adapters may export `preflight({ cwd, env, model, extraArgs, homeDir })`; returning `{ outcome: 'AUTH_REQUIRED', reason }` aborts before spawn (exit `1`), writes `status.json` with `authRequired: true`, and reports `auth=MISSING (reason)` in `--check`.
- **Exit-0 `errorPatterns` detection:** Adapters may export `errorPatterns: RegExp[]`; matches on stdout/stderr tails flip exit-`0` `DONE` to `FAILED` with `warn=agent_error (exit 0 but error in output)`.
- **Aider & Qwen hardening:** Added `aider` preflight guard (prevents browser OAuth flow when no key is configured), `errorPatterns` (`litellm.*Error`, `OpenrouterException`), and headless flags (`--no-gitignore --no-fancy-input --no-check-update --no-show-release-notes --analytics-disable`); added Qwen `--extra "--auth-type openai"` auth step.
- **Cursor CLI Windows & auth fixes:**
  - `checkAuth` now captures stdout+stderr (up to 8 KB) when `statusArgs` exits `0` and reports `auth=MISSING (status output: not logged in)` if `detectAuthError(output)` matches (handles `cursor-agent status` exiting `0` while printing `Not logged in`).
  - Added optional `resolveLauncher(resolvedBin)` adapter hook in `spawnBin` (supporting `prefixArgs` and `env` merging, applied before `unwrapNpmShim` for runs and `--check`/status). `cursor` uses it on Windows to bypass `cursor-agent.cmd` → PowerShell and invoke `versions/<latest>/node.exe` `index.js` directly with `CURSOR_INVOKED_AS`, enabling multi-line argv prompts.
  - Updated `cursor` flags (`--trust`, `--continue` instead of `--resume`, `--model` instead of `-m`) and added the Windows PowerShell `install` command (`irm 'https://cursor.com/install?win32=true' | iex`).
- **Skills & docs:** Added `## If Not Installed or Not Logged In` and end-to-end quirks across `skills/*-cli/SKILL.md`, `docs/troubleshooting.md`, `docs/runner-reference.md`, `docs/cli-matrix.md`, `docs/how-it-works.md`, `docs/adding-a-cli.md`, `skills/cli-runner/SKILL.md`, and `README.md`.

## 0.1.0 - 2026-12-04

Initial release.

- **7 CLI skills & adapters:** `codex` (`codex-cli`), `gemini` (`gemini-cli`), `agy` (`agy-cli`), `qwen` (`qwen-cli`), `opencode` (`opencode-cli`), `aider` (`aider-cli`), and `cursor` (`cursor-cli`).
- **Shared headless runner (`cli-runner` / `agent-run.mjs`):**
  - Uniform flags (`--mode plan|edit|full`, `--model`, `--continue`, `--add-dir`, `--files`, `--cwd`, `--verify`, `--extra`, `--dry-run`, `--check`, `--bin`).
  - Watchdog timers (`--max-sec`, `--stall-sec`) with full process-tree termination (`taskkill /T /F` on Windows, process groups on POSIX).
  - Windows `PATH`/`PATHEXT` resolution, npm `.cmd` shim unwrapping (`unwrapNpmShim`), and double-escaped `cmd.exe` fallback (`quoteCmdArg`).
  - 28,000-character argv prompt safety guard for `argv`-delivery adapters.
  - Git diff summary (`changed=`), automatic `.git/info/exclude` for `.agent-runs/`, and 7-rule secret leak scanner (`leaks=`).
  - `warn=empty_response` detection with automatic `stderr.log` tail surfacing.
- **Installer (`install.mjs`):** Global (`~/.claude/skills`) and `--project` (`./.claude/skills`) installs with `--only`, `--list`, and `--dry-run`.
- **Test suite:** 22 unit and integration tests using `node:test` and `fake-cli.mjs`.
