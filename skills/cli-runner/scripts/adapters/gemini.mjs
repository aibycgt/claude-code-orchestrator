const APPROVAL_MODES = {
  plan: 'plan',
  edit: 'auto_edit',
  full: 'yolo',
};

export default {
  name: 'gemini',
  bins: ['gemini'],
  install: ['npm i -g @google/gemini-cli'],
  auth: {
    steps: [
      'Create an API key at https://aistudio.google.com/apikey and set GEMINI_API_KEY (`export GEMINI_API_KEY=...`; PowerShell: `$env:GEMINI_API_KEY="..."`, persist with `setx GEMINI_API_KEY "..."`)',
      'Or run `gemini` interactively in your own terminal and pick a login method (free "Login with Google" may fail with IneligibleTierError)',
      'For Vertex AI: set GOOGLE_API_KEY and GOOGLE_GENAI_USE_VERTEXAI=true',
    ],
    envVars: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'],
  },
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
