export default {
  name: 'opencode',
  bins: ['opencode'],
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
