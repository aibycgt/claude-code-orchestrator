import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { detectAuthError, main, scanDiffForLeaks, scanLinesForLeaks } from '../agent-run.mjs';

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

test('detectAuthError matches auth failures and ignores unrelated text', () => {
  for (const sample of [
    '401',
    'HTTP 401 Unauthorized',
    'unauthorised access',
    'User is not logged in',
    'You are not signed in.',
    'login required',
    'Please sign in before continuing',
    'Please authenticate via browser',
    'Invalid API_KEY provided',
    'Missing api-key',
    'API key is not set',
    'Authentication failed',
    'IneligibleTierError: free tier ineligible',
    'No credentials found',
    'OAuth token has expired',
    'No auth type is selected. Please configure an auth type',
    'Please configure an auth type before running',
    'CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_GATEWAY_ID missing. Set with: export ...',
    'OPENAI_API_KEY is required',
    'GITHUB_TOKEN not set',
  ]) {
    assert.equal(detectAuthError(sample), true, `expected match for: ${sample}`);
  }

  for (const benign of [
    '',
    null,
    undefined,
    '4010 files',
    '4010 files scanned',
    'TOKEN_COUNT 5',
    'Tests passed',
    'Logged in using ChatGPT',
  ]) {
    assert.equal(detectAuthError(benign), false, `expected no match for: ${String(benign)}`);
  }
});

