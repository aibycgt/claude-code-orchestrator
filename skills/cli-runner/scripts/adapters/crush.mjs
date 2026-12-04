const MODE_FLAGS = {
  plan: ['--normal'],
  edit: ['-y'],
  full: ['-yy'],
};

export default {
  name: 'crush',
  bins: ['crush'],
  install: ['npm i -g @charmland/crush'],
  auth: {
    steps: [
      'Run `crush login` in your own terminal to authenticate with a provider/platform',
      'Or configure a provider API key in Crush config (run `crush dirs` to see config paths)',
    ],
    envVars: [],
  },
  buildArgs(opts) {
    const modeFlags = MODE_FLAGS[opts.mode] ?? MODE_FLAGS.edit;
    const args = ['run', '--quiet', '--cwd', opts.cwd];
    if (opts.model) args.push('--model', opts.model);
    if (opts.continue) args.push('--continue');
    args.push(...modeFlags);
    return { args, stdin: opts.prompt };
  },
  // Crush keeps a per-project .crush/ (crush.db, logs) in the working directory.
  gitExclude: ['.crush/'],
  notes: 'Passes prompt via stdin (`crush run`); plan uses --normal (prompt-enforced), edit uses -y, full uses -yy.',
};
