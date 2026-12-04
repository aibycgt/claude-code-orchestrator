const MODE_FLAGS = {
  plan: ['--mode', 'plan'],
  edit: ['--allow-tool=write'],
  full: ['--allow-all'],
};

export default {
  name: 'copilot',
  bins: ['copilot'],
  install: ['npm i -g @github/copilot'],
  auth: {
    steps: [
      'Run `copilot login` in your own terminal to authenticate with GitHub Copilot',
      'See `copilot help environment` for supported token environment variables',
    ],
    envVars: [],
  },
  buildArgs(opts) {
    const modeFlags = MODE_FLAGS[opts.mode] ?? MODE_FLAGS.edit;
    const args = ['-p', opts.prompt, '-s', '--no-color'];
    if (opts.model) args.push('--model', opts.model);
    for (const dir of opts.addDirs ?? []) args.push('--add-dir', dir);
    args.push(...modeFlags);
    if (opts.continue) args.push('--continue');
    return { args };
  },
  notes: 'Passes prompt via -p argv (28k char limit) with -s --no-color; edit uses --allow-tool=write, full uses --allow-all.',
};
