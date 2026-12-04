#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ADAPTERS_DIR = path.join(__dirname, 'adapters');

const VALID_MODES = new Set(['plan', 'edit', 'full']);
const MAX_ARGV_PROMPT_CHARS = 28000;
const VERIFY_TIMEOUT_MS = 300_000;
const AUTH_STATUS_TIMEOUT_MS = 15_000;
const RESPONSE_TAIL_CHARS = 4000;
const MAX_SCAN_FILE_BYTES = 2 * 1024 * 1024;
const AUTH_LOGIN_HINT =
  'hint=Login is interactive: the user must do it in their own terminal. Never ask the user to paste API keys into the chat.';

// Bounded regexes (no nested quantifiers) to avoid ReDoS.
const AUTH_ERROR_PATTERNS = [
  /unauthori[sz]ed/i,
  /\b401\b/,
  /not (?:logged|signed) in/i,
  /log ?in required/i,
  /please (?:log ?in|sign in|authenticate|login)/i,
  /invalid api[ _-]?key/i,
  /missing api[ _-]?key/i,
  /api[ _-]?key (?:is )?(?:not set|required|missing)/i,
  /authentication (?:failed|required)/i,
  /IneligibleTierError/i,
  /no credentials/i,
  /token (?:has )?expired/i,
  /no providers? (?:is )?configured/i,
  /no auth type/i,
  /configure an auth type/i,
  /\b[A-Z][A-Z0-9_]{0,40}(?:API_KEY|ACCOUNT_ID|GATEWAY_ID|TOKEN)\b[^\n]{0,80}\b(?:missing|not set|required)\b/,
];

export function detectAuthError(text) {
  if (!text) return false;
  return AUTH_ERROR_PATTERNS.some((re) => re.test(text));
}