test('auth error during run prints warn=auth_required, auth_step, hint, and sets status.json authRequired', (t) => {
  const dir = makeTempDir('agent-run-auth-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const outDir = path.join(dir, 'out');
  const res = runRunner(
    ['--cli', 'codex', '--bin', FAKE_CLI, '--cwd', dir, '--out-dir', outDir, '--prompt', 'hi'],
    { env: { FAKE_CLI_MODE: 'auth-error' } }
  );

  assert.equal(res.status, 1);
  assert.match(res.stdout, /AGENT_RUN cli=codex outcome=FAILED exit=1/);
  assert.match(res.stdout, /warn=auth_required/);
  assert.match(res.stdout, /auth_step=.*codex login/);
  assert.match(res.stdout, /hint=Login is interactive:/);
  const status = JSON.parse(fs.readFileSync(path.join(outDir, 'status.json'), 'utf8'));
  assert.equal(status.authRequired, true);
});

test('NOT_INSTALLED prints install= and hint= for both --check and normal run', (t) => {
  const dir = makeTempDir('agent-run-notinstalled-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const missingBin = path.join(dir, 'no-such-bin');

  const checkRes = runRunner(['--cli', 'codex', '--bin', missingBin, '--check']);
  assert.equal(checkRes.status, 1);
  assert.match(checkRes.stdout, /CHECK cli=codex status=NOT_INSTALLED/);
  assert.match(checkRes.stdout, /install=npm i -g @openai\/codex/);
  assert.match(checkRes.stdout, /hint=Install it yourself in your terminal/);

  const runRes = runRunner(['--cli', 'codex', '--bin', missingBin, '--cwd', dir, '--prompt', 'hi']);
  assert.equal(runRes.status, 1);
  assert.match(runRes.stdout, /AGENT_RUN cli=codex outcome=NOT_INSTALLED exit=1/);
  assert.match(runRes.stdout, /install=npm i -g @openai\/codex/);
  assert.match(runRes.stdout, /hint=Install it yourself in your terminal/);
});

test('--check reports auth=OK, MISSING, and UNKNOWN with exit 0 when installed', () => {
  const clearEnv = {
    OPENAI_API_KEY: '',
    GEMINI_API_KEY: '',
    GOOGLE_API_KEY: '',
    CURSOR_API_KEY: '',
  };

  // envVar set -> auth=OK
  const envOk = runRunner(['--cli', 'codex', '--bin', FAKE_CLI, '--check'], {
    env: { ...clearEnv, OPENAI_API_KEY: 'dummy-test-placeholder', FAKE_CLI_STATUS_EXIT: '1' },
  });
  assert.equal(envOk.status, 0);
  assert.match(envOk.stdout, /auth=OK \(OPENAI_API_KEY set\)/);
  assert.ok(!envOk.stdout.includes('auth_step='));

  // statusArgs exit 0 -> auth=OK
  const statusOk = runRunner(['--cli', 'codex', '--bin', FAKE_CLI, '--check'], {
    env: { ...clearEnv, FAKE_CLI_STATUS_EXIT: '0', FAKE_CLI_STATUS_OUT: 'Logged in using ChatGPT' },
  });
  assert.equal(statusOk.status, 0);
  assert.match(statusOk.stdout, /auth=OK \(login status exited 0\)/);

  // statusArgs exit 0 but prints "Not logged in" -> auth=MISSING
  const statusLoggedOut = runRunner(['--cli', 'cursor', '--bin', FAKE_CLI, '--check'], {
    env: { ...clearEnv, FAKE_CLI_STATUS_EXIT: '0', FAKE_CLI_STATUS_OUT: 'Not logged in' },
  });
  assert.equal(statusLoggedOut.status, 0);
  assert.match(statusLoggedOut.stdout, /auth=MISSING \(status output: not logged in\)/);
  assert.match(statusLoggedOut.stdout, /auth_step=.*cursor-agent login/);

  // statusArgs exit 1 -> auth=MISSING + auth_step lines, still exit 0
  const statusMissing = runRunner(['--cli', 'codex', '--bin', FAKE_CLI, '--check'], {
    env: { ...clearEnv, FAKE_CLI_STATUS_EXIT: '1' },
  });
  assert.equal(statusMissing.status, 0);
  assert.match(statusMissing.stdout, /auth=MISSING \(/);
  assert.match(statusMissing.stdout, /auth_step=.*codex login/);

  // no envVar and no statusArgs -> auth=UNKNOWN + auth_step lines, still exit 0
  const unknown = runRunner(['--cli', 'gemini', '--bin', FAKE_CLI, '--check'], {
    env: clearEnv,
  });
  assert.equal(unknown.status, 0);
  assert.match(unknown.stdout, /auth=UNKNOWN \(/);
  assert.match(unknown.stdout, /auth_step=/);
});

test('preflight AUTH_REQUIRED blocks spawn, skips --dry-run, and reports auth=MISSING in --check', (t) => {
  const tmp = makeTempDir('agent-run-preflight-');
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const cwd = path.join(tmp, 'repo');
  const fakeHome = path.join(tmp, 'home');
  const outDir = path.join(tmp, 'out');
  const marker = path.join(tmp, 'spawned.marker');
  fs.mkdirSync(cwd, { recursive: true });
  fs.mkdirSync(fakeHome, { recursive: true });

  const cleanEnv = {
    HOME: fakeHome,
    USERPROFILE: fakeHome,
    OPENAI_API_KEY: '',
    ANTHROPIC_API_KEY: '',
    GEMINI_API_KEY: '',
    OPENROUTER_API_KEY: '',
    DEEPSEEK_API_KEY: '',
    FAKE_CLI_MARKER_FILE: marker,
  };

  // --dry-run skips preflight
  const dry = runRunner(
    ['--cli', 'aider', '--bin', FAKE_CLI, '--cwd', cwd, '--prompt', 'hi', '--dry-run'],
    { env: cleanEnv }
  );
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /DRY_RUN cli=aider/);
  assert.equal(fs.existsSync(marker), false);

  // --check reports auth=MISSING (reason) when preflight returns AUTH_REQUIRED
  const chk = runRunner(['--cli', 'aider', '--bin', FAKE_CLI, '--cwd', cwd, '--check'], { env: cleanEnv });
  assert.equal(chk.status, 0, chk.stderr);
  assert.match(chk.stdout, /auth=MISSING \(no aider API key configured/);
  assert.match(chk.stdout, /auth_step=/);

  // Real run -> AUTH_REQUIRED, exit 1, marker file NOT created, status.json written
  const res = runRunner(
    ['--cli', 'aider', '--bin', FAKE_CLI, '--cwd', cwd, '--out-dir', outDir, '--prompt', 'hi'],
    { env: cleanEnv }
  );
  assert.equal(res.status, 1);
  assert.equal(fs.existsSync(marker), false, 'preflight AUTH_REQUIRED must not spawn CLI');
  assert.match(res.stdout, /AGENT_RUN cli=aider outcome=AUTH_REQUIRED exit=1/);
  assert.match(res.stdout, /reason=no aider API key configured/);
  assert.match(res.stdout, /warn=auth_required/);
  assert.match(res.stdout, /auth_step=/);
  assert.match(res.stdout, /hint=Login is interactive:/);
  const status = JSON.parse(fs.readFileSync(path.join(outDir, 'status.json'), 'utf8'));
  assert.equal(status.outcome, 'AUTH_REQUIRED');
  assert.equal(status.authRequired, true);
});

test('errorPatterns turn exit-0 DONE into FAILED with warn=agent_error', (t) => {
  const tmp = makeTempDir('agent-run-errpat-');
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const outDir = path.join(tmp, 'out');
  const res = runRunner(
    ['--cli', 'aider', '--bin', FAKE_CLI, '--cwd', tmp, '--out-dir', outDir, '--prompt', 'hi'],
    {
      env: {
        HOME: tmp,
        USERPROFILE: tmp,
        OPENROUTER_API_KEY: 'dummy-test-placeholder',
        FAKE_CLI_STDOUT: 'litellm.NotFoundError: model does not exist',
      },
    }
  );

  assert.equal(res.status, 1);
  assert.match(res.stdout, /AGENT_RUN cli=aider outcome=FAILED exit=0/);
  assert.match(res.stdout, /warn=agent_error \(exit 0 but error in output\)/);
  assert.match(res.stdout, /litellm\.NotFoundError/);
  const status = JSON.parse(fs.readFileSync(path.join(outDir, 'status.json'), 'utf8'));
  assert.equal(status.outcome, 'FAILED');
  assert.equal(status.exitCode, 0);

  // Also matches stderr tail (OpenrouterException)
  const outDir2 = path.join(tmp, 'out2');
  const res2 = runRunner(
    ['--cli', 'aider', '--bin', FAKE_CLI, '--cwd', tmp, '--out-dir', outDir2, '--prompt', 'hi'],
    {
      env: {
        HOME: tmp,
        USERPROFILE: tmp,
        OPENROUTER_API_KEY: 'dummy-test-placeholder',
        FAKE_CLI_STDERR: 'OpenrouterException: rate limit',
      },
    }
  );
  assert.equal(res2.status, 1);
  assert.match(res2.stdout, /AGENT_RUN cli=aider outcome=FAILED exit=0/);
  assert.match(res2.stdout, /warn=agent_error \(exit 0 but error in output\)/);
  assert.match(res2.stdout, /OpenrouterException/);
});

test(
  'cursor Windows launcher bypass via main() passes multi-line prompt intact and checks status output',
  { skip: process.platform !== 'win32' },
  async (t) => {
    const tmp = makeTempDir('agent-run-cursor-win-');
    t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

    const shim = path.join(tmp, 'cursor-agent.cmd');
    fs.writeFileSync(shim, '@echo off\r\nexit /b 99\r\n', 'utf8');

    const verDir = path.join(tmp, 'versions', '2026.12.4-10-00-00-abc123');
    fs.mkdirSync(verDir, { recursive: true });
    fs.copyFileSync(process.execPath, path.join(verDir, 'node.exe'));
    fs.writeFileSync(
      path.join(verDir, 'index.js'),
      `const args = process.argv.slice(2);
if (args.includes('--version')) { console.log('2026.12.4-abc123'); process.exit(0); }
if (args[0] === 'status') { console.log('Not logged in'); process.exit(0); }
console.log('ARGS:' + JSON.stringify(args));
console.log('INVOKED_AS:' + (process.env.CURSOR_INVOKED_AS || ''));
`,
      'utf8'
    );

    const workDir = path.join(tmp, 'work');
    const outDir = path.join(tmp, 'out');
    fs.mkdirSync(workDir, { recursive: true });

    const multiLinePrompt = 'Line 1 & %PATH%\nLine 2 "quoted"\nLine 3';
    const logs = [];
    const origLog = console.log;
    const prevKey = process.env.CURSOR_API_KEY;
    delete process.env.CURSOR_API_KEY;
    console.log = (...items) => logs.push(items.join(' '));
    try {
      const checkCode = await main(['--cli', 'cursor', '--bin', shim, '--cwd', workDir, '--check']);
      assert.equal(checkCode, 0);

      const runCode = await main([
        '--cli',
        'cursor',
        '--bin',
        shim,
        '--cwd',
        workDir,
        '--out-dir',
        outDir,
        '--prompt',
        multiLinePrompt,
      ]);
      assert.equal(runCode, 0);
    } finally {
      console.log = origLog;
      if (prevKey !== undefined) process.env.CURSOR_API_KEY = prevKey;
    }

    const combinedLogs = logs.join('\n');
    assert.match(combinedLogs, /CHECK cli=cursor status=OK/);
    assert.match(combinedLogs, /auth=MISSING \(status output: not logged in\)/);
    assert.match(combinedLogs, /AGENT_RUN cli=cursor outcome=DONE exit=0/);

    const resp = fs.readFileSync(path.join(outDir, 'response.md'), 'utf8');
    const argsLine = resp.split(/\r?\n/).find((l) => l.startsWith('ARGS:'));
    assert.ok(argsLine, `missing ARGS line in: ${resp}`);
    const received = JSON.parse(argsLine.slice(5));
    assert.ok(received.includes('--trust'));
    assert.ok(received.includes(multiLinePrompt), `expected intact multi-line prompt in ${JSON.stringify(received)}`);
    assert.match(resp, /INVOKED_AS:cursor-agent\.cmd/);
  }
);

test('claude adapter strips CLAUDECODE and CLAUDE_CODE_ENTRYPOINT from child env', (t) => {
  const dir = makeTempDir('agent-run-claude-env-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const outDir = path.join(dir, 'out');
  const res = runRunner(
    ['--cli', 'claude', '--bin', FAKE_CLI, '--cwd', dir, '--out-dir', outDir, '--prompt', 'hello nested'],
    {
      env: {
        CLAUDECODE: '1',
        CLAUDE_CODE_ENTRYPOINT: 'cli',
        FAKE_CLI_DUMP_ENV: 'CLAUDECODE,CLAUDE_CODE_ENTRYPOINT',
      },
    }
  );

  assert.equal(res.status, 0, res.stderr + res.stdout);
  const resp = fs.readFileSync(path.join(outDir, 'response.md'), 'utf8');
  const envLine = resp.split(/\r?\n/).find((l) => l.startsWith('ENV:'));
  assert.ok(envLine, `missing ENV line in: ${resp}`);
  assert.deepEqual(JSON.parse(envLine.slice(4)), { CLAUDECODE: null, CLAUDE_CODE_ENTRYPOINT: null });
});
