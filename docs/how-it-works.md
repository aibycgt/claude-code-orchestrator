# How It Works

## Architecture

The repository has three layers:

1. **Per-CLI Skills (`skills/<cli>-cli/SKILL.md`)**: Teach Claude Code when and how to invoke each CLI, including its modes, model examples, prompt template, and quirks.
2. **Shared Runner (`skills/cli-runner/scripts/agent-run.mjs`)**: Parses flags, loads the adapter, resolves the executable, runs the watchdog, writes artifacts, updates `.git/info/exclude`, runs `--verify`, summarizes git changes, and scans for secret leaks.
3. **Adapters (`skills/cli-runner/scripts/adapters/<cli>.mjs`)**: Pure ESM modules that map uniform runner options (`prompt`, `mode`, `model`, `continue`, `addDirs`, `files`, `cwd`, `outDir`) into CLI-specific `args`, optional `stdin`, `promptFile`, and `env`.

```mermaid
sequenceDiagram
    participant C as Claude Code
    participant R as agent-run.mjs
    participant A as adapters/<cli>.mjs
    participant CLI as External Agent CLI
    participant Git as Git Repo / Artifacts

    C->>R: node agent-run.mjs --cli <name> --mode edit --prompt ...
    R->>A: loadAdapter(cli) + buildArgs(opts)
    A-->>R: { args, stdin?, promptFile?, env? }
    R->>R: resolveBin() + resolveLauncher() / unwrapNpmShim()
    R->>Git: ensureGitExclude() (.git/info/exclude)
    R->>Git: write <outDir>/prompt.md
    R->>CLI: spawnBin() + start max-sec & stall-sec timers
    CLI-->>R: stdout -> response.md, stderr -> stderr.log (resets stall timer)
    CLI-->>R: close(exitCode)
    opt outcome == DONE and --verify set and mode != plan
        R->>CLI: runVerifyCommand(--verify, 300s timeout)
    end
    R->>Git: write status.json + inspectGitRepo() (numstat + leak scan)
    R-->>C: compact AGENT_RUN summary + tail (max 4000 chars)
    C->>Git: review changed=, leaks=, verify=, git diff
```

## Prompt Delivery

Adapters choose one of three delivery methods:

| Delivery | How it works | Adapters |
| --- | --- | --- |
| `stdin` | Writes prompt to child `stdin` after spawn | `codex`, `gemini`, `qwen` |
| `file` | Runner writes `<outDir>/prompt.md`; adapter passes path via `--message-file` | `aider` |
| `argv` | Prompt passed directly in command-line arguments | `agy`, `opencode`, `cursor` |

For `argv` delivery, `agent-run.mjs` enforces `MAX_ARGV_PROMPT_CHARS = 28000`. Prompts longer than 28,000 characters fail fast with exit code `2` before spawning.

## Windows Binary Resolution & `.cmd` Shims

`resolveBin(bins, binOverride)` searches `--bin` (if given) or `adapter.bins` in order:

1. **Path with separator** (`/` or `\`): checks the exact file, and on Windows also appends `PATHEXT` (`.COM;.EXE;.BAT;.CMD` by default) if extensionless.
2. **Bare command name**: scans each `PATH` directory. On Windows, tries `name + ext` for each `PATHEXT` entry first when extensionless so npm's POSIX shell shims (no extension) are skipped in favor of `.cmd`/`.exe`.
3. **File kind classification (`getBinKind`)**:
   - `.mjs` / `.js` → `node-script` (spawned directly with `process.execPath`).
   - `.cmd` / `.bat` on Windows → `cmd`.
   - Anything else → `direct`.

Before falling back to `cmd.exe`, `spawnBin` checks two bypasses in order:

1. **Adapter `resolveLauncher(resolvedBin)` hook (if defined):** Returns `null` or `{ path, kind, prefixArgs?, env? }`. When non-null, `spawnBin` spawns the returned `path`, prepends `prefixArgs`, and merges `env` (used for both runs and `--check`/`status`). For example, `cursor` on Windows bypasses `cursor-agent.cmd` → `powershell -File cursor-agent.ps1` by resolving the newest `versions/<ver>/node.exe` and `index.js` directly (`CURSOR_INVOKED_AS` set to the shim basename), allowing multi-line prompts without `cmd.exe`.
2. **NPM shim unwrapping (`unwrapNpmShim(shimPath)` when `kind === 'cmd'`):**
   - Reads the `.cmd` file and looks for the npm shim line containing `%*` and `%dp0%`.
   - Resolves the target path relative to the shim directory.
   - If the target ends in `.exe`, spawns it directly (`kind: 'direct'`).
   - If the target is invoked via `%_prog%` or `node(.exe)`, spawns `process.execPath` with `[target, ...args]` (`kind: 'node-script'`).
   - **Fallback:** If the `.cmd`/`.bat` file is not a recognized launcher or npm shim, `buildCmdCommand` spawns `cmd.exe /d /s /c` with `windowsVerbatimArguments: true`. Each argument is MSVC-quoted and cmd-metacharacter-escaped (`()%!^"<>&|`) twice by `quoteCmdArg`. Newlines in `cmd` arguments throw immediately (`SPAWN_ERROR`) because `cmd.exe` cannot safely pass literal newlines.

## Watchdog & Process-Tree Termination

- **Wall-clock limit (`--max-sec`, default `3600`):** Kills the process tree and sets `outcome = 'TIMEOUT'`.
- **Silence/stall limit (`--stall-sec`, default `900`):** Resets on every `stdout` or `stderr` chunk. If no bytes arrive for `--stall-sec` seconds, kills the process tree and sets `outcome = 'STALLED'`.
- **Process-tree kill (`killTree`):**
  - Windows: runs `taskkill /PID <pid> /T /F`, then `child.kill('SIGKILL')`.
  - POSIX: spawns with `detached: true` and kills the process group via `process.kill(-child.pid, 'SIGKILL')` (falling back to `child.kill('SIGKILL')`).

## Git Summary & `.git/info/exclude`

- **`ensureGitExclude(cwd)`:** Runs `git rev-parse --git-common-dir` and appends `.agent-runs/` to `<gitCommonDir>/info/exclude` if not already present (works for worktrees too without touching tracked `.gitignore`).
- **`inspectGitRepo(cwd)`:** If `cwd` is inside a git work tree:
  - Runs `git diff --numstat HEAD` (or `git diff --numstat` + `--cached` when `HEAD` does not exist yet).
  - Counts newly added tracked files (`--diff-filter=A`) and untracked non-ignored files (`git ls-files --others --exclude-standard -z`).
  - Ignores `.agent-runs/` paths.
  - Emits `changed=<N> files (+<added>/-<deleted>[, <new> new]) [<up to 20 files> ... +<more>]`.

## Leak Scanner

`inspectGitRepo` scans all `+` lines in the git diff and all lines of untracked text files (skipping files > 2 MiB, files containing a NUL byte, and `.agent-runs/`). Matches are reported as `leaks=<count> file:line(type) ...` without ever printing the matched secret value.

## `--verify` & `warn=empty_response`

- **`--verify "<cmd>"`:** Runs via `spawn(cmd, { shell: true })` with a 300-second timeout **only** when `outcome === 'DONE'` and `--mode` is not `plan`. On `FAIL`, prints the last 40 lines of combined stdout/stderr.
- **`warn=empty_response`:** After `DONE`, `agent-run.mjs` reads up to 4000 trailing chars from `<outDir>/last.md` (if present, e.g. `codex`) or `<outDir>/response.md`. If both are empty, it prints `warn=empty_response` and surfaces up to 1500 trailing chars of `stderr.log`.