// Bounded regexes (no nested quantifiers) to avoid ReDoS.
const LEAK_RULES = [
  { type: 'private_key', re: /-----BEGIN (?:[A-Z0-9 ]{0,32} )?PRIVATE KEY-----/ },
  { type: 'aws_key', re: /\b(?:AKIA|ASIA|ABIA|ACCA)[0-9A-Z]{16}\b/ },
  { type: 'github_token', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,255}\b|\bgithub_pat_[A-Za-z0-9_]{20,255}\b/ },
  { type: 'anthropic_key', re: /\bsk-ant-[A-Za-z0-9_-]{20,200}\b/ },
  { type: 'openai_key', re: /\bsk-(?!ant-)(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{20,200}\b/ },
  { type: 'google_key', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  {
    type: 'generic_secret',
    re: /\b(?:api[_-]?key|api[_-]?secret|access[_-]?token|secret[_-]?key|auth[_-]?token|private[_-]?key)\b[ \t]{0,4}[:=][ \t]{0,4}['"]?[A-Za-z0-9_./+=-]{12,200}['"]?/i,
  },
];

export function splitExtraArgs(raw) {
  if (!raw || !raw.trim()) return [];
  const out = [];
  let cur = '';
  let quote = null;
  let inToken = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quote) {
      if (ch === '\\' && quote === '"' && i + 1 < raw.length && (raw[i + 1] === '"' || raw[i + 1] === '\\')) {
        cur += raw[++i];
      } else if (ch === quote) {
        quote = null;
      } else {
        cur += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      inToken = true;
    } else if (/\s/.test(ch)) {
      if (inToken) {
        out.push(cur);
        cur = '';
        inToken = false;
      }
    } else {
      cur += ch;
      inToken = true;
    }
  }
  if (quote) throw new Error(`Unterminated ${quote} quote in --extra`);
  if (inToken) out.push(cur);
  return out;
}

export function parseArgs(argv) {
  const opts = {
    cli: null,
    prompt: null,
    promptFile: null,
    model: null,
    mode: 'edit',
    continue: false,
    addDirs: [],
    files: [],
    cwd: process.cwd(),
    maxSec: 3600,
    stallSec: 900,
    outDir: null,
    verify: null,
    extra: null,
    dryRun: false,
    check: false,
    bin: null,
    help: false,
  };

  const nextVal = (flag, i) => {
    if (i + 1 >= argv.length) throw new Error(`Missing value for ${flag}`);
    return argv[i + 1];
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case '-h':
      case '--help':
        opts.help = true;
        break;
      case '--cli':
        opts.cli = nextVal(arg, i++);
        break;
      case '--prompt':
        opts.prompt = nextVal(arg, i++);
        break;
      case '--prompt-file':
        opts.promptFile = nextVal(arg, i++);
        break;
      case '--model':
        opts.model = nextVal(arg, i++);
        break;
      case '--mode':
        opts.mode = nextVal(arg, i++);
        break;
      case '--continue':
        opts.continue = true;
        break;
      case '--add-dir':
        opts.addDirs.push(nextVal(arg, i++));
        break;
      case '--files': {
        const parts = nextVal(arg, i++)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        opts.files.push(...parts);
        break;
      }
      case '--cwd':
        opts.cwd = nextVal(arg, i++);
        break;
      case '--max-sec':
        opts.maxSec = Number(nextVal(arg, i++));
        break;
      case '--stall-sec':
        opts.stallSec = Number(nextVal(arg, i++));
        break;
      case '--out-dir':
        opts.outDir = nextVal(arg, i++);
        break;
      case '--verify':
        opts.verify = nextVal(arg, i++);
        break;
      case '--extra':
        opts.extra = nextVal(arg, i++);
        break;
      case '--dry-run':
        opts.dryRun = true;
        break;
      case '--check':
        opts.check = true;
        break;
      case '--bin':
        opts.bin = nextVal(arg, i++);
        break;
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (opts.help) return opts;
  if (!opts.cli) throw new Error('--cli is required');
  if (!/^[a-z0-9-]+$/.test(opts.cli)) throw new Error(`Invalid --cli name: ${opts.cli}`);
  if (!VALID_MODES.has(opts.mode)) {
    throw new Error(`Invalid --mode "${opts.mode}" (expected plan|edit|full)`);
  }
  if (!Number.isFinite(opts.maxSec) || opts.maxSec <= 0) {
    throw new Error(`Invalid --max-sec: ${opts.maxSec}`);
  }
  if (!Number.isFinite(opts.stallSec) || opts.stallSec <= 0) {
    throw new Error(`Invalid --stall-sec: ${opts.stallSec}`);
  }
  if (opts.prompt !== null && opts.promptFile !== null) {
    throw new Error('Specify either --prompt or --prompt-file, not both');
  }
  if (!opts.check && opts.prompt === null && opts.promptFile === null) {
    throw new Error('--prompt or --prompt-file is required (unless --check is set)');
  }
  opts.cwd = path.resolve(opts.cwd);
  return opts;
}

export async function loadAdapter(name) {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`Invalid adapter name: ${name}`);
  const adapterPath = path.join(ADAPTERS_DIR, `${name}.mjs`);
  if (!fs.existsSync(adapterPath)) {
    const available = fs
      .readdirSync(ADAPTERS_DIR)
      .filter((f) => f.endsWith('.mjs'))
      .map((f) => f.slice(0, -4))
      .sort();
    throw new Error(`Unknown CLI "${name}". Available: ${available.join(', ')}`);
  }
  const mod = await import(pathToFileURL(adapterPath).href);
  return mod.default;
}

function isExecutableFile(filePath, isWin) {
  try {
    const st = fs.statSync(filePath);
    if (!st.isFile()) return false;
    if (!isWin) fs.accessSync(filePath, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export function getBinKind(filePath, isWin = process.platform === 'win32') {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.mjs' || ext === '.js') return 'node-script';
  if (isWin && (ext === '.cmd' || ext === '.bat')) return 'cmd';
  return 'direct';
}

export function resolveBin(bins, binOverride, env = process.env, isWin = process.platform === 'win32') {
  const candidates = binOverride ? [binOverride] : bins;
  const pathVar = env.PATH || env.Path || '';
  const pathDirs = pathVar.split(path.delimiter).filter(Boolean);
  const pathExts = isWin
    ? (env.PATHEXT || '.COM;.EXE;.BAT;.CMD')
        .split(';')
        .map((e) => e.trim())
        .filter(Boolean)
    : [''];

  for (const raw of candidates) {
    const hasSep = raw.includes('/') || raw.includes('\\');
    if (hasSep) {
      const resolved = path.resolve(raw);
      if (isExecutableFile(resolved, isWin)) {
        return { path: resolved, kind: getBinKind(resolved, isWin) };
      }
      if (isWin && !path.extname(resolved)) {
        for (const ext of pathExts) {
          const withExt = resolved + ext;
          if (isExecutableFile(withExt, isWin)) {
            return { path: withExt, kind: getBinKind(withExt, isWin) };
          }
        }
      }
      continue;
    }

    const hasExt = Boolean(path.extname(raw));
    for (const dir of pathDirs) {
      if (isWin) {
        // On Windows, check PATHEXT first when extensionless to skip npm's POSIX shell shims.
        const tries = hasExt ? [raw, ...pathExts.map((e) => raw + e)] : pathExts.map((e) => raw + e);
        for (const name of tries) {
          const full = path.join(dir, name);
          if (isExecutableFile(full, true)) {
            return { path: full, kind: getBinKind(full, true) };
          }
        }
      } else {
        const full = path.join(dir, raw);
        if (isExecutableFile(full, false)) {
          return { path: full, kind: getBinKind(full, false) };
        }
      }
    }
  }
  return null;
}

function escapeCmdMeta(str) {
  return str.replace(/([()%!^"<>&|])/g, '^$1');
}

export function quoteCmdArg(arg) {
  const str = String(arg);
  if (/[\r\n]/.test(str)) {
    throw new Error(
      'Argument contains newlines, which cannot be safely passed through a Windows .cmd/.bat shim; use stdin/file delivery or remove newlines.'
    );
  }
  // Escape for MSVC argv, then escape cmd metacharacters twice (outer cmd /c + inner .cmd %* expansion).
  const msvc = `"${str.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, '$1$1')}"`;
  return escapeCmdMeta(escapeCmdMeta(msvc));
}

export function buildCmdCommand(binPath, args) {
  const quotedBin = `"${binPath.replace(/"/g, '""')}"`;
  const quotedArgs = args.map(quoteCmdArg);
  // Outer quotes let `cmd.exe /d /s /c` strip only the outer pair.
  return `"${[quotedBin, ...quotedArgs].join(' ')}"`;
}

// Unwrap an npm cmd-shim ("%_prog%" "%dp0%\...\cli.js" %*) to its real target so
// arguments (e.g. multi-line prompts) never pass through cmd.exe. Returns null if unknown.
export function unwrapNpmShim(shimPath) {
  let text;
  try {
    text = fs.readFileSync(shimPath, 'utf8');
  } catch {
    return null;
  }
  const dir = path.dirname(shimPath);
  const line = text.split(/\r?\n/).reverse().find((l) => l.includes('%*') && l.includes('%dp0%'));
  if (!line) return null;
  const tokens = [...line.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const target = tokens.find((t) => t.includes('%dp0%') && !/node(\.exe)?$/i.test(t));
  if (!target) return null;
  const full = path.normalize(target.replace(/%dp0%\\?/gi, dir + path.sep));
  if (!fs.existsSync(full)) return null;
  if (/\.exe$/i.test(full)) return { path: full, kind: 'direct' };
  if (tokens.some((t) => /%_prog%|node(\.exe)?$/i.test(t))) return { path: full, kind: 'node-script' };
  return null;
}

export function spawnBin(resolved, args, spawnOpts, adapter = null) {
  const isWin = process.platform === 'win32';
  if (typeof adapter?.resolveLauncher === 'function') {
    const custom = adapter.resolveLauncher(resolved);
    if (custom) resolved = custom;
  }
  if (resolved.kind === 'cmd') {
    const real = unwrapNpmShim(resolved.path);
    if (real) resolved = real;
  }
  const finalArgs = resolved.prefixArgs?.length ? [...resolved.prefixArgs, ...args] : args;
  const opts = resolved.env
    ? { ...spawnOpts, env: { ...(spawnOpts.env ?? process.env), ...resolved.env } }
    : spawnOpts;
  if (resolved.kind === 'node-script') {
    return spawn(process.execPath, [resolved.path, ...finalArgs], {
      ...opts,
      detached: !isWin,
      windowsHide: true,
    });
  }
  if (resolved.kind === 'cmd') {
    const cmdLine = buildCmdCommand(resolved.path, finalArgs);
    return spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', cmdLine], {
      ...opts,
      windowsVerbatimArguments: true,
      windowsHide: true,
    });
  }
  return spawn(resolved.path, finalArgs, {
    ...opts,
    detached: !isWin,
    windowsHide: true,
  });
}

function killTree(child) {
  if (!child || !child.pid) return;
  if (process.platform === 'win32') {
    try {
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
      });
    } catch {
      // Fallback below if taskkill is unavailable.
    }
    try {
      child.kill('SIGKILL');
    } catch {}
  } else {
    try {
      process.kill(-child.pid, 'SIGKILL');
    } catch {
      try {
        child.kill('SIGKILL');
      } catch {}
    }
  }
}

export function sanitizeArgsForLog(args, prompt) {
  if (!prompt) return [...args];
  return args.map((a) => (a === prompt ? `<prompt:${prompt.length}chars>` : a));
}

function makeTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp =
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `-${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`;
  const rand = crypto.randomBytes(2).toString('hex');
  return `${stamp}-${rand}`;
}

function runGit(cwd, args) {
  const res = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 16 * 1024 * 1024,
  });
  return res;
}

export function ensureGitExclude(cwd, extraPatterns = []) {
  const res = runGit(cwd, ['rev-parse', '--git-common-dir']);
  if (res.status !== 0 || !res.stdout) return false;
  const gitDir = path.resolve(cwd, res.stdout.trim());
  const excludePath = path.join(gitDir, 'info', 'exclude');
  try {
    fs.mkdirSync(path.dirname(excludePath), { recursive: true });
    let content = '';
    if (fs.existsSync(excludePath)) content = fs.readFileSync(excludePath, 'utf8');
    const existing = new Set(content.split(/\r?\n/).map((l) => l.trim()));
    if (existing.has('.agent-runs')) existing.add('.agent-runs/');
    const missing = ['.agent-runs/', ...extraPatterns].filter((p) => !existing.has(p));
    if (missing.length === 0) return false;
    const prefix = content.length > 0 && !content.endsWith('\n') ? '\n' : '';
    fs.appendFileSync(excludePath, prefix + missing.join('\n') + '\n', 'utf8');
    return true;
  } catch {
    return false;
  }
}

export function scanLinesForLeaks(lines, file) {
  const findings = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    for (const rule of LEAK_RULES) {
      if (rule.re.test(line)) {
        findings.push({ file, line: i + 1, type: rule.type });
      }
    }
  }
  return findings;
}

