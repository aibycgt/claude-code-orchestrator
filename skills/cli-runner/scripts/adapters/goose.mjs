export default {
  name: 'goose',
  bins: ['goose'],
  install: [
    'winget install AgenticAIFoundation.gooseCLI  # Windows (NOT Pressly.Goose)',
    'curl -fsSL https://github.com/aaif-goose/goose/releases/download/stable/download_cli.sh | CONFIGURE=false bash  # macOS / Linux',
    'brew install block-goose-cli  # macOS / Linux Homebrew',
  ],
  auth: {
    steps: [
      'Run `goose configure` in your own terminal to select a provider and set credentials',
      'Run `goose doctor` to verify your Goose setup',
    ],
    envVars: [],
  },
  buildArgs(opts) {
    const args = ['run', '-i', '-', '-q', '--output-format', 'text'];
    if (opts.model) args.push('--model', opts.model);
    if (opts.continue) args.push('--resume');
    // GOOSE_MODE: `chat` = no tool calls (true read-only), `auto` = run tools without approval.
    // Headless runs cannot answer approval prompts, so edit and full both use `auto`.
    const env = { GOOSE_MODE: opts.mode === 'plan' ? 'chat' : 'auto' };
    return { args, stdin: opts.prompt, env };
  },
  notes: 'Passes prompt via stdin (`goose run -i -`); mode via GOOSE_MODE env (plan=chat, edit/full=auto).',
};
