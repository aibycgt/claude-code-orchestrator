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
  for (const name of ['codex', 'gemini', 'qwen', 'agy', 'opencode', 'aider', 'cursor']) {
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
