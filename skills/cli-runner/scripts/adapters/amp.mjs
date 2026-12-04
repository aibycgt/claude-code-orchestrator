import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export default {
  name: 'amp',
  // Without saved credentials, `amp -x` starts a browser device-login flow on its own.
  // Block the run instead; only file existence is checked, never contents.
  preflight({ env = process.env, homeDir = os.homedir() } = {}) {
    if (env?.AMP_API_KEY?.trim()) return null;
    const dataHome = env?.XDG_DATA_HOME?.trim() || path.join(homeDir, '.local', 'share');
    if (fs.existsSync(path.join(dataHome, 'amp', 'secrets.json'))) return null;
    return { outcome: 'AUTH_REQUIRED', reason: 'no Amp login or AMP_API_KEY (prevents browser device-login flow)' };
  },
  bins: ['amp'],
  install: ['npm i -g @sourcegraph/amp'],
  auth: {
    steps: [
      'Run `amp login` in your own terminal to sign in to Amp',
      'Or set AMP_API_KEY in your shell environment (create one at /settings/security#access-token on your Amp server)',
    ],
    envVars: ['AMP_API_KEY'],
  },
  buildArgs(opts) {
    const args = opts.continue ? ['last'] : [];
    args.push('--no-color', '--no-ide');
    if (opts.model) args.push('--model', opts.model);
    // Keep -x last because it takes an optional [message] arg; prompt arrives on stdin.
    args.push('-x');
    return { args, stdin: opts.prompt };
  },
  notes: 'Passes prompt via stdin (-x); no CLI mode/permission flags (plan is prompt-enforced; permissions live in settings.json).',
};
