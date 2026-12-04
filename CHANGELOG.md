# Changelog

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
