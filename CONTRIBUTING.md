# Contributing

## Development Setup

- **Node.js >= 18** (no `npm install` needed — zero external dependencies).
- Optional: **Git** (for running git-integrated runner tests).

## Running Tests

```bash
node --test skills/cli-runner/scripts/test/
```

`skills/cli-runner/scripts/test/index.js` imports `adapters.test.mjs`, `install.test.mjs`, and `runner.test.mjs` so directory invocation works consistently across Node 18–22+ on Windows and POSIX.

## Code Style & Constraints

- **Zero dependencies:** Use only Node.js built-in modules (`node:fs`, `node:path`, `node:child_process`, etc.).
- **Pure ESM:** Use `.mjs` files with `import`/`export`.
- **Cross-platform:** Handle both Windows (`win32`, `PATHEXT`, `.cmd` shims, `taskkill`) and POSIX (`detached`, process groups).
- **Bounded regexes:** Avoid nested quantifiers in any regex (such as `LEAK_RULES`) to prevent ReDoS.
- **No personal data:** Never commit real usernames, emails, API keys, or absolute local user paths in code, tests, or docs.

## Pull Request Checklist

- [ ] All tests pass: `node --test skills/cli-runner/scripts/test/`
- [ ] New adapters include unit tests in `skills/cli-runner/scripts/test/adapters.test.mjs`
- [ ] `SKILL.md` files stay concise and accurate to the adapter implementation
- [ ] Documentation updated for any new flags, outcomes, or CLIs
- [ ] No `.agent-runs/` artifacts or secrets committed
