const APPROVAL_MODES = {
  plan: 'plan',
  edit: 'auto-edit',
  full: 'yolo',
};

export default {
  name: 'qwen',
  bins: ['qwen'],
  install: ['npm i -g @qwen-code/qwen-code'],
  auth: {
    steps: [
      'Run `qwen` interactively in your own terminal and choose Qwen OAuth (opens browser)',
      'Or set OPENAI_API_KEY, OPENAI_BASE_URL, and OPENAI_MODEL for an OpenAI-compatible endpoint',
      'If Qwen reports "No auth type is selected", run `qwen` interactively once to pick an auth type or pass `--extra "--auth-type openai"` with the OpenAI env vars above',
    ],
    envVars: ['OPENAI_API_KEY'],
  },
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