export function scanDiffForLeaks(diffText) {
  const findings = [];
  let currentFile = null;
  let newLineNum = 0;
  for (const rawLine of diffText.split(/\r?\n/)) {
    if (rawLine.startsWith('+++ b/')) {
      currentFile = rawLine.slice(6);
      continue;
    }
    if (rawLine.startsWith('+++ /dev/null')) {
      currentFile = null;
      continue;
    }
    if (rawLine.startsWith('@@ ')) {
      const m = /\+(\d+)/.exec(rawLine);
      newLineNum = m ? Number(m[1]) : 1;
      continue;
    }
    if (!currentFile || currentFile.startsWith('.agent-runs/')) continue;
    if (rawLine.startsWith('+') && !rawLine.startsWith('+++')) {
      const content = rawLine.slice(1);
      for (const rule of LEAK_RULES) {
        if (rule.re.test(content)) {
          findings.push({ file: currentFile, line: newLineNum, type: rule.type });
        }
      }
      newLineNum++;
    } else if (!rawLine.startsWith('-') && !rawLine.startsWith('\\')) {
      newLineNum++;
    }
  }
  return findings;
}

function isAgentRunPath(relPath) {
  const norm = relPath.replace(/\\/g, '/');
  return norm === '.agent-runs' || norm.startsWith('.agent-runs/');
}

