import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';

import { loadAdapter, parseArgs, splitExtraArgs } from '../agent-run.mjs';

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
  assert.deepEqual(plan.args.slice(0, 3), ['-p', '--output-format', 'text']);
  assert.equal(plan.args[plan.args.indexOf('-m') + 1], 'cursor-demo');
  assert.equal(plan.args[plan.args.indexOf('--mode') + 1], 'plan');
  assert.ok(!plan.args.includes('--force'));
  assert.equal(plan.args.at(-1), BASE_OPTS.prompt);

  const edit = cursor.buildArgs({ ...BASE_OPTS, mode: 'edit' });
  assert.ok(edit.args.includes('--force'));

  const full = cursor.buildArgs({ ...BASE_OPTS, mode: 'full', continue: true });
  assert.ok(full.args.includes('--force'));
  assert.ok(full.args.includes('--resume'));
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
