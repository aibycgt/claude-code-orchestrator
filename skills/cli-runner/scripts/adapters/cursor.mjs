export default {
  name: 'cursor',
  bins: ['cursor-agent', 'agent'],
  buildArgs(opts) {
    const args = ['-p', '--output-format', 'text'];
    if (opts.model) args.push('-m', opts.model);
    if (opts.mode === 'plan') args.push('--mode', 'plan');
    else args.push('--force');
    if (opts.continue) args.push('--resume');
    args.push(opts.prompt);
    return { args };
  },
  notes: 'Resolves cursor-agent then agent; passes prompt via argv (28k char limit).',
};
