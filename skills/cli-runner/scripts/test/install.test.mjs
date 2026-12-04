import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INSTALLER = path.resolve(__dirname, '../../../../install.mjs');

function runInstaller(args, cwd) {
  return spawnSync(process.execPath, [INSTALLER, ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 15_000,
    windowsHide: true,
  });
}

test('install.mjs --dry-run --project does not create files', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'install-dry-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const res = runInstaller(['--dry-run', '--project'], dir);
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /\[dry-run\] Target:/);
  assert.match(res.stdout, /cli-runner/);
  assert.match(res.stdout, /codex-cli/);
  assert.equal(fs.existsSync(path.join(dir, '.claude', 'skills')), false);
});

test('install.mjs --list prints all 14 skills', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'install-list-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const res = runInstaller(['--list'], dir);
  assert.equal(res.status, 0, res.stderr);
  for (const name of [
    'cli-runner',
    'codex-cli',
    'gemini-cli',
    'agy-cli',
    'qwen-cli',
    'opencode-cli',
    'aider-cli',
    'cursor-cli',
    'claude-cli',
    'copilot-cli',
    'amp-cli',
    'crush-cli',
    'goose-cli',
    'droid-cli',
  ]) {
    assert.ok(res.stdout.includes(name), `expected ${name} in --list output`);
  }
});

test('install.mjs --project --only codex,gemini includes cli-runner and prints replacement notice', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'install-only-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const first = runInstaller(['--project', '--only', 'codex,gemini'], dir);
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /Skills \(3\): cli-runner, codex-cli, gemini-cli/);

  const target = path.join(dir, '.claude', 'skills');
  assert.ok(fs.existsSync(path.join(target, 'cli-runner', 'scripts', 'agent-run.mjs')));
  assert.ok(fs.existsSync(path.join(target, 'codex-cli', 'SKILL.md')));
  assert.ok(fs.existsSync(path.join(target, 'gemini-cli', 'SKILL.md')));
  assert.equal(fs.existsSync(path.join(target, 'aider-cli')), false);

  const second = runInstaller(['--project', '--only', 'codex'], dir);
  assert.equal(second.status, 0, second.stderr);
  assert.match(second.stdout, /Replacing:.*cli-runner/);
  assert.match(second.stdout, /Replacing:.*codex-cli/);
});
