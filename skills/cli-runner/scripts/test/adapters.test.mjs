import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { loadAdapter, parseArgs, splitExtraArgs } from '../agent-run.mjs';
import { pickLatestVersion } from '../adapters/cursor.mjs';

const BASE_OPTS = {
  prompt: 'Implement feature X',
  mode: 'edit',
  model: null,
  continue: false,
  addDirs: [],
  files: [],
  cwd: '/workspace/demo',
  outDir: '/workspace/demo/.agent-runs/run-1',
};

test('codex adapter: plan/edit/full/continue/model/addDirs', async () => {
  const codex = await loadAdapter('codex');
  assert.equal(codex.name, 'codex');
  assert.deepEqual(codex.bins, ['codex']);

  const plan = codex.buildArgs({ ...BASE_OPTS, mode: 'plan', model: 'gpt-5-demo', addDirs: ['/extra'] });
  assert.equal(plan.stdin, BASE_OPTS.prompt);
  assert.equal(plan.args[0], 'exec');
  assert.ok(plan.args.includes('--skip-git-repo-check'));
  assert.ok(plan.args.includes('-C'));
  assert.ok(plan.args.includes('--sandbox'));
  assert.ok(plan.args.includes('read-only'));
  assert.ok(plan.args.includes('-m'));
  assert.ok(plan.args.includes('gpt-5-demo'));
  assert.ok(plan.args.includes('--add-dir'));
  assert.ok(plan.args.includes('/extra'));
  assert.ok(plan.args.includes('--output-last-message'));
  assert.ok(plan.args.includes(path.join(BASE_OPTS.outDir, 'last.md')));
  assert.equal(plan.args.at(-1), '-');

  const edit = codex.buildArgs({ ...BASE_OPTS, mode: 'edit' });
  assert.ok(edit.args.includes('--full-auto'));

  const full = codex.buildArgs({ ...BASE_OPTS, mode: 'full' });
  assert.ok(full.args.includes('--dangerously-bypass-approvals-and-sandbox'));

  const cont = codex.buildArgs({ ...BASE_OPTS, continue: true });
  assert.deepEqual(cont.args.slice(0, 3), ['exec', 'resume', '--last']);
  assert.equal(cont.stdin, BASE_OPTS.prompt);
});

test('gemini adapter: plan/edit/full/continue/model/addDirs', async () => {
  const gemini = await loadAdapter('gemini');
  assert.deepEqual(gemini.bins, ['gemini']);

  const plan = gemini.buildArgs({ ...BASE_OPTS, mode: 'plan', model: 'gemini-demo', addDirs: ['/docs'] });
  assert.equal(plan.stdin, BASE_OPTS.prompt);
  assert.ok(plan.args.includes('--skip-trust'));
  assert.ok(plan.args.includes('-m'));
  assert.ok(plan.args.includes('gemini-demo'));
  assert.ok(plan.args.includes('--include-directories'));
  assert.ok(plan.args.includes('/docs'));
  assert.equal(plan.args[plan.args.indexOf('--approval-mode') + 1], 'plan');

  const edit = gemini.buildArgs({ ...BASE_OPTS, mode: 'edit' });
  assert.equal(edit.args[edit.args.indexOf('--approval-mode') + 1], 'auto_edit');

  const full = gemini.buildArgs({ ...BASE_OPTS, mode: 'full', continue: true });
  assert.equal(full.args[full.args.indexOf('--approval-mode') + 1], 'yolo');
  assert.equal(full.args[full.args.indexOf('--resume') + 1], 'latest');
});

test('qwen adapter: plan/edit/full/continue/model (no --skip-trust)', async () => {
  const qwen = await loadAdapter('qwen');
  assert.deepEqual(qwen.bins, ['qwen']);

  const plan = qwen.buildArgs({ ...BASE_OPTS, mode: 'plan', model: 'qwen-demo' });
  assert.equal(plan.stdin, BASE_OPTS.prompt);
  assert.ok(!plan.args.includes('--skip-trust'));
  assert.equal(plan.args[plan.args.indexOf('--approval-mode') + 1], 'plan');
  assert.equal(plan.args[plan.args.indexOf('-m') + 1], 'qwen-demo');

  const edit = qwen.buildArgs({ ...BASE_OPTS, mode: 'edit' });
  assert.equal(edit.args[edit.args.indexOf('--approval-mode') + 1], 'auto-edit');

  const full = qwen.buildArgs({ ...BASE_OPTS, mode: 'full', continue: true });
  assert.equal(full.args[full.args.indexOf('--approval-mode') + 1], 'yolo');
  assert.ok(full.args.includes('--continue'));
});