export function inspectGitRepo(cwd) {
  const inside = runGit(cwd, ['rev-parse', '--is-inside-work-tree']);
  if (inside.status !== 0 || inside.stdout.trim() !== 'true') {
    return { isGit: false, changedLine: null, leaks: [] };
  }

  const hasHead = runGit(cwd, ['rev-parse', '--verify', 'HEAD']).status === 0;
  const numstatArgs = hasHead ? ['diff', '--numstat', 'HEAD'] : ['diff', '--numstat'];
  const diffArgs = hasHead ? ['diff', '-U0', 'HEAD'] : ['diff', '-U0'];

  const filesSet = new Set();
  let added = 0;
  let deleted = 0;
  let newFiles = 0;

  const parseNumstat = (stdout) => {
    for (const line of (stdout || '').split(/\r?\n/)) {
      if (!line) continue;
      const parts = line.split('\t');
      if (parts.length < 3) continue;
      const [a, d, ...rest] = parts;
      const file = rest.join('\t');
      if (isAgentRunPath(file)) continue;
      filesSet.add(file);
      if (a !== '-') added += Number(a) || 0;
      if (d !== '-') deleted += Number(d) || 0;
    }
  };

  parseNumstat(runGit(cwd, numstatArgs).stdout);
  if (!hasHead) {
    parseNumstat(runGit(cwd, ['diff', '--numstat', '--cached']).stdout);
  }

  // Count newly added staged files when HEAD exists
  if (hasHead) {
    const addedTracked = runGit(cwd, ['diff', '--name-only', '--diff-filter=A', 'HEAD']);
    for (const f of (addedTracked.stdout || '').split(/\r?\n/).filter(Boolean)) {
      if (!isAgentRunPath(f)) newFiles++;
    }
  } else {
    const stagedAdded = runGit(cwd, ['diff', '--name-only', '--cached', '--diff-filter=A']);
    for (const f of (stagedAdded.stdout || '').split(/\r?\n/).filter(Boolean)) {
      if (!isAgentRunPath(f)) newFiles++;
    }
  }

  // Leaks in tracked diff
  const leaks = [];
  const diffRes = runGit(cwd, diffArgs);
  if (diffRes.status === 0 && diffRes.stdout) {
    leaks.push(...scanDiffForLeaks(diffRes.stdout));
  }
  if (!hasHead) {
    const cachedDiff = runGit(cwd, ['diff', '-U0', '--cached']);
    if (cachedDiff.status === 0 && cachedDiff.stdout) {
      leaks.push(...scanDiffForLeaks(cachedDiff.stdout));
    }
  }

  // Untracked files
  const untrackedRes = runGit(cwd, ['ls-files', '--others', '--exclude-standard', '-z']);
  const untracked = (untrackedRes.stdout || '').split('\0').filter((f) => f && !isAgentRunPath(f));
  for (const rel of untracked) {
    filesSet.add(rel);
    newFiles++;
    const full = path.join(cwd, rel);
    try {
      const st = fs.statSync(full);
      if (!st.isFile() || st.size > MAX_SCAN_FILE_BYTES) continue;
      const buf = fs.readFileSync(full);
      if (buf.includes(0)) continue; // skip binary files
      const text = buf.toString('utf8');
      const lines = text.split(/\r?\n/);
      const lineCount = text.length === 0 ? 0 : text.endsWith('\n') ? lines.length - 1 : lines.length;
      added += lineCount;
      leaks.push(...scanLinesForLeaks(lines, rel));
    } catch {
      // Ignore unreadable files
    }
  }

  const fileList = [...filesSet].sort();
  const maxShow = 20;
  const shown = fileList.slice(0, maxShow);
  const extraCount = fileList.length > maxShow ? ` ... +${fileList.length - maxShow} more` : '';
  const newPart = newFiles > 0 ? `, ${newFiles} new` : '';
  const listPart = fileList.length > 0 ? ` [${shown.join(' ')}${extraCount}]` : '';
  const changedLine = `changed=${fileList.length} files (+${added}/-${deleted}${newPart})${listPart}`;

  return { isGit: true, changedLine, leaks };
}

