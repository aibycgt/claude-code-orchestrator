const APPROVAL_MODES = {
  plan: 'plan',
  edit: 'auto-edit',
  full: 'yolo',
};

export default {
  name: 'qwen',
  bins: ['qwen'],
  buildArgs(opts) {
    const approval = APPROVAL_MODES[opts.mode] ?? APPROVAL_MODES.edit;
    const args = ['-p', 'Follow the instructions provided on stdin.'];
    if (opts.model) args.push('-m', opts.model);
    for (const dir of opts.addDirs ?? []) args.push('--include-directories', dir);
    args.push('--approval-mode', approval);
    if (opts.continue) args.push('--continue');
    return { args, stdin: opts.prompt };
  },
  notes: 'Gemini CLI fork; passes prompt via stdin, uses --approval-mode plan|auto-edit|yolo and --continue.',
};
