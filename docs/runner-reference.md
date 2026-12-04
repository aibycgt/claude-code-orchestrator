# Runner Reference

Entry point: `skills/cli-runner/scripts/agent-run.mjs` (installed at `~/.claude/skills/cli-runner/scripts/agent-run.mjs` or `./.claude/skills/cli-runner/scripts/agent-run.mjs`).

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli <name> (--prompt "<text>" | --prompt-file <file>) [options]
```

## Flags

| Flag | Default | Description | Example |
| --- | --- | --- | --- |
| `--cli <name>` | *(required)* | Adapter name (`[a-z0-9-]+`): `codex`, `gemini`, `agy`, `qwen`, `opencode`, `aider`, `cursor` | `--cli codex` |
| `--prompt "<text>"` | *(required\*)* | Inline prompt text (mutually exclusive with `--prompt-file`) | `--prompt "Fix bug"` |
| `--prompt-file <file>` | *(required\*)* | Read UTF-8 prompt text from file | `--prompt-file /tmp/task.md` |
| `--model <id>` | `null` (CLI default) | Model identifier forwarded to the adapter | `--model gemini-2.5-pro` |
| `--mode <mode>` | `edit` | Execution mode: `plan`, `edit`, or `full` | `--mode plan` |
| `--continue` | `false` | Resume / continue previous session | `--continue` |
| `--add-dir <dir>` | `[]` | Additional directory access (repeatable; adapter-dependent) | `--add-dir ../shared` |
| `--files <a,b>` | `[]` | Comma-separated target files, trimmed (used by `aider`; repeatable) | `--files "src/a.js,test/a.test.js"` |
| `--cwd <dir>` | `process.cwd()` | Working directory for the agent and git inspection | `--cwd /path/to/project` |
| `--max-sec <n>` | `3600` | Hard wall-clock timeout in seconds (> 0) | `--max-sec 1800` |
| `--stall-sec <n>` | `900` | Kill if no stdout/stderr bytes arrive for `n` seconds (> 0) | `--stall-sec 300` |
| `--out-dir <dir>` | `<cwd>/.agent-runs/<cli>-<timestamp>` | Artifact output directory (`YYYYMMDD-HHMMSS-<4hex>`) | `--out-dir /tmp/run-1` |
| `--verify "<cmd>"` | `null` | Shell verification command run after `DONE` when `mode !== 'plan'` (300s timeout) | `--verify "npm test"` |
| `--extra "<raw>"` | `null` | Extra CLI flags split on whitespace respecting `"` and `'` quotes | `--extra "--verbose --tag 'v1'"` |
| `--dry-run` | `false` | Print resolved command and prompt delivery without running or writing files | `--dry-run` |
| `--check` | `false` | Check if binary exists on `PATH` and runs `--version` | `--check` |
| `--bin <path>` | adapter `bins` | Override executable path | `--bin /usr/local/bin/codex` |
| `-h`, `--help` | `false` | Print usage and exit `0` | `--help` |

\* `--prompt` or `--prompt-file` is required unless `--check` or `--help` is set.

## Outcomes & Exit Codes

### Exit Codes

| Exit Code | Meaning |
| --- | --- |
| `0` | `--help`, `--dry-run`, `--check` (installed, regardless of `auth` state), or run with `outcome=DONE` and (`--verify` not run or `verify=PASS`) |
| `1` | `--check` failed (`NOT_INSTALLED`/`ERROR`), `outcome !== 'DONE'`, or `verify=FAIL` |
| `2` | Invalid arguments, unknown `--cli`, unreadable/empty prompt, unterminated `--extra` quote, or argv prompt > 28,000 chars |

### Outcomes

| Outcome | Trigger | Process `exitCode` in `status.json` |
| --- | --- | --- |
| `DONE` | Child exited with code `0` (and did not match `adapter.errorPatterns`) | `0` |
| `FAILED` | Child exited non-zero, matched `adapter.errorPatterns`, or parent received `SIGINT`/`SIGTERM` | Child exit code (`0` if `errorPatterns` matched, or `1` if null) |
| `STALLED` | No stdout/stderr bytes for `--stall-sec`; process tree killed | Child exit code (or `1` if null) |
| `TIMEOUT` | Runtime exceeded `--max-sec`; process tree killed | Child exit code (or `1` if null) |
| `SPAWN_ERROR` | `spawn()` threw/errored or `.cmd` argument contained newlines | `1` |
| `NOT_INSTALLED` | No candidate in `--bin` / `adapter.bins` found on `PATH` | `1` |
| `AUTH_REQUIRED` | Optional `adapter.preflight()` returned `AUTH_REQUIRED` before spawn | `1` |

## Stdout Line Format

### Normal Run

```text
AGENT_RUN cli=<name> outcome=<OUTCOME> exit=<n> secs=<n> out=<rel-or-abs-path>
changed=<N> files (+<added>/-<deleted>[, <new> new]) [<file1> <file2> ...]
leaks=<N>[ <file>:<line>(<type>) ...]
verify=<PASS|FAIL>
[last 40 lines of verify output if verify=FAIL]
error=<spawnErrorMsg>
--- response (tail, max 4000 chars) ---
<tail of last.md if present and non-empty, else response.md>
warn=empty_response
warn=agent_error (exit 0 but error in output)
warn=auth_required
auth_step=<step>
hint=Login is interactive: the user must do it in their own terminal. Never ask the user to paste API keys into the chat.
--- stderr (tail, max 1500 chars) ---
<tail of stderr.log>
```

On `NOT_INSTALLED` (normal run):

