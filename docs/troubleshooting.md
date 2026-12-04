# Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `outcome=NOT_INSTALLED` | None of `adapter.bins` (or `--bin`) was found on `PATH` | Install the CLI, ensure its directory is on `PATH`, or pass `--bin /path/to/cli`. Verify with `--check`. |
| `outcome=SPAWN_ERROR` | Executable failed to spawn, or a `.cmd`/`.bat` argument contained a newline | Check `--check`, verify file permissions (`chmod +x` on POSIX), or avoid newlines in argv for `.cmd` shims. |
| `outcome=STALLED` | No `stdout` or `stderr` bytes arrived for `--stall-sec` (default `900`s) | Increase `--stall-sec <n>`, check `<out>/stderr.log` for interactive prompts/hangs, or switch to a non-interactive mode. |
| `outcome=TIMEOUT` | Total runtime exceeded `--max-sec` (default `3600`s) | Increase `--max-sec <n>` or split the task into smaller scoped runs. |
| `outcome=FAILED` | CLI exited non-zero (or runner received `SIGINT`/`SIGTERM`) | Inspect `--- stderr (tail, max 1500 chars) ---` or `<out>/stderr.log` and `<out>/response.md`. |
| `warn=empty_response` | CLI exited `0` (`DONE`) but both `last.md` and `response.md` are empty | Common with `agy --mode plan` when it tries to run shell commands (auto-denied in headless mode). Paste context into the prompt or use `--mode edit`. |
| `ERROR: Prompt is ... chars, exceeding the 28000-char argv safety limit` | `agy`, `opencode`, or `cursor` pass prompts via `argv` and prompt > 28,000 chars | Shorten the prompt, or write details into a repo file and reference its path. |
| `Argument contains newlines, which cannot be safely passed through a Windows .cmd/.bat shim` | Fallback `cmd.exe` shim invocation received a newline in an argument | Use a `stdin`/`file` adapter, or remove newlines from `--extra` / `--prompt`. |
| `IneligibleTierError` (Gemini CLI) | Free "Login with Google" account rejected by Gemini CLI | Set `GEMINI_API_KEY` in your environment instead of Google account login. |
| `--skip-trust` error (Gemini CLI) | Older or newer Gemini CLI version does not accept `--skip-trust` | Verify supported flags with `gemini --help`. |
| Leftover child processes | Manual kill of parent without allowing watchdog cleanup | Runner uses `taskkill /PID <pid> /T /F` (Windows) and `process.kill(-pid, 'SIGKILL')` (POSIX) on timeout/stall/signal; clean up any orphaned processes manually if Node was `SIGKILL`ed. |
| CRLF / line-ending diffs on Windows | Target CLI wrote CRLF or LF differently from repo settings | Check `git diff` and `.gitattributes` / `core.autocrlf` before committing. |
| Wrong binary or POSIX shim picked on Windows | `PATH` order or extensionless npm shim without `PATHEXT` | `resolveBin` checks `PATHEXT` first when extensionless; if still wrong, pass `--bin C:\path\to\cli.exe` (or `.cmd`). |