test('agy adapter: plan/edit/full/continue/model/addDirs', async () => {
  const agy = await loadAdapter('agy');
  assert.deepEqual(agy.bins, ['agy']);

  const plan = agy.buildArgs({ ...BASE_OPTS, mode: 'plan', model: 'agy-demo', addDirs: ['/lib'] });
  assert.equal(plan.stdin, undefined);
  assert.deepEqual(plan.args.slice(0, 2), ['-p', BASE_OPTS.prompt]);
  assert.equal(plan.args[plan.args.indexOf('--model') + 1], 'agy-demo');
  assert.equal(plan.args[plan.args.indexOf('--add-dir') + 1], '/lib');
  assert.equal(plan.args[plan.args.indexOf('--mode') + 1], 'plan');

  const edit = agy.buildArgs({ ...BASE_OPTS, mode: 'edit' });
  assert.equal(edit.args[edit.args.indexOf('--mode') + 1], 'accept-edits');

  const full = agy.buildArgs({ ...BASE_OPTS, mode: 'full', continue: true });
  assert.ok(full.args.includes('--dangerously-skip-permissions'));
  assert.ok(full.args.includes('--continue'));
});

test('opencode adapter: plan/edit/full/continue/model', async () => {
  const opencode = await loadAdapter('opencode');
  assert.deepEqual(opencode.bins, ['opencode']);

  const plan = opencode.buildArgs({ ...BASE_OPTS, mode: 'plan', model: 'provider/model-a' });
  assert.equal(plan.args[0], 'run');
  assert.equal(plan.args[plan.args.indexOf('-m') + 1], 'provider/model-a');
  assert.equal(plan.args[plan.args.indexOf('--agent') + 1], 'plan');
  assert.equal(plan.args.at(-1), BASE_OPTS.prompt);

  const edit = opencode.buildArgs({ ...BASE_OPTS, mode: 'edit' });
  assert.equal(edit.args[edit.args.indexOf('--agent') + 1], 'build');

  const full = opencode.buildArgs({ ...BASE_OPTS, mode: 'full', continue: true });
  assert.equal(full.args[full.args.indexOf('--agent') + 1], 'build');
  assert.ok(full.args.includes('--continue'));
});

test('aider adapter: plan/edit/full/continue/model/files', async () => {
  const aider = await loadAdapter('aider');
  assert.deepEqual(aider.bins, ['aider']);

  const plan = aider.buildArgs({
    ...BASE_OPTS,
    mode: 'plan',
    model: 'sonnet-demo',
    files: ['a.js', 'b.js'],
  });
  assert.equal(plan.promptFile, true);
  assert.equal(plan.args[plan.args.indexOf('--message-file') + 1], path.join(BASE_OPTS.outDir, 'prompt.md'));
  assert.ok(plan.args.includes('--yes-always'));
  assert.ok(plan.args.includes('--no-auto-commits'));
  assert.ok(plan.args.includes('--no-pretty'));
  assert.ok(plan.args.includes('--no-stream'));
  for (const flag of [
    '--no-gitignore',
    '--no-fancy-input',
    '--no-check-update',
    '--no-show-release-notes',
    '--analytics-disable',
  ]) {
    assert.ok(plan.args.includes(flag), `expected aider flag ${flag}`);
  }
  assert.equal(plan.args[plan.args.indexOf('--model') + 1], 'sonnet-demo');
  assert.equal(plan.args[plan.args.indexOf('--chat-mode') + 1], 'ask');
  assert.deepEqual(plan.args.slice(-2), ['a.js', 'b.js']);

  const edit = aider.buildArgs({ ...BASE_OPTS, mode: 'edit', continue: true });
  assert.ok(!edit.args.includes('--chat-mode'));
  assert.ok(edit.args.includes('--restore-chat-history'));

  const full = aider.buildArgs({ ...BASE_OPTS, mode: 'full' });
  assert.ok(!full.args.includes('--chat-mode'));
});

