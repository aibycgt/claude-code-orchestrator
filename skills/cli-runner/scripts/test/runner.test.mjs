import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { scanDiffForLeaks, scanLinesForLeaks } from '../agent-run.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RUNNER = path.resolve(__dirname, '../agent-run.mjs');
const FAKE_CLI = path.resolve(__dirname, 'fake-cli.mjs');

function runRunner(args, { cwd, env } = {}) {
  return spawnSync(process.execPath, [RUNNER, ...args], {
    cwd: cwd || process.cwd(),
    env: { ...process.env, ...env },
    encoding: 'utf8',
    timeout: 15_000,
    windowsHide: true,
  });
}

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function initGitRepo(dir) {
  const git = (args) =>
    spawnSync('git', args, { cwd: dir, encoding: 'utf8', windowsHide: true });
  assert.equal(git(['init']).status, 0);
  assert.equal(git(['config', 'user.email', 'test@example.com']).status, 0);
  assert.equal(git(['config', 'user.name', 'Test User']).status, 0);
  fs.writeFileSync(path.join(dir, 'README.md'), 'init\n', 'utf8');
  assert.equal(git(['add', 'README.md']).status, 0);
  assert.equal(git(['commit', '-m', 'init']).status, 0);
}

test('DONE outcome + stdin delivery + artifacts + .git/info/exclude', (t) => {
  const dir = makeTempDir('agent-run-done-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  initGitRepo(dir);

  const outDir = path.join(dir, '.agent-runs', 'test-done');
  const prompt = 'Hello via stdin line 1\nLine 2';
  const res = runRunner(
    ['--cli', 'codex', '--bin', FAKE_CLI, '--cwd', dir, '--out-dir', outDir, '--prompt', prompt],
    {
      env: {
        FAKE_CLI_WRITE_FILE: 'hello.txt',
        FAKE_CLI_WRITE_CONTENT: 'world\n',
      },
    }
  );

  assert.equal(res.status, 0, res.stderr + res.stdout);
  assert.match(res.stdout, /AGENT_RUN cli=codex outcome=DONE exit=0/);
  assert.match(res.stdout, /changed=1 files \(\+1\/-0, 1 new\) \[hello\.txt\]/);
  assert.match(res.stdout, /leaks=0/);
  assert.ok(res.stdout.includes(`STDIN:${prompt}`), 'expected prompt to be delivered over stdin');

  assert.equal(fs.readFileSync(path.join(outDir, 'prompt.md'), 'utf8'), prompt);
  assert.ok(fs.existsSync(path.join(outDir, 'response.md')));
  assert.ok(fs.existsSync(path.join(outDir, 'stderr.log')));
  const status = JSON.parse(fs.readFileSync(path.join(outDir, 'status.json'), 'utf8'));
  assert.equal(status.cli, 'codex');
  assert.equal(status.outcome, 'DONE');
  assert.equal(status.exitCode, 0);
  assert.ok(Array.isArray(status.cmd));
  assert.ok(!JSON.stringify(status.cmd).includes(prompt));

  const exclude = fs.readFileSync(path.join(dir, '.git', 'info', 'exclude'), 'utf8');
  assert.match(exclude, /\.agent-runs\//);
});

test('FAILED outcome on non-zero exit', (t) => {
  const dir = makeTempDir('agent-run-fail-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const outDir = path.join(dir, 'out');
  const res = runRunner(
    ['--cli', 'codex', '--bin', FAKE_CLI, '--cwd', dir, '--out-dir', outDir, '--prompt', 'fail please'],
    { env: { FAKE_CLI_MODE: 'fail', FAKE_CLI_EXIT: '7' } }
  );

  assert.equal(res.status, 1);
  assert.match(res.stdout, /AGENT_RUN cli=codex outcome=FAILED exit=7/);
  const status = JSON.parse(fs.readFileSync(path.join(outDir, 'status.json'), 'utf8'));
  assert.equal(status.outcome, 'FAILED');
  assert.equal(status.exitCode, 7);
});

test('STALLED outcome kills silent hung process', (t) => {
  const dir = makeTempDir('agent-run-stall-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const outDir = path.join(dir, 'out');
  const res = runRunner(
    [
      '--cli',
      'codex',
      '--bin',
      FAKE_CLI,
      '--cwd',
      dir,
      '--out-dir',
      outDir,
      '--stall-sec',
      '1',
      '--max-sec',
      '10',
      '--prompt',
      'hang please',
    ],
    { env: { FAKE_CLI_MODE: 'hang' } }
  );

  assert.equal(res.status, 1);
  assert.match(res.stdout, /AGENT_RUN cli=codex outcome=STALLED/);
  const status = JSON.parse(fs.readFileSync(path.join(outDir, 'status.json'), 'utf8'));
  assert.equal(status.outcome, 'STALLED');
});

test('TIMEOUT outcome kills chatty process exceeding max-sec', (t) => {
  const dir = makeTempDir('agent-run-timeout-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const outDir = path.join(dir, 'out');
  const res = runRunner(
    [
      '--cli',
      'codex',
      '--bin',
      FAKE_CLI,
      '--cwd',
      dir,
      '--out-dir',
      outDir,
      '--stall-sec',
      '5',
      '--max-sec',
      '1',
      '--prompt',
      'sleep please',
    ],
    { env: { FAKE_CLI_MODE: 'sleep', FAKE_CLI_MS: '10000' } }
  );

  assert.equal(res.status, 1);
  assert.match(res.stdout, /AGENT_RUN cli=codex outcome=TIMEOUT/);
  const status = JSON.parse(fs.readFileSync(path.join(outDir, 'status.json'), 'utf8'));
  assert.equal(status.outcome, 'TIMEOUT');
});

test('NOT_INSTALLED outcome when binary is missing', (t) => {
  const dir = makeTempDir('agent-run-missing-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const res = runRunner([
    '--cli',
    'codex',
    '--bin',
    path.join(dir, 'definitely-does-not-exist-bin'),
    '--cwd',
    dir,
    '--prompt',
    'hi',
  ]);

  assert.equal(res.status, 1);
  assert.match(res.stdout, /AGENT_RUN cli=codex outcome=NOT_INSTALLED exit=1/);
});

test('--dry-run prints resolved command and delivery without creating artifacts', (t) => {
  const dir = makeTempDir('agent-run-dry-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const outDir = path.join(dir, 'should-not-exist');
  const res = runRunner([
    '--cli',
    'gemini',
    '--bin',
    FAKE_CLI,
    '--cwd',
    dir,
    '--out-dir',
    outDir,
    '--mode',
    'plan',
    '--model',
    'gemini-demo',
    '--prompt',
    'Review this repo',
    '--dry-run',
  ]);

  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /DRY_RUN cli=gemini mode=plan model=gemini-demo/);
  assert.match(res.stdout, /delivery=stdin \(16 chars\)/);
  assert.match(res.stdout, /--approval-mode plan/);
  assert.equal(fs.existsSync(outDir), false);
});

test('--check verifies binary and --version', () => {
  const ok = runRunner(['--cli', 'codex', '--bin', FAKE_CLI, '--check']);
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /CHECK cli=codex status=OK .*version=fake-cli 1\.0\.0/);

  const miss = runRunner(['--cli', 'codex', '--bin', '/no/such/binary-xyz', '--check']);
  assert.equal(miss.status, 1);
  assert.match(miss.stdout, /CHECK cli=codex status=NOT_INSTALLED/);
});

test('argv prompt > 28000 chars fails fast for argv adapters', () => {
  const bigPrompt = 'x'.repeat(28001);
  const res = runRunner(['--cli', 'agy', '--bin', FAKE_CLI, '--prompt', bigPrompt, '--dry-run']);
  assert.equal(res.status, 2);
  assert.match(res.stderr, /28000/);
});

test('leak scanner detects fake AKIA and private key without echoing values', (t) => {
  const fakeAws = 'AKIA' + 'IOSFODNN7EXAMPLE';
  const fakeKeyHeader = '-----BEGIN ' + 'PRIVATE KEY-----';
  const fakeContent = `const aws = "${fakeAws}";\nconst pem = "${fakeKeyHeader}";\n`;

  // Unit-level scan
  const lineFindings = scanLinesForLeaks(fakeContent.split('\n'), 'secret.js');
  assert.equal(lineFindings.length, 2);
  assert.deepEqual(
    lineFindings.map((f) => `${f.file}:${f.line}(${f.type})`),
    ['secret.js:1(aws_key)', 'secret.js:2(private_key)']
  );

  const diffFindings = scanDiffForLeaks(
    `+++ b/app.js\n@@ -1,0 +10,2 @@\n+const k = "${fakeAws}";\n+${fakeKeyHeader}\n`
  );
  assert.deepEqual(
    diffFindings.map((f) => `${f.file}:${f.line}(${f.type})`),
    ['app.js:10(aws_key)', 'app.js:11(private_key)']
  );

  // End-to-end integration in git repo
  const dir = makeTempDir('agent-run-leaks-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  initGitRepo(dir);

  const outDir = path.join(dir, '.agent-runs', 'leak-test');
  const res = runRunner(
    ['--cli', 'codex', '--bin', FAKE_CLI, '--cwd', dir, '--out-dir', outDir, '--prompt', 'add file'],
    {
      env: {
        FAKE_CLI_WRITE_FILE: 'leaked.js',
        FAKE_CLI_WRITE_CONTENT: fakeContent,
      },
    }
  );

  assert.equal(res.status, 0, res.stderr + res.stdout);
  assert.match(res.stdout, /leaks=2 leaked\.js:1\(aws_key\) leaked\.js:2\(private_key\)/);
  assert.ok(!res.stdout.includes(fakeAws), 'runner stdout must never echo secret value');
  assert.ok(!res.stdout.includes(fakeKeyHeader), 'runner stdout must never echo private key header');
});

test('--verify runs in edit mode, reports PASS/FAIL, and skips in plan mode', (t) => {
  const dir = makeTempDir('agent-run-verify-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const passRes = runRunner([
    '--cli',
    'codex',
    '--bin',
    FAKE_CLI,
    '--cwd',
    dir,
    '--out-dir',
    path.join(dir, 'out-pass'),
    '--prompt',
    'hi',
    '--verify',
    `"${process.execPath}" -e "process.exit(0)"`,
  ]);
  assert.equal(passRes.status, 0);
  assert.match(passRes.stdout, /verify=PASS/);

  const failRes = runRunner([
    '--cli',
    'codex',
    '--bin',
    FAKE_CLI,
    '--cwd',
    dir,
    '--out-dir',
    path.join(dir, 'out-fail'),
    '--prompt',
    'hi',
    '--verify',
    `"${process.execPath}" -e "console.error('boom-verify'); process.exit(1)"`,
  ]);
  assert.equal(failRes.status, 1);
  assert.match(failRes.stdout, /verify=FAIL/);
  assert.match(failRes.stdout, /boom-verify/);

  const planRes = runRunner([
    '--cli',
    'codex',
    '--bin',
    FAKE_CLI,
    '--cwd',
    dir,
    '--out-dir',
    path.join(dir, 'out-plan'),
    '--mode',
    'plan',
    '--prompt',
    'hi',
    '--verify',
    `"${process.execPath}" -e "process.exit(1)"`,
  ]);
  assert.equal(planRes.status, 0);
  assert.ok(!planRes.stdout.includes('verify='));
});

test('Windows .cmd shim quoting prevents metacharacter injection', { skip: process.platform !== 'win32' }, (t) => {
  const dir = makeTempDir('agent-run-cmd-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  // Copy fake-cli into temp dir so the .cmd file path stays ASCII-safe regardless of OEM code page.
  const localFake = path.join(dir, 'fake-cli.mjs');
  fs.copyFileSync(FAKE_CLI, localFake);
  const shim = path.join(dir, 'fake shim.cmd');
  fs.writeFileSync(shim, `@echo off\r\n"${process.execPath}" "${localFake}" %*\r\n`, 'utf8');

  const payload = 'hello & echo INJECTED & %PATH% "quoted" ^caret';
  const outDir = path.join(dir, 'out');
  const res = runRunner([
    '--cli',
    'agy',
    '--bin',
    shim,
    '--cwd',
    dir,
    '--out-dir',
    outDir,
    '--prompt',
    payload,
  ]);

  assert.equal(res.status, 0, res.stderr + res.stdout);
  assert.match(res.stdout, /AGENT_RUN cli=agy outcome=DONE exit=0/);
  const resp = fs.readFileSync(path.join(outDir, 'response.md'), 'utf8');
  const argsLine = resp.split(/\r?\n/).find((l) => l.startsWith('ARGS:'));
  assert.ok(argsLine, `missing ARGS line in: ${resp}`);
  const received = JSON.parse(argsLine.slice(5));
  assert.ok(received.includes(payload), `expected literal payload in ${JSON.stringify(received)}`);
});
