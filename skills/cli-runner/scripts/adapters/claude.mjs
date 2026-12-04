const MODE_FLAGS = {
  plan: ['--permission-mode', 'plan'],
  edit: ['--permission-mode', 'acceptEdits'],
  full: ['--dangerously-skip-permissions'],
};

export default {
  name: 'claude',
  bins: ['claude'],
  install: ['npm i -g @anthropic-ai/claude-code'],
  auth: {
    steps: [
      'Run `claude` interactively (or `claude auth` / `claude setup-token`) in your own terminal to sign in',
      'Or set ANTHROPIC_API_KEY in your shell environment',
    ],
    envVars: ['ANTHROPIC_API_KEY'],
    statusArgs: ['auth', 'status'],
  },
  buildArgs(opts) {
    const modeFlags = MODE_FLAGS[opts.mode] ?? MODE_FLAGS.edit;
    const args = ['-p', '--output-format', 'text'];
    if (opts.model) args.push('--model', opts.model);
    for (const dir of opts.addDirs ?? []) args.push('--add-dir', dir);
    args.push(...modeFlags);
    if (opts.continue) args.push('--continue');
    // Strip nested-session markers so claude -p can run from inside Claude Code.
    return {
      args,
      stdin: opts.prompt,
      env: { CLAUDECODE: undefined, CLAUDE_CODE_ENTRYPOINT: undefined },
    };
  },
  notes: 'Passes prompt via stdin (-p --output-format text); strips CLAUDECODE and CLAUDE_CODE_ENTRYPOINT.',
};