function runVerifyCommand(cmd, cwd) {
  return new Promise((resolve) => {
    const isWin = process.platform === 'win32';
    const child = spawn(cmd, {
      cwd,
      shell: true,
      detached: !isWin,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let combined = '';
    let timedOut = false;
    const onData = (chunk) => {
      combined += chunk.toString('utf8');
      // Keep bounded tail buffer in memory
      if (combined.length > 200_000) combined = combined.slice(-100_000);
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);

    const timer = setTimeout(() => {
      timedOut = true;
      killTree(child);
    }, VERIFY_TIMEOUT_MS);

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ status: 'FAIL', exitCode: 1, output: `verify spawn error: ${err.message}` });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (timedOut) {
        resolve({ status: 'FAIL', exitCode: 124, output: `${combined}\n[verify timed out after 300s]` });
      } else if (code === 0) {
        resolve({ status: 'PASS', exitCode: 0, output: combined });
      } else {
        resolve({ status: 'FAIL', exitCode: code ?? 1, output: combined });
      }
    });
  });
}

function printInstallHints(adapter) {
  for (const cmd of adapter.install ?? []) {
    console.log(`install=${cmd}`);
  }
  console.log(
    "hint=Install it yourself in your terminal, then re-run. Claude must not install it without the user's OK."
  );
}

function printAuthSteps(adapter) {
  for (const step of adapter.auth?.steps ?? []) {
    console.log(`auth_step=${step}`);
  }
}

async function checkAuth(adapter, resolved, opts, extraArgs) {
  if (typeof adapter.preflight === 'function') {
    const pre = await adapter.preflight({
      cwd: opts.cwd,
      env: process.env,
      model: opts.model,
      extraArgs,
      homeDir: os.homedir(),
    });
    if (pre?.outcome === 'AUTH_REQUIRED') {
      return { state: 'MISSING', reason: pre.reason || 'authentication required' };
    }
  }
  const auth = adapter.auth ?? {};
  const setVar = (auth.envVars ?? []).find((name) => Boolean(process.env[name]?.trim()));
  if (setVar) {
    return { state: 'OK', reason: `${setVar} set` };
  }
  if (!auth.statusArgs?.length) {
    return { state: 'UNKNOWN', reason: 'no status check or auth env var' };
  }
  return new Promise((resolve) => {
    let child;
    try {
      child = spawnBin(
        resolved,
        auth.statusArgs,
        {
          cwd: opts.cwd,
          env: process.env,
          stdio: ['ignore', 'pipe', 'pipe'],
        },
        adapter
      );
    } catch (err) {
      resolve({ state: 'MISSING', reason: `status error: ${err.message}` });
      return;
    }
    let timedOut = false;
    let bytes = 0;
    const chunks = [];
    const onData = (chunk) => {
      if (bytes >= 8192) return;
      const slice = chunk.length > 8192 - bytes ? chunk.subarray(0, 8192 - bytes) : chunk;
      chunks.push(slice);
      bytes += slice.length;
    };
    child.stdout?.on('data', onData);
    child.stderr?.on('data', onData);
    const timer = setTimeout(() => {
      timedOut = true;
      killTree(child);
    }, AUTH_STATUS_TIMEOUT_MS);

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ state: 'MISSING', reason: `status error: ${err.message}` });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const output = Buffer.concat(chunks).toString('utf8');
      if (timedOut) {
        resolve({ state: 'MISSING', reason: 'status command timed out' });
      } else if (code === 0) {
        if (detectAuthError(output)) {
          resolve({ state: 'MISSING', reason: 'status output: not logged in' });
        } else {
          resolve({ state: 'OK', reason: `${auth.statusArgs.join(' ')} exited 0` });
        }
      } else {
        resolve({ state: 'MISSING', reason: `${auth.statusArgs.join(' ')} exited ${code ?? 1}` });
      }
    });
  });
}

