# Workflows

## Delegation Prompt Template

Use a structured prompt so the external CLI stays scoped and produces verifiable results:

```markdown
## Goal
<Concrete outcome in 1-3 sentences>
## Files
- Focus on: <paths>
- Do not modify: <paths>
## Constraints
- <Language, style, compatibility, and security constraints; do not commit>
## Verify
- Run: <test or lint command>
## Reply format
- Brief bullet summary of modified files, checks run, and remaining risks.
```

For large specs on `argv`-delivery CLIs (`agy`, `opencode`, `cursor`), write the spec into a repo file and reference its path instead of pasting > 28,000 characters.

## Previewing & Verifying Runs

- **Preview command (`--dry-run`):** Check resolved binary, delivery method, and flags before running:
  ```bash
  node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
    --cli gemini --mode plan --cwd /path/to/project \
    --prompt "Review src/auth.js for edge cases." --dry-run
  ```
- **Automatic verification (`--verify`):** Runs a shell command after `DONE` in `edit`/`full` mode (skipped in `plan` mode; 300s timeout). Exit code is `0` only if both the CLI and `--verify` pass.
- **Pass-through flags (`--extra`):** Appends extra raw flags to the adapter's command (split on spaces, respecting `"` and `'` quotes):
  ```bash
  node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
    --cli codex --mode edit --cwd /path/to/project \
    --extra "--profile fast" \
    --prompt "Refactor src/utils.js."
  ```

## Concrete CLI Examples

### Codex: Scoped Edit + `--verify`

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli codex --mode edit --cwd /path/to/project \
  --prompt-file /tmp/codex-task.md \
  --verify "npm test"
```

### Gemini: Second Opinion in `plan` Mode

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli gemini --mode plan --cwd /path/to/project \
  --prompt "Audit src/auth.js for race conditions and missing error handling. Suggest minimal fixes."
```

### Aider: Explicit File Scope with `--files`

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli aider --mode edit --cwd /path/to/project \
  --files "src/parser.js,test/parser.test.js" \
  --prompt "Handle empty input without throwing." \
  --verify "npm test"
```

### Cursor: Targeted Refactor

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli cursor --mode edit --cwd /path/to/project \
  --prompt "Extract duplicate validation in src/routes.js into a helper." \
  --verify "npm test"
```

## Fix Rounds with `--continue`

When `--verify` fails or a review finds an issue, resume the same session in the same `--cwd`:

```bash
node ~/.claude/skills/cli-runner/scripts/agent-run.mjs \
  --cli codex --mode edit --continue --cwd /path/to/project \
  --prompt "Fix the failing unit test in test/parser.test.js; keep existing exports." \
  --verify "npm test"
```

## Parallel Runs (Manual Worktree Isolation)

`agent-run.mjs` does not manage git worktrees automatically. To run two agents in parallel on the same repository without edit conflicts:

1. Create separate git worktrees:
   ```bash
   git worktree add ../wt-codex -b feat/codex-task
   git worktree add ../wt-gemini -b feat/gemini-task
   ```
2. Run each agent with its own `--cwd` (each gets its own `<cwd>/.agent-runs/<cli>-<timestamp>` folder):
   ```bash
   node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli codex --cwd ../wt-codex --prompt "..."
   node ~/.claude/skills/cli-runner/scripts/agent-run.mjs --cli gemini --cwd ../wt-gemini --prompt "..."
   ```
3. Review each worktree's `git diff` before merging.

## Reviewing Results

After every run, check:

1. `AGENT_RUN ... outcome=DONE exit=0` and `verify=PASS` (if `--verify` was used).
2. `changed=` line for unexpected files or large deletions, then inspect `git diff`.
3. `leaks=0` — if non-zero, inspect every `file:line(type)` before accepting or committing.
4. Response tail (or full `<out>/last.md` / `<out>/response.md`, and `<out>/stderr.log` on failure).