test('cursor adapter: bins order + plan/edit/full/continue/model', async () => {
  const cursor = await loadAdapter('cursor');
  assert.deepEqual(cursor.bins, ['cursor-agent', 'agent']);

  const plan = cursor.buildArgs({ ...BASE_OPTS, mode: 'plan', model: 'cursor-demo' });
  assert.deepEqual(plan.args.slice(0, 4), ['-p', '--output-format', 'text', '--trust']);
  assert.equal(plan.args[plan.args.indexOf('--model') + 1], 'cursor-demo');
  assert.equal(plan.args[plan.args.indexOf('--mode') + 1], 'plan');
  assert.ok(!plan.args.includes('--force'));
  assert.equal(plan.args.at(-1), BASE_OPTS.prompt);

  const edit = cursor.buildArgs({ ...BASE_OPTS, mode: 'edit' });
  assert.ok(edit.args.includes('--trust'));
  assert.ok(edit.args.includes('--force'));

  const full = cursor.buildArgs({ ...BASE_OPTS, mode: 'full', continue: true });
  assert.ok(full.args.includes('--trust'));
  assert.ok(full.args.includes('--force'));
  assert.ok(full.args.includes('--continue'));
  assert.ok(!full.args.includes('--resume'));
});

test('claude adapter: plan/edit/full/continue/model/addDirs + strips nested session env', async () => {
  const claude = await loadAdapter('claude');
  assert.equal(claude.name, 'claude');
  assert.deepEqual(claude.bins, ['claude']);

  const plan = claude.buildArgs({ ...BASE_OPTS, mode: 'plan', model: 'sonnet', addDirs: ['/extra'] });
  assert.equal(plan.stdin, BASE_OPTS.prompt);
  assert.deepEqual(plan.args.slice(0, 3), ['-p', '--output-format', 'text']);
  assert.equal(plan.args[plan.args.indexOf('--model') + 1], 'sonnet');
  assert.equal(plan.args[plan.args.indexOf('--add-dir') + 1], '/extra');
  assert.equal(plan.args[plan.args.indexOf('--permission-mode') + 1], 'plan');
  assert.equal(plan.env.CLAUDECODE, undefined);
  assert.equal(plan.env.CLAUDE_CODE_ENTRYPOINT, undefined);
  assert.ok('CLAUDECODE' in plan.env && 'CLAUDE_CODE_ENTRYPOINT' in plan.env);

  const edit = claude.buildArgs({ ...BASE_OPTS, mode: 'edit' });
  assert.equal(edit.args[edit.args.indexOf('--permission-mode') + 1], 'acceptEdits');

  const full = claude.buildArgs({ ...BASE_OPTS, mode: 'full', continue: true });
  assert.ok(full.args.includes('--dangerously-skip-permissions'));
  assert.ok(full.args.includes('--continue'));
});

test('copilot adapter: plan/edit/full/continue/model/addDirs (argv)', async () => {
  const copilot = await loadAdapter('copilot');
  assert.equal(copilot.name, 'copilot');
  assert.deepEqual(copilot.bins, ['copilot']);

  const plan = copilot.buildArgs({ ...BASE_OPTS, mode: 'plan', model: 'auto', addDirs: ['/docs'] });
  assert.equal(plan.stdin, undefined);
  assert.equal(plan.promptFile, undefined);
  assert.deepEqual(plan.args.slice(0, 4), ['-p', BASE_OPTS.prompt, '-s', '--no-color']);
  assert.equal(plan.args[plan.args.indexOf('--model') + 1], 'auto');
  assert.equal(plan.args[plan.args.indexOf('--add-dir') + 1], '/docs');
  assert.equal(plan.args[plan.args.indexOf('--mode') + 1], 'plan');
  assert.ok(!plan.args.includes('--allow-all'));
  assert.ok(!plan.args.includes('--allow-tool=write'));

  const edit = copilot.buildArgs({ ...BASE_OPTS, mode: 'edit' });
  assert.ok(edit.args.includes('--allow-tool=write'));

  const full = copilot.buildArgs({ ...BASE_OPTS, mode: 'full', continue: true });
  assert.ok(full.args.includes('--allow-all'));
  assert.ok(full.args.includes('--continue'));
});

