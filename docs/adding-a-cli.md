# Adding a CLI

## 1. Adapter Contract

Create `skills/cli-runner/scripts/adapters/<name>.mjs` (must match `/^[a-z0-9-]+$/`). `loadAdapter(name)` in `agent-run.mjs` resolves `<name>` directly to `adapters/<name>.mjs` and reads `mod.default`.

```js
import path from 'node:path';

export default {
  // Must match the filename (<name>.mjs) and --cli <name>
  name: 'mycli',

  // Executable names searched in order via PATH / PATHEXT
  bins: ['mycli', 'mycli-alt'],

  /**
   * Build CLI arguments and delivery options.
   * @param {object} opts
   * @param {string} opts.prompt     - Prompt text (from --prompt or --prompt-file)
   * @param {'plan'|'edit'|'full'} opts.mode
   * @param {string|null} opts.model
   * @param {boolean} opts.continue
   * @param {string[]} opts.addDirs  - From repeatable --add-dir
   * @param {string[]} opts.files    - From --files a,b
   * @param {string} opts.cwd        - Resolved working directory
   * @param {string} opts.outDir     - Resolved artifact directory
   * @returns {{ args: string[], stdin?: string, promptFile?: boolean, env?: Record<string, string> }}
   */
  buildArgs(opts) {
    const args = ['run'];
    if (opts.model) args.push('--model', opts.model);
    if (opts.mode === 'plan') args.push('--read-only');
    else if (opts.mode === 'full') args.push('--yolo');
    if (opts.continue) args.push('--continue');
    for (const dir of opts.addDirs ?? []) args.push('--add-dir', dir);

    // Prefer stdin (or promptFile: true with path.join(opts.outDir, 'prompt.md'))
    // so prompts avoid Windows' 28,000-char argv limit and cmd.exe quoting.
    return { args, stdin: opts.prompt };
  },

  // Optional: override resolved launcher in spawnBin (before unwrapNpmShim), for runs and --check.
  // resolveLauncher(resolvedBin) {
  //   return null; // or { path, kind, prefixArgs?: string[], env?: Record<string, string> }
  // },

  // Optional: preflight check called after bin resolution, before spawn (skipped for --dry-run).
  // preflight({ cwd, env, model, extraArgs, homeDir }) {
  //   return null; // or { outcome: 'AUTH_REQUIRED', reason: '...' }
  // },

  // Optional: patterns checked against stdout/stderr tails when the child exits 0.
  // errorPatterns: [/MyCliFatalError/],

  notes: 'Short summary of prompt delivery and CLI-specific quirks.',
};
```

Return rules for `buildArgs(opts)`:
- Return `stdin: opts.prompt` for stdin delivery.
- Return `promptFile: true` and read `path.join(opts.outDir, 'prompt.md')` for file delivery.
- Return neither `stdin` nor `promptFile` for argv delivery (subject to the 28,000-char limit).
- Optionally return `env: { ... }` to merge extra environment variables with `process.env`.
- Optionally define `resolveLauncher(resolvedBin)` returning `null` or `{ path, kind, prefixArgs?: string[], env?: object }`; applied in `spawnBin` before `unwrapNpmShim` for both runs and `--check`/`status` (`prefixArgs` are prepended to `args`, and `env` is merged).
- Optionally define `preflight({ cwd, env, model, extraArgs, homeDir })` returning `null` or `{ outcome: 'AUTH_REQUIRED', reason }` to fail fast before spawning (also surfaced by `--check` as `auth=MISSING (<reason>)`).
- Optionally define `errorPatterns: RegExp[]` to turn an exit-`0` run whose stdout/stderr tail matches an error pattern into `FAILED` with `warn=agent_error (exit 0 but error in output)`.

## 2. Create `SKILL.md`

Create `skills/<name>-cli/SKILL.md` (convention: <= 120 lines) with YAML frontmatter:

```markdown
---
name: mycli-cli
description: Delegate coding or review tasks to MyCLI headlessly via cli-runner. Use when the user asks to run MyCLI.
---
```

Include sections for:
- **Install & Auth** + `--check` command
- **Run via Bash Tool (`run_in_background: true`)**
- **Modes** (`plan`, `edit`, `full` flag mapping)
- **Models (examples)** (note: verify with `<cli> --help`)
- **Continue / Fix Round** (`--continue`)
- **Prompt Template** (`Goal`, `Files`, `Constraints`, `Verify`, `Reply format`)
- **Post-Run Review Checklist** (`outcome=DONE`, `changed=`, `leaks=0`, response tail)
- **Quirks & Safety**

## 3. Installer Discovery

`install.mjs` automatically discovers every `skills/<dir>/SKILL.md` folder at runtime — no changes to `install.mjs` are needed unless you add custom install behavior. Update `skills/cli-runner/scripts/test/install.test.mjs` if you want `--list` tests to assert the new skill name.

## 4. Add Tests

1. Add a `buildArgs` unit test in `skills/cli-runner/scripts/test/adapters.test.mjs` covering `bins`, `plan`/`edit`/`full`, `continue`, `model`, and `addDirs`/`files`.
2. If your adapter needs special runner integration coverage (e.g., custom `env`, `promptFile`, or `stdin`), add a test in `skills/cli-runner/scripts/test/runner.test.mjs` using `skills/cli-runner/scripts/test/fake-cli.mjs` via `--bin`.

Run the suite:

```bash
node --test skills/cli-runner/scripts/test/
```

## Checklist

- [ ] `skills/cli-runner/scripts/adapters/<name>.mjs` exports `{ name, bins, buildArgs, notes }`
- [ ] `skills/<name>-cli/SKILL.md` has `name` + `description` frontmatter and all standard sections
- [ ] `adapters.test.mjs` tests `plan`, `edit`, `full`, `continue`, `model`, and delivery
- [ ] `node --test skills/cli-runner/scripts/test/` passes
- [ ] Docs (`docs/cli-matrix.md`, `README.md`) updated
