import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const AUTH_ENV_VARS = [
  'OPENAI_API_KEY',
  'ANTHROPIC_API_KEY',
  'GEMINI_API_KEY',
  'OPENROUTER_API_KEY',
  'DEEPSEEK_API_KEY',
];
const KEY_FLAGS = ['--api-key', '--openai-api-key', '--anthropic-api-key'];
const API_KEY_LINE = /^[A-Z0-9_]*API_KEY=\S/;

function fileHasLine(filePath, predicate) {
  try {
    const st = fs.statSync(filePath);
    if (!st.isFile() || st.size > 1024 * 1024) return false;
    return fs.readFileSync(filePath, 'utf8').split(/\r?\n/).some(predicate);
  } catch {
    return false;
  }
}

export default {
  name: 'aider',
  bins: ['aider'],
  install: ['pip install aider-install && aider-install', 'pipx install aider-chat'],
  auth: {
    steps: [
      'Set the provider key env var (OPENAI_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY, OPENROUTER_API_KEY, DEEPSEEK_API_KEY)',
      'Or place it in `.env` or `~/.aider.conf.yml` (aider has no login command)',
    ],
    envVars: AUTH_ENV_VARS,
  },
  // Prevent aider from auto-accepting browser OAuth onboarding when no key is configured.
  preflight({ cwd, env = process.env, model = null, extraArgs = [], homeDir = os.homedir() } = {}) {
    if (AUTH_ENV_VARS.some((name) => Boolean(env?.[name]?.trim()))) return null;
    if ((extraArgs ?? []).some((a) => KEY_FLAGS.some((f) => a === f || a.startsWith(`${f}=`)))) return null;
    if (typeof model === 'string' && model.trim().toLowerCase().startsWith('ollama')) return null;
    if (cwd && fileHasLine(path.join(cwd, '.env'), (l) => API_KEY_LINE.test(l))) return null;
    if (homeDir && fileHasLine(path.join(homeDir, '.aider', 'oauth-keys.env'), (l) => API_KEY_LINE.test(l))) {
      return null;
    }
    const hasConfKey = (dir) =>
      Boolean(dir) &&
      fileHasLine(path.join(dir, '.aider.conf.yml'), (l) => !l.trimStart().startsWith('#') && l.includes('api-key'));
    if (hasConfKey(cwd) || hasConfKey(homeDir)) return null;
    return {
      outcome: 'AUTH_REQUIRED',
      reason: 'no aider API key configured (prevents interactive browser OAuth flow)',
    };
  },
  errorPatterns: [/litellm\.[A-Za-z]+Error/, /OpenrouterException/],
  buildArgs(opts) {
    const args = [
      '--message-file',
      path.join(opts.outDir, 'prompt.md'),
      '--yes-always',
      '--no-auto-commits',
      '--no-pretty',
      '--no-stream',
      '--no-gitignore',
      '--no-fancy-input',
      '--no-check-update',
      '--no-show-release-notes',
      '--analytics-disable',
    ];
    if (opts.model) args.push('--model', opts.model);
    if (opts.mode === 'plan') args.push('--chat-mode', 'ask');
    if (opts.continue) args.push('--restore-chat-history');
    for (const file of opts.files ?? []) args.push(file);
    return { args, promptFile: true };
  },
  // Aider writes .aider.chat.history.md / .aider.input.history / .aider.tags.cache.* into the repo root.
  gitExclude: ['.aider*'],
  notes: 'Reads prompt from <outDir>/prompt.md via --message-file; pass target files with --files.',
};