test('amp adapter: plan/edit/full/continue/model (stdin)', async () => {
  const amp = await loadAdapter('amp');
  assert.equal(amp.name, 'amp');
  assert.deepEqual(amp.bins, ['amp']);

  const plan = amp.buildArgs({ ...BASE_OPTS, mode: 'plan', model: 'openai/gpt-6-astra' });
  assert.equal(plan.stdin, BASE_OPTS.prompt);
  assert.ok(plan.args.includes('--no-color'));
  assert.ok(plan.args.includes('--no-ide'));
  assert.equal(plan.args[plan.args.indexOf('--model') + 1], 'openai/gpt-6-astra');
  assert.equal(plan.args.at(-1), '-x');

  const edit = amp.buildArgs({ ...BASE_OPTS, mode: 'edit' });
  assert.equal(edit.stdin, BASE_OPTS.prompt);
  assert.equal(edit.args.at(-1), '-x');

  const full = amp.buildArgs({ ...BASE_OPTS, mode: 'full', continue: true });
  assert.equal(full.args[0], 'last');
  assert.equal(full.args.at(-1), '-x');
  assert.equal(full.stdin, BASE_OPTS.prompt);
});

test('crush adapter: plan/edit/full/continue/model (stdin)', async () => {
  const crush = await loadAdapter('crush');
  assert.equal(crush.name, 'crush');
  assert.deepEqual(crush.bins, ['crush']);

  const plan = crush.buildArgs({ ...BASE_OPTS, mode: 'plan', model: 'anthropic/sonnet' });
  assert.equal(plan.stdin, BASE_OPTS.prompt);
  assert.equal(plan.args[0], 'run');
  assert.ok(plan.args.includes('--quiet'));
  assert.equal(plan.args[plan.args.indexOf('--cwd') + 1], BASE_OPTS.cwd);
  assert.equal(plan.args[plan.args.indexOf('--model') + 1], 'anthropic/sonnet');
  assert.ok(plan.args.includes('--normal'));
  assert.ok(!plan.args.includes('-y') && !plan.args.includes('-yy'));

  const edit = crush.buildArgs({ ...BASE_OPTS, mode: 'edit' });
  assert.ok(edit.args.includes('-y'));
  assert.ok(!edit.args.includes('-yy'));

  const full = crush.buildArgs({ ...BASE_OPTS, mode: 'full', continue: true });
  assert.ok(full.args.includes('-yy'));
  assert.ok(full.args.includes('--continue'));
});

test('goose adapter: plan/edit/full/continue/model (stdin)', async () => {
  const goose = await loadAdapter('goose');
  assert.equal(goose.name, 'goose');
  assert.deepEqual(goose.bins, ['goose']);

  const plan = goose.buildArgs({ ...BASE_OPTS, mode: 'plan', model: 'goose-demo' });
  assert.equal(plan.stdin, BASE_OPTS.prompt);
  assert.deepEqual(plan.args.slice(0, 6), ['run', '-i', '-', '-q', '--output-format', 'text']);
  assert.equal(plan.args[plan.args.indexOf('--model') + 1], 'goose-demo');

  const edit = goose.buildArgs({ ...BASE_OPTS, mode: 'edit' });
  assert.equal(edit.stdin, BASE_OPTS.prompt);

  const full = goose.buildArgs({ ...BASE_OPTS, mode: 'full', continue: true });
  assert.ok(full.args.includes('--resume'));
  assert.equal(full.stdin, BASE_OPTS.prompt);
});

