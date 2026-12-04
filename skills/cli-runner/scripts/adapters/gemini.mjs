const APPROVAL_MODES = {
  plan: 'plan',
  edit: 'auto_edit',
  full: 'yolo',
};

export default {
  name: 'gemini',
  bins: ['gemini'],
  buildArgs(opts) {
    const approval = APPROVAL_MODES[opts.mode] ?? APPROVAL_MODES.edit;
    const args = ['-p', 'Follow the instructions provided on stdin.', '--skip-trust'];
    if (opts.model) args.push('-m', opts.model);
    for (const dir of opts.addDirs ?? []) args.push('--include-directories', dir);
    args.push('--approval-mode', approval);
    if (opts.continue) args.push('--resume', 'latest');
    return { args, stdin: opts.prompt };
  },
  notes: 'Passes prompt via stdin with a short -p trigger; uses --approval-mode and --skip-trust.',
};
