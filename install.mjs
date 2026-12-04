#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SKILLS_SRC = path.join(__dirname, 'skills');

function discoverSkills() {
  return fs
    .readdirSync(SKILLS_SRC, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(SKILLS_SRC, d.name, 'SKILL.md')))
    .map((d) => d.name)
    .sort((a, b) => (a === 'cli-runner' ? -1 : b === 'cli-runner' ? 1 : a.localeCompare(b)));
}

function readSkillDescription(skillName) {
  const text = fs.readFileSync(path.join(SKILLS_SRC, skillName, 'SKILL.md'), 'utf8');
  const m = /^description:\s*(.+)$/m.exec(text);
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
}

function parseInstallArgs(argv) {
  const opts = { project: false, only: null, list: false, dryRun: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--project') opts.project = true;
    else if (arg === '--list') opts.list = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--only') {
      if (i + 1 >= argv.length) throw new Error('Missing value for --only');
      opts.only = argv[++i]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return opts;
}

function resolveSelected(allSkills, only) {
  if (!only) return allSkills;
  const selected = new Set(['cli-runner']);
  for (const token of only) {
    const exact = allSkills.find((s) => s === token || s === `${token}-cli`);
    if (!exact) {
      const shorts = allSkills
        .filter((s) => s !== 'cli-runner')
        .map((s) => s.replace(/-cli$/, ''));
      throw new Error(`Unknown skill "${token}". Available: ${shorts.join(', ')}`);
    }
    selected.add(exact);
  }
  return allSkills.filter((s) => selected.has(s));
}

function printHelp() {
  console.log(`Usage: node install.mjs [options]

Options:
  --project           Install into ./.claude/skills instead of ~/.claude/skills
  --only <a,b>        Install only specified CLI skills (e.g. codex,gemini; cli-runner is always included)
  --list              List available skills and exit
  --dry-run           Show what would be installed or replaced without modifying files
  -h, --help          Show this help
`);
}

export function main(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseInstallArgs(argv);
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    return 2;
  }
  if (opts.help) {
    printHelp();
    return 0;
  }

  const allSkills = discoverSkills();
  if (opts.list) {
    for (const name of allSkills) {
      console.log(`${name.padEnd(14)} ${readSkillDescription(name)}`);
    }
    return 0;
  }

  let selected;
  try {
    selected = resolveSelected(allSkills, opts.only);
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    return 2;
  }

  const targetRoot = opts.project
    ? path.resolve(process.cwd(), '.claude', 'skills')
    : path.join(os.homedir(), '.claude', 'skills');

  console.log(`${opts.dryRun ? '[dry-run] ' : ''}Target: ${targetRoot}`);
  console.log(`Skills (${selected.length}): ${selected.join(', ')}`);

  if (!opts.dryRun) {
    fs.mkdirSync(targetRoot, { recursive: true });
  }

  for (const name of selected) {
    const src = path.join(SKILLS_SRC, name);
    const dst = path.join(targetRoot, name);
    const exists = fs.existsSync(dst);
    if (exists) {
      console.log(`${opts.dryRun ? '[dry-run] Would replace' : 'Replacing'}: ${dst}`);
    } else {
      console.log(`${opts.dryRun ? '[dry-run] Would install' : 'Installing'}: ${dst}`);
    }
    if (!opts.dryRun) {
      if (exists) fs.rmSync(dst, { recursive: true, force: true });
      fs.cpSync(src, dst, { recursive: true });
    }
  }

  console.log(opts.dryRun ? 'Dry run complete (no files changed).' : 'Install complete.');
  return 0;
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isDirectRun) {
  process.exit(main());
}