async function runCheck(adapter, opts, extraArgs = []) {
  const resolved = resolveBin(adapter.bins, opts.bin);
  if (!resolved) {
    console.log(`CHECK cli=${adapter.name} status=NOT_INSTALLED bins=${adapter.bins.join(',')}`);
    printInstallHints(adapter);
    return 1;
  }
  const child = spawnBin(
    resolved,
    ['--version'],
    {
      cwd: opts.cwd,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
    adapter
  );

  const versionRes = await new Promise((resolve) => {
    let out = '';
    const onData = (c) => {
      out += c.toString('utf8');
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    const timer = setTimeout(() => killTree(child), 10_000);

    child.on('error', (err) => {
      clearTimeout(timer);
      console.log(`CHECK cli=${adapter.name} status=ERROR bin=${resolved.path} error=${err.message}`);
      resolve(1);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const firstLine = (out.split(/\r?\n/).find((l) => l.trim()) || '').trim();
      if (code === 0) {
        console.log(`CHECK cli=${adapter.name} status=OK bin=${resolved.path}${firstLine ? ` version=${firstLine}` : ''}`);
        resolve(0);
      } else {
        console.log(`CHECK cli=${adapter.name} status=ERROR bin=${resolved.path} exit=${code}${firstLine ? ` msg=${firstLine}` : ''}`);
        resolve(1);
      }
    });
  });

  if (versionRes !== 0) return versionRes;

  const authRes = await checkAuth(adapter, resolved, opts, extraArgs);
  console.log(`auth=${authRes.state} (${authRes.reason})`);
  if (authRes.state !== 'OK') {
    printAuthSteps(adapter);
  }
  return 0;
}

function formatOutDisplay(outDir, cwd) {
  const rel = path.relative(cwd, outDir);
  if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) {
    return rel.replace(/\\/g, '/');
  }
  return outDir;
}

function readTail(filePath, maxChars) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    if (content.length <= maxChars) return content;
    return content.slice(-maxChars);
  } catch {
    return '';
  }
}

function printUsage() {
  console.log(`Usage: node agent-run.mjs --cli <name> (--prompt "<text>" | --prompt-file <file>) [options]

Options:
  --cli <name>          Adapter name (codex, gemini, agy, qwen, opencode, aider, cursor, claude, copilot, amp, crush, goose, droid)
  --prompt "<text>"     Inline prompt text
  --prompt-file <file>  Read prompt text from file
  --model <id>          Model override
  --mode <mode>         plan | edit (default) | full
  --continue            Resume / continue previous session
  --add-dir <dir>       Additional directory (repeatable)
  --files <a,b>         Comma-separated files (aider)
  --cwd <dir>           Working directory (default: current directory)
  --max-sec <n>         Max runtime seconds (default: 3600)
  --stall-sec <n>       Kill if no stdout/stderr for N seconds (default: 900)
  --out-dir <dir>       Artifact directory (default: <cwd>/.agent-runs/<cli>-<timestamp>)
  --verify "<cmd>"      Verification command run after DONE in non-plan mode (timeout 300s)
  --extra "<raw args>"  Extra raw CLI flags appended to command
  --dry-run             Print resolved command and prompt delivery without running
  --check               Check whether CLI is installed and prints --version (exit 0/1)
  --bin <path>          Override executable path
`);
}

