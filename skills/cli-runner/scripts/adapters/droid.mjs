const MODE_FLAGS = {
  plan: [],
  edit: ['--auto', 'low'],
  full: ['--skip-permissions-unsafe'],
};

export default {
  name: 'droid',
  bins: ['droid'],
  install: [
    'curl -fsSL https://app.factory.ai/cli | sh  # macOS / Linux',
    'irm https://app.factory.ai/cli/windows | iex  # Windows PowerShell',
  ],
  auth: {
    steps: [
      'Create an API key at https://app.factory.ai/settings/api-keys and set FACTORY_API_KEY in your shell environment',
      'Or run `droid` interactively in your own terminal to sign in; run `droid doctor` to check setup and auth',
    ],
    envVars: ['FACTORY_API_KEY'],
  },
  buildArgs(opts) {
    const modeFlags = MODE_FLAGS[opts.mode] ?? MODE_FLAGS.edit;
    const args = ['exec', '--output-format', 'text', '--cwd', opts.cwd];
    if (opts.model) args.push('--model', opts.model);
    args.push(...modeFlags);
    return { args, stdin: opts.prompt };
  },
  notes: 'Passes prompt via stdin (`droid exec`); default (plan) is read-only, edit uses --auto low, full uses --skip-permissions-unsafe; continue requires --extra "-s <session-id>".',
};
