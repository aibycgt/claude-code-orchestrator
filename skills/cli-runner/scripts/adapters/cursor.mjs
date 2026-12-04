import fs from 'node:fs';
import path from 'node:path';

const VERSION_RE = /^(\d{4})\.(\d{1,2})\.(\d{1,2})(?:-(\d{2})-(\d{2})-(\d{2}))?-[a-f0-9]+$/;

/** Pick the highest Cursor version directory name by numeric date parts then timestamp. */
export function pickLatestVersion(names) {
  let bestName = null;
  let bestParts = null;
  for (const name of names) {
    const m = VERSION_RE.exec(name);
    if (!m) continue;
    const parts = [
      Number(m[1]),
      Number(m[2]),
      Number(m[3]),
      m[4] !== undefined ? Number(m[4]) : -1,
      m[5] !== undefined ? Number(m[5]) : -1,
      m[6] !== undefined ? Number(m[6]) : -1,
    ];
    if (!bestParts) {
      bestName = name;
      bestParts = parts;
      continue;
    }
    for (let i = 0; i < parts.length; i++) {
      if (parts[i] !== bestParts[i]) {
        if (parts[i] > bestParts[i]) {
          bestName = name;
          bestParts = parts;
        }
        break;
      }
    }
  }
  return bestName;
}

export default {
  name: 'cursor',
  bins: ['cursor-agent', 'agent'],
  install: [
    'curl https://cursor.com/install -fsS | bash',
    "irm 'https://cursor.com/install?win32=true' | iex  # Windows PowerShell",
  ],
  auth: {
    steps: [
      'Run `cursor-agent login` in your own terminal (opens browser)',
      'Run `cursor-agent status` to confirm',
      'Or set CURSOR_API_KEY in your shell environment',
    ],
    envVars: ['CURSOR_API_KEY'],
    statusArgs: ['status'],
  },
  resolveLauncher(resolvedBin) {
    if (process.platform !== 'win32' || !resolvedBin?.path) return null;
    const base = path.basename(resolvedBin.path);
    const lower = base.toLowerCase();
    if (lower !== 'cursor-agent.cmd' && lower !== 'agent.cmd') return null;

    const versionsDir = path.join(path.dirname(resolvedBin.path), 'versions');
    let entries;
    try {
      entries = fs.readdirSync(versionsDir, { withFileTypes: true });
    } catch {
      return null;
    }
    const latest = pickLatestVersion(entries.filter((e) => e.isDirectory()).map((e) => e.name));
    if (!latest) return null;

    const verDir = path.join(versionsDir, latest);
    const nodeExe = path.join(verDir, 'node.exe');
    const indexJs = path.join(verDir, 'index.js');
    try {
      if (!fs.statSync(nodeExe).isFile() || !fs.statSync(indexJs).isFile()) return null;
    } catch {
      return null;
    }
    return {
      path: nodeExe,
      kind: 'direct',
      prefixArgs: [indexJs],
      env: { CURSOR_INVOKED_AS: base },
    };
  },
  buildArgs(opts) {
    const args = ['-p', '--output-format', 'text', '--trust'];
    if (opts.model) args.push('--model', opts.model);
    if (opts.mode === 'plan') args.push('--mode', 'plan');
    else args.push('--force');
    if (opts.continue) args.push('--continue');
    args.push(opts.prompt);
    return { args };
  },
  notes: 'Resolves cursor-agent then agent; passes --trust and prompt via argv (28k char limit); bypasses Windows .cmd/.ps1 shim.',
};
