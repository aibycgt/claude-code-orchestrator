import path from 'node:path';

const MODE_FLAGS = {
  plan: ['--sandbox', 'read-only'],
  edit: ['--full-auto'],
  full: ['--dangerously-bypass-approvals-and-sandbox'],
};

export default {
  name: 'codex',
  bins: ['codex'],
  buildArgs(opts) {
    const modeFlags = MODE_FLAGS[opts.mode] ?? MODE_FLAGS.edit;
    const args = ['exec'];
    if (opts.continue) args.push('resume', '--last');
    args.push('--skip-git-repo-check', '-C', opts.cwd);
    if (opts.model) args.push('-m', opts.model);
    for (const dir of opts.addDirs ?? []) args.push('--add-dir', dir);
    args.push(...modeFlags);
    args.push('--output-last-message', path.join(opts.outDir, 'last.md'), '-');
    return { args, stdin: opts.prompt };
  },
  notes: 'Passes prompt via stdin (-); writes final message to <outDir>/last.md.',
};