test('droid adapter: plan/edit/full/continue/model (stdin)', async () => {
  const droid = await loadAdapter('droid');
  assert.equal(droid.name, 'droid');
  assert.deepEqual(droid.bins, ['droid']);

  const plan = droid.buildArgs({ ...BASE_OPTS, mode: 'plan', model: 'claude-sonnet-5' });
  assert.equal(plan.stdin, BASE_OPTS.prompt);
  assert.deepEqual(plan.args.slice(0, 5), ['exec', '--output-format', 'text', '--cwd', BASE_OPTS.cwd]);
  assert.equal(plan.args[plan.args.indexOf('--model') + 1], 'claude-sonnet-5');
  assert.ok(!plan.args.includes('--auto'));
  assert.ok(!plan.args.includes('--skip-permissions-unsafe'));

  const edit = droid.buildArgs({ ...BASE_OPTS, mode: 'edit' });
  assert.equal(edit.args[edit.args.indexOf('--auto') + 1], 'low');

  const full = droid.buildArgs({ ...BASE_OPTS, mode: 'full', continue: true });
  assert.ok(full.args.includes('--skip-permissions-unsafe'));
  assert.ok(!full.args.includes('--auto'));
  assert.ok(!full.args.includes('--continue') && !full.args.includes('--last'));
});

test('cursor pickLatestVersion selects highest numeric date/timestamp and ignores non-matching names', () => {
  assert.equal(
    pickLatestVersion([
      'README.txt',
      'latest',
      '2026.2.9-01-02-03-abcdef',
      '2026.12.4-09-00-00-123456',
      '2026.12.4-10-00-00-abcdef',
      '2026.12.10-00-00-00-00ff00',
      '2026.12.4-deadbeef',
    ]),
    '2026.12.10-00-00-00-00ff00'
  );
  assert.equal(
    pickLatestVersion(['2026.12.4-deadbeef', '2026.12.4-00-00-01-cafe01', '2026.12.4-00-00-00-cafe00']),
    '2026.12.4-00-00-01-cafe01'
  );
  assert.equal(pickLatestVersion(['foo', '2026.12.4-NOTHEX', '2026.12.4']), null);
});

test('cursor resolveLauncher requires node.exe and index.js and returns null otherwise', async (t) => {
  const cursor = await loadAdapter('cursor');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cursor-launcher-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const shim = path.join(tmp, 'cursor-agent.cmd');
  fs.writeFileSync(shim, '@echo off\r\n', 'utf8');
  const verDir = path.join(tmp, 'versions', '2026.12.4-10-00-00-abc123');
  fs.mkdirSync(verDir, { recursive: true });

  // Neither node.exe nor index.js
  assert.equal(cursor.resolveLauncher({ path: shim, kind: 'cmd' }), null);

  // Only node.exe
  const nodeExe = path.join(verDir, 'node.exe');
  fs.writeFileSync(nodeExe, '', 'utf8');
  assert.equal(cursor.resolveLauncher({ path: shim, kind: 'cmd' }), null);

  // Non-cursor shim name
  const indexJs = path.join(verDir, 'index.js');
  fs.writeFileSync(indexJs, '', 'utf8');
  assert.equal(cursor.resolveLauncher({ path: path.join(tmp, 'other.cmd'), kind: 'cmd' }), null);

  if (process.platform === 'win32') {
    assert.deepEqual(cursor.resolveLauncher({ path: shim, kind: 'cmd' }), {
      path: nodeExe,
      kind: 'direct',
      prefixArgs: [indexJs],
      env: { CURSOR_INVOKED_AS: 'cursor-agent.cmd' },
    });
    const agentShim = path.join(tmp, 'AGENT.CMD');
    fs.writeFileSync(agentShim, '@echo off\r\n', 'utf8');
    assert.deepEqual(cursor.resolveLauncher({ path: agentShim, kind: 'cmd' }), {
      path: nodeExe,
      kind: 'direct',
      prefixArgs: [indexJs],
      env: { CURSOR_INVOKED_AS: 'AGENT.CMD' },
    });
  } else {
    assert.equal(cursor.resolveLauncher({ path: shim, kind: 'cmd' }), null);
  }
});