```text
AGENT_RUN cli=<name> outcome=NOT_INSTALLED exit=1 secs=0 out=<rel-or-abs-path|->
error=CLI binary not found on PATH (<bins>)
install=<command>
hint=Install it yourself in your terminal, then re-run. Claude must not install it without the user's OK.
```

On `AUTH_REQUIRED` (preflight blocked before spawn):

```text
AGENT_RUN cli=<name> outcome=AUTH_REQUIRED exit=1 secs=0 out=<rel-or-abs-path>
reason=<preflightReason>
warn=auth_required
auth_step=<step>
hint=Login is interactive: the user must do it in their own terminal. Never ask the user to paste API keys into the chat.
```

Conditional lines:
- `changed=...` and `leaks=...` are printed only when `--cwd` is inside a git work tree.
- `verify=...` is printed only when `--verify` was executed (`outcome === 'DONE'` and `mode !== 'plan'`).
- `error=...` is printed only when `spawnErrorMsg` is set (or `NOT_INSTALLED`).
- `install=...` and `hint=...` are printed on `NOT_INSTALLED` (one `install=` line per adapter install command).
- `warn=empty_response` is printed when `outcome === 'DONE'` and both `last.md` and `response.md` tails are empty.
- `warn=agent_error (exit 0 but error in output)` is printed when the child exited `0` but `adapter.errorPatterns` matched stdout/stderr tail (flipping `outcome` to `FAILED`).
- `warn=auth_required`, `auth_step=...` (one per auth step), and `hint=...` are printed on `AUTH_REQUIRED`, or when `outcome !== 'DONE'` or response tail is empty and `detectAuthError()` matches `stderr` tail + response tail.
- `--- stderr (tail, max 1500 chars) ---` is printed when the response tail is empty or `outcome !== 'DONE'`, and `stderr.log` is non-empty.

### `--dry-run` Output

```text
DRY_RUN cli=<name> mode=<mode> model=<model|default>
bin=<resolvedPath|bin (not found on PATH)>
cwd=<resolvedCwd>
out=<outDisplay>
delivery=<stdin|file|argv> (<N> chars)
cmd=<bin> <sanitizedArgs>
```

### `--check` Output

```text
CHECK cli=<name> status=OK bin=<path> version=<firstStdoutOrStderrLine>
auth=<OK|MISSING|UNKNOWN> (<reason>)   # MISSING if preflight() returned AUTH_REQUIRED or statusArgs failed
auth_step=<step>    # printed when auth is MISSING or UNKNOWN

CHECK cli=<name> status=NOT_INSTALLED bins=<commaSeparatedBins>
install=<command>   # one line per adapter install command
hint=Install it yourself in your terminal, then re-run. Claude must not install it without the user's OK.

CHECK cli=<name> status=ERROR bin=<path> [exit=<code>] [error=<msg>|msg=<firstLine>]
```

## Artifacts in `out-dir`

Created on real runs (not created on `--dry-run`, `--check`, or `NOT_INSTALLED` without `--out-dir`):

| File | Contents |
| --- | --- |
| `prompt.md` | Exact UTF-8 prompt passed to the run |
| `response.md` | Full captured `stdout` of the CLI process |
| `stderr.log` | Full captured `stderr` (and `SPAWN_ERROR:` if spawn failed) |
| `status.json` | Machine-readable run summary (see schema below) |
| `last.md` | Created by `codex` adapter via `--output-last-message`; preferred for stdout tail if non-empty |

Note: If `NOT_INSTALLED` occurs **with** `--out-dir` explicitly set, only `status.json` is written.

## `status.json` Schema

| Field | Type | Description |
| --- | --- | --- |
| `cli` | `string` | Adapter name (e.g. `"codex"`) |
| `cmd` | `string[]` | Executable + sanitized args (inline prompt replaced with `<prompt:Nchars>`) |
| `mode` | `string` | `"plan"`, `"edit"`, or `"full"` |
| `model` | `string \| null` | `--model` value or `null` |
| `outcome` | `string` | One of `DONE`, `FAILED`, `STALLED`, `TIMEOUT`, `SPAWN_ERROR`, `NOT_INSTALLED`, `AUTH_REQUIRED` |
| `exitCode` | `number` | Numeric exit code (`0` on `DONE`, `1` on `NOT_INSTALLED`/`AUTH_REQUIRED`/`SPAWN_ERROR`, etc.) |
| `secs` | `number` | Elapsed wall-clock seconds rounded to 0.1s |
| `verify` | `"PASS" \| "FAIL" \| null` | Verification result, or `null` if `--verify` was not run |
| `authRequired` | `boolean` (optional) | Present and `true` on `AUTH_REQUIRED`, or when `detectAuthError()` matched after a failed or empty run |

## Adapter Contract Fields

Each `skills/cli-runner/scripts/adapters/<cli>.mjs` exports a default object with:
- Required: `name`, `bins`, `buildArgs(opts)`, `notes`
- Optional metadata: `install` (`string[]`), `auth` (`{ steps, envVars, statusArgs? }`)
- Optional `resolveLauncher(resolvedBin)`: returns `null` or `{ path, kind, prefixArgs?, env? }`; applied in `spawnBin` before `unwrapNpmShim` for both runs and `--check`/`status` (`prefixArgs` are prepended to `args`, and `env` is merged)
- Optional `preflight({ cwd, env, model, extraArgs, homeDir })`: returns `null` or `{ outcome: 'AUTH_REQUIRED', reason }` (called after bin resolution, before spawn; skipped on `--dry-run`; reported as `auth=MISSING (<reason>)` by `--check`)
- Optional `errorPatterns` (`RegExp[]`): checked against stdout/stderr tails when child exits `0`; any match turns `DONE` into `FAILED` and prints `warn=agent_error (exit 0 but error in output)`
