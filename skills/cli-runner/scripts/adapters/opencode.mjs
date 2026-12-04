export default {
  name: 'opencode',
  bins: ['opencode'],
  install: ['npm i -g opencode-ai', 'brew install anomalyco/tap/opencode'],
  auth: {
    steps: [
      "Run `opencode auth login` in your own terminal (pick provider and paste key into opencode's own prompt)",
      'Run `opencode auth list` to confirm configured providers',
    ],
    envVars: [],
  },
  buildArgs(opts) {
    const agent = opts.mode === 'plan' ? 'plan' : 'build';
    const args = ['run'];
    if (opts.model) args.push('-m', opts.model);
    if (opts.continue) args.push('--continue');
    args.push('--agent', agent, opts.prompt);
    return { args };
  },
  notes: 'Passes prompt via argv (28k char limit); maps plan->plan agent, edit/full->build agent.',
};