test('parseArgs and splitExtraArgs', () => {
  const parsed = parseArgs([
    '--cli',
    'aider',
    '--prompt',
    'hi',
    '--mode',
    'plan',
    '--model',
    'm1',
    '--continue',
    '--add-dir',
    'd1',
    '--add-dir',
    'd2',
    '--files',
    'a.js, b.js',
    '--max-sec',
    '120',
    '--stall-sec',
    '30',
    '--verify',
    'npm test',
    '--extra',
    '--foo "bar baz" \'qux\'',
    '--dry-run',
  ]);
  assert.equal(parsed.cli, 'aider');
  assert.equal(parsed.mode, 'plan');
  assert.equal(parsed.continue, true);
  assert.deepEqual(parsed.addDirs, ['d1', 'd2']);
  assert.deepEqual(parsed.files, ['a.js', 'b.js']);
  assert.equal(parsed.maxSec, 120);
  assert.equal(parsed.stallSec, 30);
  assert.equal(parsed.dryRun, true);
  assert.deepEqual(splitExtraArgs(parsed.extra), ['--foo', 'bar baz', 'qux']);

  assert.throws(() => parseArgs(['--prompt', 'hi']), /--cli is required/);
  assert.throws(() => parseArgs(['--cli', 'codex', '--mode', 'bogus', '--prompt', 'hi']), /Invalid --mode/);
  assert.throws(() => parseArgs(['--cli', '../evil', '--prompt', 'hi']), /Invalid --cli/);
  assert.throws(() => parseArgs(['--cli', 'codex', '--prompt', 'a', '--prompt-file', 'b']), /not both/);
  assert.throws(() => splitExtraArgs('--foo "unterminated'), /Unterminated/);
});

test('all adapters export install commands and auth metadata with non-empty steps', async () => {
  for (const name of [
    'codex',
    'gemini',
    'qwen',
    'agy',
    'opencode',
    'aider',
    'cursor',
    'claude',
    'copilot',
    'amp',
    'crush',
    'goose',
    'droid',
  ]) {
    const adapter = await loadAdapter(name);
    assert.ok(Array.isArray(adapter.install) && adapter.install.length > 0, `${name} missing install`);
    for (const cmd of adapter.install) {
      assert.equal(typeof cmd, 'string');
      assert.ok(cmd.trim().length > 0);
    }
    assert.ok(adapter.auth && typeof adapter.auth === 'object', `${name} missing auth`);
    assert.ok(Array.isArray(adapter.auth.steps) && adapter.auth.steps.length > 0, `${name} missing auth.steps`);
    for (const step of adapter.auth.steps) {
      assert.equal(typeof step, 'string');
      assert.ok(step.trim().length > 0);
    }
    assert.ok(Array.isArray(adapter.auth.envVars), `${name} missing auth.envVars array`);
    if (adapter.auth.statusArgs !== undefined) {
      assert.ok(Array.isArray(adapter.auth.statusArgs) && adapter.auth.statusArgs.length > 0);
    }
  }

  const codex = await loadAdapter('codex');
  assert.deepEqual(codex.auth.envVars, ['OPENAI_API_KEY']);
  assert.deepEqual(codex.auth.statusArgs, ['login', 'status']);

  const cursor = await loadAdapter('cursor');
  assert.deepEqual(cursor.auth.envVars, ['CURSOR_API_KEY']);
  assert.deepEqual(cursor.auth.statusArgs, ['status']);

  const agy = await loadAdapter('agy');
  assert.deepEqual(agy.auth.envVars, []);
  assert.equal(agy.auth.statusArgs, undefined);

  const qwen = await loadAdapter('qwen');
  assert.ok(qwen.auth.steps.some((s) => s.includes('--auth-type openai')));

  const claude = await loadAdapter('claude');
  assert.deepEqual(claude.auth.envVars, ['ANTHROPIC_API_KEY']);
  assert.deepEqual(claude.auth.statusArgs, ['auth', 'status']);

  const amp = await loadAdapter('amp');
  assert.deepEqual(amp.auth.envVars, ['AMP_API_KEY']);

  const droid = await loadAdapter('droid');
  assert.deepEqual(droid.auth.envVars, ['FACTORY_API_KEY']);

  const goose = await loadAdapter('goose');
  assert.ok(goose.install.some((c) => c.includes('AgenticAIFoundation.gooseCLI')));
});

