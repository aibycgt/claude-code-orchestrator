---
name: cli-runner
description: Shared headless runner, watchdog, leak scanner, and adapter registry for driving external terminal AI agent CLIs from Claude Code. Use when configuring agent-run.mjs flags, interpreting run outcomes, or adding a new CLI adapter.
---

# cli-runner

Generic Node >= 18 ESM runner (`scripts/agent-run.mjs`, zero dependencies) shared by all `*-cli` skills.

## Command

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli <name> (--prompt "<text>" | --prompt-file <file>) [options]
```

Use `./.claude/skills/...` if installed with `--project`. Always invoke via the Bash tool with `run_in_background: true` for real runs.

## Flags

| Flag | Default | Purpose |
| --- | --- | --- |
| `--cli <name>` | required | Adapter: `codex`, `gemini`, `agy`, `qwen`, `opencode`, `aider`, `cursor`, `claude`, `copilot`, `amp`, `crush`, `goose`, `droid` |
| `--prompt "<t>"` / `--prompt-file <f>` | required* | Prompt text or file (*not needed with `--check`) |
| `--model <id>` | CLI default | Model override passed to the CLI |
| `--mode plan\|edit\|full` | `edit` | `plan` read-only, `edit` auto-edit files, `full` auto-approve all |
| `--continue` | off | Resume the CLI's previous session |
| `--add-dir <dir>` | none | Repeatable extra directory access (where supported) |
| `--files a,b` | none | Comma-separated target files (used by `aider`) |
| `--cwd <dir>` | current dir | Working directory for the agent |
| `--max-sec <n>` | `3600` | Hard wall-clock timeout (kills process tree) |
| `--stall-sec <n>` | `900` | Kill if no stdout/stderr bytes arrive for `n` seconds |
| `--out-dir <dir>` | `<cwd>/.agent-runs/<cli>-<ts>` | Artifact output folder (auto-added to `.git/info/exclude`) |
| `--verify "<cmd>"` | none | Shell command run after `DONE` in non-`plan` mode (300s timeout) |
| `--extra "<raw>"` | none | Extra CLI flags split on spaces respecting quotes |
| `--dry-run` | off | Print resolved command + delivery method without executing |
| `--check` | off | Verify binary is on PATH and runs `--version` (exit `0`/`1`) |
| `--bin <path>` | adapter default | Override executable path |

## Outcomes & Exit Code

Exit code is `0` **only** when `outcome=DONE` and `--verify` (if run) is `PASS`.

| Outcome | Meaning |
| --- | --- |
| `DONE` | Process exited `0` |
| `FAILED` | Process exited non-zero |
| `STALLED` | No stdout/stderr bytes for `--stall-sec`; process tree killed |
| `TIMEOUT` | Exceeded `--max-sec`; process tree killed |
| `SPAWN_ERROR` | Failed to spawn executable or unsafe `.cmd` newline arg |
| `NOT_INSTALLED` | None of the adapter's `bins` were found on PATH |
| `AUTH_REQUIRED` | Adapter `preflight()` detected missing auth before spawn (exit `1`) |

## Output Format & Artifacts

Stdout is compact for Claude to consume:
```text
AGENT_RUN cli=codex outcome=DONE exit=0 secs=42 out=.agent-runs/codex-20261204-120000-a1b2
changed=2 files (+18/-4, 1 new) [src/app.js src/new.js]
leaks=0
verify=PASS
--- response (tail, max 4000 chars) ---
```

Artifacts written to `out-dir`: `prompt.md`, `response.md` (stdout), `stderr.log`, `status.json` (`cli`, `cmd` without prompt, `mode`, `model`, `outcome`, `exitCode`, `secs`, `verify`).

## Adapter Contract

Each adapter in `scripts/adapters/<cli>.mjs` exports a default object:

```js
export default {
  name: 'mycli',
  bins: ['mycli', 'mycli-alt'],
  buildArgs(opts) {
    // opts: { prompt, mode, model, continue, addDirs, files, cwd, outDir }
    return { args: ['--flag'], stdin: opts.prompt }; // or promptFile: true, optional env: {}
  },
  // Optional: resolveLauncher(resolvedBin) -> null | { path, kind, prefixArgs?, env? } (in spawnBin, before unwrapNpmShim)
  // Optional: preflight({ cwd, env, model, extraArgs, homeDir }) -> null | { outcome: 'AUTH_REQUIRED', reason }
  // Optional: errorPatterns: [/.../] (turns exit-0 DONE into FAILED with warn=agent_error)
  notes: 'Short summary of prompt delivery and quirks.',
};
```

- Prefer `stdin` or `promptFile: true` (`<outDir>/prompt.md`) to avoid Windows' ~30k argv limit and `cmd.exe` shim escaping.
- If neither `stdin` nor `promptFile` is returned, the runner enforces a 28,000-char prompt limit and fails fast.

## Adding a New CLI

1. Add `skills/cli-runner/scripts/adapters/<name>.mjs` matching the adapter contract.
2. Add a skill folder `skills/<name>-cli/SKILL.md` (≤ 120 lines) covering install, `--check`, modes, models, quirks, and safety.
3. Add adapter tests in `skills/cli-runner/scripts/test/` and run `node --test "skills/cli-runner/scripts/test/*.test.mjs"`.
