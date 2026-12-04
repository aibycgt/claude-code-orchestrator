import path from 'node:path';

export default {
  name: 'aider',
  bins: ['aider'],
  buildArgs(opts) {
    const args = [
      '--message-file',
      path.join(opts.outDir, 'prompt.md'),
      '--yes-always',
      '--no-auto-commits',
      '--no-pretty',
      '--no-stream',
    ];
    if (opts.model) args.push('--model', opts.model);
    if (opts.mode === 'plan') args.push('--chat-mode', 'ask');
    if (opts.continue) args.push('--restore-chat-history');
    for (const file of opts.files ?? []) args.push(file);
    return { args, promptFile: true };
  },
  notes: 'Reads prompt from <outDir>/prompt.md via --message-file; pass target files with --files.',
};