export async function main(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    return 2;
  }
  if (opts.help) {
    printUsage();
    return 0;
  }

  let adapter;
  try {
    adapter = await loadAdapter(opts.cli);
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    return 2;
  }

  let extraArgs = [];
  try {
    extraArgs = splitExtraArgs(opts.extra);
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    return 2;
  }

  if (opts.check) {
    return await runCheck(adapter, opts, extraArgs);
  }

  let prompt;
  if (opts.promptFile !== null) {
    try {
      prompt = fs.readFileSync(path.resolve(opts.promptFile), 'utf8');
    } catch (err) {
      console.error(`ERROR: Cannot read --prompt-file: ${err.message}`);
      return 2;
    }
  } else {
    prompt = opts.prompt;
  }

  if (!prompt || !prompt.trim()) {
    console.error('ERROR: Prompt must not be empty');
    return 2;
  }

  const outDir = opts.outDir
    ? path.resolve(opts.outDir)
    : path.join(opts.cwd, '.agent-runs', `${adapter.name}-${makeTimestamp()}`);

  const built = adapter.buildArgs({
    prompt,
    mode: opts.mode,
    model: opts.model,
    continue: opts.continue,
    addDirs: opts.addDirs,
    files: opts.files,
    cwd: opts.cwd,
    outDir,
  });

  const finalArgs = [...built.args, ...extraArgs];
  const delivery = built.stdin !== undefined ? 'stdin' : built.promptFile ? 'file' : 'argv';

  if (delivery === 'argv' && prompt.length > MAX_ARGV_PROMPT_CHARS) {
    console.error(
      `ERROR: Prompt is ${prompt.length} chars, exceeding the ${MAX_ARGV_PROMPT_CHARS}-char argv safety limit for "${adapter.name}". Shorten the prompt or write details into a file in the repo and reference it.`
    );
    return 2;
  }

  const resolved = resolveBin(adapter.bins, opts.bin);
  const sanitizedArgs = sanitizeArgsForLog(finalArgs, prompt);

  if (opts.dryRun) {
    const binLabel = resolved ? resolved.path : `${opts.bin || adapter.bins[0]} (not found on PATH)`;
    console.log(`DRY_RUN cli=${adapter.name} mode=${opts.mode} model=${opts.model || 'default'}`);
    console.log(`bin=${binLabel}`);
    console.log(`cwd=${opts.cwd}`);
    console.log(`out=${formatOutDisplay(outDir, opts.cwd)}`);
    console.log(`delivery=${delivery} (${prompt.length} chars)`);
    console.log(`cmd=${[resolved ? resolved.path : opts.bin || adapter.bins[0], ...sanitizedArgs].join(' ')}`);
    return 0;
  }

  if (!resolved) {
    const outLabel = opts.outDir ? formatOutDisplay(outDir, opts.cwd) : '-';
    if (opts.outDir) {
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(
        path.join(outDir, 'status.json'),
        JSON.stringify(
          {
            cli: adapter.name,
            cmd: [opts.bin || adapter.bins[0], ...sanitizedArgs],
            mode: opts.mode,
            model: opts.model,
            outcome: 'NOT_INSTALLED',
            exitCode: 1,
            secs: 0,
            verify: null,
          },
          null,
          2
        ) + '\n',
        'utf8'
      );
    }
    console.log(`AGENT_RUN cli=${adapter.name} outcome=NOT_INSTALLED exit=1 secs=0 out=${outLabel}`);
    console.log(`error=CLI binary not found on PATH (${(opts.bin ? [opts.bin] : adapter.bins).join(', ')})`);
    printInstallHints(adapter);
    return 1;
  }

  let childEnv = process.env;
  if (built.env) {
    childEnv = { ...process.env };
    for (const [k, v] of Object.entries(built.env)) {
      if (v === undefined || v === null) {
        if (process.platform === 'win32') {
          const lower = k.toLowerCase();
          for (const key of Object.keys(childEnv)) {
            if (key.toLowerCase() === lower) delete childEnv[key];
          }
        } else {
          delete childEnv[k];
        }
      } else {
        childEnv[k] = v;
      }
    }
  }

  if (typeof adapter.preflight === 'function') {
    const pre = await adapter.preflight({
      cwd: opts.cwd,
      env: childEnv,
      model: opts.model,
      extraArgs,
      homeDir: os.homedir(),
    });
    if (pre?.outcome === 'AUTH_REQUIRED') {
      ensureGitExclude(opts.cwd, adapter.gitExclude ?? []);
      fs.mkdirSync(outDir, { recursive: true });
      const statusObj = {
        cli: adapter.name,
        cmd: [resolved.path, ...sanitizedArgs],
        mode: opts.mode,
        model: opts.model,
        outcome: 'AUTH_REQUIRED',
        exitCode: 1,
        secs: 0,
        verify: null,
        authRequired: true,
      };
      fs.writeFileSync(path.join(outDir, 'status.json'), JSON.stringify(statusObj, null, 2) + '\n', 'utf8');
      const outDisplay = formatOutDisplay(outDir, opts.cwd);
      console.log(`AGENT_RUN cli=${adapter.name} outcome=AUTH_REQUIRED exit=1 secs=0 out=${outDisplay}`);
      if (pre.reason) console.log(`reason=${pre.reason}`);
      console.log('warn=auth_required');
      printAuthSteps(adapter);
      console.log(AUTH_LOGIN_HINT);
      return 1;
    }
  }

  ensureGitExclude(opts.cwd, adapter.gitExclude ?? []);
  fs.mkdirSync(outDir, { recursive: true });

  const promptPath = path.join(outDir, 'prompt.md');
  const responsePath = path.join(outDir, 'response.md');
  const stderrPath = path.join(outDir, 'stderr.log');
  const statusPath = path.join(outDir, 'status.json');
  fs.writeFileSync(promptPath, prompt, 'utf8');

  const responseStream = fs.createWriteStream(responsePath);
  const stderrStream = fs.createWriteStream(stderrPath);

  const startMs = Date.now();

  const runResult = await new Promise((resolve) => {
    let outcome = null;
    let exitCode = null;
    let spawnErrorMsg = null;
    let child;

    try {
      child = spawnBin(
        resolved,
        finalArgs,
        {
          cwd: opts.cwd,
          env: childEnv,
          stdio: [delivery === 'stdin' ? 'pipe' : 'ignore', 'pipe', 'pipe'],
        },
        adapter
      );
    } catch (err) {
      responseStream.end();
      stderrStream.end(`${err.message}\n`);
      resolve({ outcome: 'SPAWN_ERROR', exitCode: 1, spawnErrorMsg: err.message });
      return;
    }

    let maxTimer = null;
    let stallTimer = null;

    const cleanupTimers = () => {
      if (maxTimer) clearTimeout(maxTimer);
      if (stallTimer) clearTimeout(stallTimer);
      process.off('SIGINT', onSignal);
      process.off('SIGTERM', onSignal);
    };

    const onSignal = () => {
      if (!outcome) outcome = 'FAILED';
      killTree(child);
    };
    process.on('SIGINT', onSignal);
    process.on('SIGTERM', onSignal);

    const resetStall = () => {
      if (stallTimer) clearTimeout(stallTimer);
      stallTimer = setTimeout(() => {
        if (!outcome) {
          outcome = 'STALLED';
          killTree(child);
        }
      }, opts.stallSec * 1000);
    };

    maxTimer = setTimeout(() => {
      if (!outcome) {
        outcome = 'TIMEOUT';
        killTree(child);
      }
    }, opts.maxSec * 1000);
    resetStall();

    child.stdout.on('data', (chunk) => {
      resetStall();
      responseStream.write(chunk);
    });
    child.stderr.on('data', (chunk) => {
      resetStall();
      stderrStream.write(chunk);
    });

    if (delivery === 'stdin' && child.stdin) {
      child.stdin.on('error', () => {
        // Child may close stdin early; exit code determines outcome.
      });
      child.stdin.end(built.stdin, 'utf8');
    }

    let finished = false;
    const finish = (res) => {
      if (finished) return;
      finished = true;
      cleanupTimers();
      let pending = 2;
      const doneStream = () => {
        if (--pending === 0) resolve(res);
      };
      responseStream.end(doneStream);
      stderrStream.end(doneStream);
    };

    child.on('error', (err) => {
      spawnErrorMsg = err.message;
      stderrStream.write(`SPAWN_ERROR: ${err.message}\n`);
      finish({ outcome: 'SPAWN_ERROR', exitCode: 1, spawnErrorMsg });
    });

    child.on('close', (code) => {
      exitCode = code ?? 1;
      if (!outcome) {
        outcome = exitCode === 0 ? 'DONE' : 'FAILED';
      }
      finish({ outcome, exitCode, spawnErrorMsg });
    });
  });

  const secs = Math.round(((Date.now() - startMs) / 1000) * 10) / 10;

  // Prefer codex's last.md when present and non-empty; otherwise response.md.
  const lastMdPath = path.join(outDir, 'last.md');
  const responseTail = readTail(responsePath, RESPONSE_TAIL_CHARS).trim();
  let tail = fs.existsSync(lastMdPath) ? readTail(lastMdPath, RESPONSE_TAIL_CHARS).trim() : '';
  if (!tail) tail = responseTail;

  let errTail = '';
  let agentError = false;
  if (runResult.outcome === 'DONE' && Array.isArray(adapter.errorPatterns) && adapter.errorPatterns.length > 0) {
    errTail = readTail(stderrPath, 1500).trim();
    if (adapter.errorPatterns.some((re) => re.test(responseTail) || re.test(tail) || re.test(errTail))) {
      agentError = true;
      runResult.outcome = 'FAILED';
    }
  }

  let verifyResult = null;
  if (opts.verify && runResult.outcome === 'DONE' && opts.mode !== 'plan') {
    verifyResult = await runVerifyCommand(opts.verify, opts.cwd);
  }

  const needsDiag = !tail || runResult.outcome !== 'DONE';
  if (needsDiag && !errTail) {
    errTail = readTail(stderrPath, 1500).trim();
  }
  const authRequired = needsDiag && detectAuthError(`${errTail}\n${tail}`);

  const statusObj = {
    cli: adapter.name,
    cmd: [resolved.path, ...sanitizedArgs],
    mode: opts.mode,
    model: opts.model,
    outcome: runResult.outcome,
    exitCode: runResult.exitCode,
    secs,
    verify: verifyResult ? verifyResult.status : null,
    ...(authRequired ? { authRequired: true } : {}),
  };
  fs.writeFileSync(statusPath, JSON.stringify(statusObj, null, 2) + '\n', 'utf8');

  const gitInfo = inspectGitRepo(opts.cwd);
  const outDisplay = formatOutDisplay(outDir, opts.cwd);

  console.log(
    `AGENT_RUN cli=${adapter.name} outcome=${runResult.outcome} exit=${runResult.exitCode} secs=${secs} out=${outDisplay}`
  );
  if (gitInfo.isGit) {
    console.log(gitInfo.changedLine);
    if (gitInfo.leaks.length === 0) {
      console.log('leaks=0');
    } else {
      const summary = gitInfo.leaks.map((l) => `${l.file}:${l.line}(${l.type})`).join(' ');
      console.log(`leaks=${gitInfo.leaks.length} ${summary}`);
    }
  }
  if (verifyResult) {
    console.log(`verify=${verifyResult.status}`);
    if (verifyResult.status === 'FAIL' && verifyResult.output) {
      const tailLines = verifyResult.output.trimEnd().split(/\r?\n/).slice(-40).join('\n');
      console.log(tailLines);
    }
  }
  if (runResult.spawnErrorMsg) {
    console.log(`error=${runResult.spawnErrorMsg}`);
  }

  if (tail) {
    console.log(`--- response (tail, max ${RESPONSE_TAIL_CHARS} chars) ---`);
    console.log(tail);
  }
  // Empty stdout or a failed run: surface stderr so permission denials / auth errors are visible.
  if (needsDiag) {
    if (!tail && runResult.outcome === 'DONE') console.log('warn=empty_response');
    if (agentError) console.log('warn=agent_error (exit 0 but error in output)');
    if (authRequired) {
      console.log('warn=auth_required');
      printAuthSteps(adapter);
      console.log(AUTH_LOGIN_HINT);
    }
    if (errTail) {
      console.log('--- stderr (tail, max 1500 chars) ---');
      console.log(errTail);
    }
  }

  const ok = runResult.outcome === 'DONE' && (!verifyResult || verifyResult.status === 'PASS');
  return ok ? 0 : 1;
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isDirectRun) {
  const code = await main();
  process.exit(code);
}