test('aider preflight returns AUTH_REQUIRED when unconfigured and null for valid key sources', async (t) => {
  const aider = await loadAdapter('aider');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aider-preflight-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const cwd = path.join(tmp, 'repo');
  const fakeHome = path.join(tmp, 'home');
  fs.mkdirSync(cwd, { recursive: true });
  fs.mkdirSync(fakeHome, { recursive: true });

  // Unconfigured -> AUTH_REQUIRED
  const missing = aider.preflight({ cwd, env: {}, model: null, extraArgs: [], homeDir: fakeHome });
  assert.equal(missing?.outcome, 'AUTH_REQUIRED');
  assert.ok(missing?.reason);

  // OK via env var
  assert.equal(
    aider.preflight({ cwd, env: { OPENAI_API_KEY: 'sk-fake-test-000' }, model: null, extraArgs: [], homeDir: fakeHome }),
    null
  );

  // OK via extraArgs key flag
  assert.equal(
    aider.preflight({ cwd, env: {}, model: null, extraArgs: ['--api-key', 'openai=fake'], homeDir: fakeHome }),
    null
  );
  assert.equal(
    aider.preflight({ cwd, env: {}, model: null, extraArgs: ['--openai-api-key=fake'], homeDir: fakeHome }),
    null
  );

  // OK via local ollama model
  assert.equal(
    aider.preflight({ cwd, env: {}, model: 'ollama/llama3', extraArgs: [], homeDir: fakeHome }),
    null
  );

  // OK via <cwd>/.env
  fs.writeFileSync(path.join(cwd, '.env'), 'OPENROUTER_API_KEY=fake-key-value\n', 'utf8');
  assert.equal(aider.preflight({ cwd, env: {}, model: null, extraArgs: [], homeDir: fakeHome }), null);
  fs.rmSync(path.join(cwd, '.env'));

  // OK via <homeDir>/.aider/oauth-keys.env
  fs.mkdirSync(path.join(fakeHome, '.aider'), { recursive: true });
  fs.writeFileSync(path.join(fakeHome, '.aider', 'oauth-keys.env'), 'OPENROUTER_API_KEY=fake-oauth-key\n', 'utf8');
  assert.equal(aider.preflight({ cwd, env: {}, model: null, extraArgs: [], homeDir: fakeHome }), null);
  fs.rmSync(path.join(fakeHome, '.aider', 'oauth-keys.env'));

  // Commented api-key in .aider.conf.yml does not pass; uncommented passes
  fs.writeFileSync(path.join(cwd, '.aider.conf.yml'), '# api-key: openai=fake\n', 'utf8');
  assert.equal(
    aider.preflight({ cwd, env: {}, model: null, extraArgs: [], homeDir: fakeHome })?.outcome,
    'AUTH_REQUIRED'
  );
  fs.writeFileSync(path.join(cwd, '.aider.conf.yml'), 'openai-api-key: fake-key\n', 'utf8');
  assert.equal(aider.preflight({ cwd, env: {}, model: null, extraArgs: [], homeDir: fakeHome }), null);
});

test('amp preflight blocks runs without saved login or AMP_API_KEY', async () => {
  const amp = await loadAdapter('amp');
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'amp-home-'));
  assert.equal(amp.preflight({ env: {}, homeDir: fakeHome }).outcome, 'AUTH_REQUIRED');
  assert.equal(amp.preflight({ env: { AMP_API_KEY: 'fake-key' }, homeDir: fakeHome }), null);
  const dir = path.join(fakeHome, '.local', 'share', 'amp');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'secrets.json'), '{}', 'utf8');
  assert.equal(amp.preflight({ env: {}, homeDir: fakeHome }), null);
});

test('goose sets GOOSE_MODE per mode', async () => {
  const goose = await loadAdapter('goose');
  const base = { prompt: 'x', cwd: '.', outDir: '.' };
  assert.equal(goose.buildArgs({ ...base, mode: 'plan' }).env.GOOSE_MODE, 'chat');
  assert.equal(goose.buildArgs({ ...base, mode: 'edit' }).env.GOOSE_MODE, 'auto');
  assert.equal(goose.buildArgs({ ...base, mode: 'full' }).env.GOOSE_MODE, 'auto');
});
