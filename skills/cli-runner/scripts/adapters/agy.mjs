const MODE_FLAGS = {
  plan: ['--mode', 'plan'],
  edit: ['--mode', 'accept-edits'],
  full: ['--dangerously-skip-permissions'],
};

export default {
  name: 'agy',
  bins: ['agy'],
  buildArgs(opts) {
    const modeFlags = MODE_FLAGS[opts.mode] ?? MODE_FLAGS.edit;
    const args = ['-p', opts.prompt];
    if (opts.model) args.push('--model', opts.model);
    for (const dir of opts.addDirs ?? []) args.push('--add-dir', dir);
    args.push(...modeFlags);
    if (opts.continue) args.push('--continue');
    return { args };
  },
  notes: 'Google Antigravity CLI (.exe, no shell needed); passes prompt via -p argv (28k char limit).',
};
