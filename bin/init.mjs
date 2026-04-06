#!/usr/bin/env node

/**
 * qa-agent interactive installer
 *
 * Usage:
 *   npx github:onetest-ai/qa-agent init          # Interactive
 *   npx github:onetest-ai/qa-agent init --all     # Non-interactive, install everything
 *   npx github:onetest-ai/qa-agent init --update   # Update existing installation
 */

import { existsSync, mkdirSync, copyFileSync, readFileSync, writeFileSync, appendFileSync, readdirSync, statSync, rmSync } from 'fs';
import { join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { execSync, execFileSync } from 'child_process';
import { tmpdir, platform } from 'os';
import { createWriteStream } from 'fs';
import { createServer } from 'http';
import { randomBytes } from 'crypto';
import { pipeline } from 'stream/promises';
import { createInterface } from 'readline';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const cwd = process.cwd();

const BV_REPO = 'arozumenko/browser-verify';
const BV_BRANCH = 'main';

// ============================================================================
// UI helpers
// ============================================================================

const c = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  blue: '\x1b[34m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
};

const icon = {
  ok:    `${c.green}✓${c.reset}`,
  add:   `${c.green}+${c.reset}`,
  skip:  `${c.dim}─${c.reset}`,
  warn:  `${c.yellow}!${c.reset}`,
  fail:  `${c.red}✗${c.reset}`,
  up:    `${c.yellow}↑${c.reset}`,
  dot:   `${c.cyan}·${c.reset}`,
  arrow: `${c.dim}→${c.reset}`,
};

function step(n, title) {
  console.log('');
  console.log(`  ${c.bold}${c.blue}${n}${c.reset}  ${c.bold}${title}${c.reset}`);
  console.log('');
}

function banner() {
  console.log('');
  console.log(`  ${c.bold}${c.blue}┌─────────────────────────────────────────┐${c.reset}`);
  console.log(`  ${c.bold}${c.blue}│${c.reset}  ${c.bold}qa-agent${c.reset}  ${c.dim}Composable QA for AI Coding${c.reset}   ${c.bold}${c.blue}│${c.reset}`);
  console.log(`  ${c.bold}${c.blue}└─────────────────────────────────────────┘${c.reset}`);
  console.log(`  ${c.dim}Installing into: ${cwd}${c.reset}`);
}

// --- Readline helpers ---
// Lazy-init: selectMany needs exclusive raw-mode control of stdin.
// A persistent readline would receive raw keypresses and desync its
// internal paused flag, causing subsequent rl.question() to hang.
let rl = null;

function ensureRL() {
  if (!rl) rl = createInterface({ input: process.stdin, output: process.stdout });
  return rl;
}

function closeRL() {
  if (rl) { rl.close(); rl = null; }
}

function ask(question) {
  return new Promise(resolve => ensureRL().question(question, resolve));
}

async function confirm(question, defaultYes = true) {
  const hint = defaultYes ? '[Y/n]' : '[y/N]';
  const answer = await ask(`${question} ${c.dim}${hint}${c.reset} `);
  if (answer.trim() === '') return defaultYes;
  return answer.trim().toLowerCase().startsWith('y');
}

async function selectMany(title, items) {
  if (items.length === 0) return [];

  // Close readline so it doesn't conflict with raw-mode stdin
  closeRL();

  console.log(`  ${c.bold}${title}${c.reset}`);
  console.log(`  ${c.dim}↑↓ navigate · space toggle · a all · n none · enter confirm${c.reset}`);
  console.log('');

  const selected = items.map(i => i.default ?? true);
  let cursor = 0;

  // Build row map: each row is either a group header or an item
  const rows = [];
  let lastGroup = null;
  for (let i = 0; i < items.length; i++) {
    if (items[i].group && items[i].group !== lastGroup) {
      lastGroup = items[i].group;
      rows.push({ type: 'group', label: lastGroup });
    }
    rows.push({ type: 'item', index: i });
  }

  function render() {
    const lines = [];
    for (const row of rows) {
      if (row.type === 'group') {
        lines.push(`    ${c.dim}── ${row.label} ──${c.reset}`);
      } else {
        const i = row.index;
        const isCursor = i === cursor;
        const pointer = isCursor ? `${c.cyan}❯${c.reset}` : ' ';
        const check = selected[i] ? `${c.green}◉${c.reset}` : `${c.dim}○${c.reset}`;
        const label = isCursor ? `${c.bold}${items[i].label}${c.reset}` : items[i].label;
        const desc = items[i].desc ? ` ${c.dim}— ${items[i].desc}${c.reset}` : '';
        lines.push(`  ${pointer} ${check} ${label}${desc}`);
      }
    }
    return lines;
  }

  // Initial render
  let rendered = render();
  for (const line of rendered) process.stdout.write(line + '\n');

  function redraw() {
    // Move cursor up and clear
    process.stdout.write(`\x1b[${rendered.length}A\x1b[0J`);
    rendered = render();
    for (const line of rendered) process.stdout.write(line + '\n');
  }

  // Raw mode for keypress handling
  return new Promise(resolve => {
    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();

    function onData(buf) {
      const key = buf.toString();

      if (key === '\r' || key === '\n') {
        // Enter — confirm
        cleanup();
        resolve(items.filter((_, i) => selected[i]).map(i => i.value));
        return;
      }

      if (key === '\x03') {
        // Ctrl+C
        cleanup();
        process.exit(0);
      }

      if (key === ' ') {
        // Space — toggle current
        selected[cursor] = !selected[cursor];
        redraw();
        return;
      }

      if (key === 'a') {
        selected.fill(true);
        redraw();
        return;
      }

      if (key === 'n') {
        selected.fill(false);
        redraw();
        return;
      }

      // Arrow keys (escape sequences)
      if (key === '\x1b[A' || key === 'k') {
        // Up
        cursor = (cursor - 1 + items.length) % items.length;
        redraw();
        return;
      }

      if (key === '\x1b[B' || key === 'j') {
        // Down
        cursor = (cursor + 1) % items.length;
        redraw();
        return;
      }
    }

    function cleanup() {
      stdin.removeListener('data', onData);
      stdin.setRawMode(wasRaw || false);
      stdin.pause();
    }

    stdin.on('data', onData);
  });
}

// ============================================================================
// File utilities
// ============================================================================

function copyDirSync(src, dest) {
  mkdirSync(dest, { recursive: true });
  for (const entry of readdirSync(src)) {
    const srcPath = join(src, entry);
    const destPath = join(dest, entry);
    if (statSync(srcPath).isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else {
      copyFileSync(srcPath, destPath);
    }
  }
}

function installComponent(src, dest, label) {
  if (update || !existsSync(dest)) {
    copyDirSync(src, dest);
    console.log(update && existsSync(dest)
      ? `    ${icon.up} ${label} ${c.dim}(updated)${c.reset}`
      : `    ${icon.add} ${label}`);
    return true;
  } else {
    console.log(`    ${icon.skip} ${label} ${c.dim}(exists)${c.reset}`);
    return false;
  }
}

function writeComponentFile(dest, content, label) {
  if (update || !existsSync(dest)) {
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, content);
    console.log(`    ${icon.add} ${label}`);
  } else {
    console.log(`    ${icon.skip} ${label} ${c.dim}(exists)${c.reset}`);
  }
}

function mergeSettings(settingsPath, newPerms) {
  let existing = {};
  if (existsSync(settingsPath)) {
    try { existing = JSON.parse(readFileSync(settingsPath, 'utf8')); } catch (err) {
      console.log(`    ${icon.warn} Could not parse ${settingsPath}: ${err.message} — starting fresh`);
    }
  }
  if (!existing.permissions) existing.permissions = {};
  if (!existing.permissions.allow) existing.permissions.allow = [];
  existing.permissions.allow = [...new Set([...existing.permissions.allow, ...newPerms])];
  writeFileSync(settingsPath, JSON.stringify(existing, null, 2) + '\n');
}

async function downloadAndExtract(repo, branch, destDir) {
  const url = `https://github.com/${repo}/archive/${branch}.tar.gz`;
  const tarball = join(destDir, 'repo.tar.gz');
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download ${url}: ${res.status}`);
  await pipeline(res.body, createWriteStream(tarball));
  execSync(`tar xzf "${tarball}" -C "${destDir}"`, { stdio: 'pipe' });
  return join(destDir, `${repo.split('/')[1]}-${branch}`);
}

function checkCommand(cmd) {
  try { execSync(`which ${cmd}`, { stdio: 'pipe' }); return true; } catch { return false; }
}

function getCommandOutput(cmd) {
  try { return execSync(cmd, { stdio: 'pipe', encoding: 'utf8' }).trim(); } catch { return null; }
}

function installPackage(pkg, global = false) {
  const args = ['install', ...(global ? ['-g'] : []), pkg];
  try {
    console.log(`    ${icon.dot} Installing ${pkg}...`);
    execFileSync('npm', args, { stdio: 'pipe', timeout: 120000 });
    console.log(`    ${icon.ok} ${pkg} installed`);
    return true;
  } catch (err) {
    const detail = err.stderr ? err.stderr.toString().split('\n')[0] : err.message;
    console.log(`    ${icon.warn} Failed to install ${pkg} — ${detail}`);
    return false;
  }
}

async function packageExists(pkg) {
  try {
    const res = await fetch(`https://registry.npmjs.org/${encodeURIComponent(pkg)}`, { signal: AbortSignal.timeout(10000) });
    return res.ok;
  } catch { return true; } // assume exists if registry unreachable
}

// ============================================================================
// OneTest browser-connect helpers
// ============================================================================

function openBrowser(url) {
  const cmd = process.platform === 'darwin' ? 'open'
            : process.platform === 'win32'  ? 'start ""'
            : 'xdg-open';
  try {
    execSync(`${cmd} "${url}"`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function waitForOnetestCallback(timeoutMs = 120000) {
  const nonce = randomBytes(16).toString('hex');

  return new Promise((resolve) => {
    let timer;

    const server = createServer((req, res) => {
      const corsHeaders = {
        'Access-Control-Allow-Origin': 'https://tms.onetest.ai',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      };

      if (req.method === 'OPTIONS') {
        res.writeHead(204, { ...corsHeaders, 'Access-Control-Max-Age': '86400' });
        res.end();
        return;
      }

      if (req.method === 'POST' && req.url === '/callback') {
        let body = '';
        req.on('data', chunk => { body += chunk; if (body.length > 65536) req.destroy(); });
        req.on('end', () => {
          try {
            const data = JSON.parse(body);
            if (data.nonce !== nonce) {
              res.writeHead(403, corsHeaders);
              res.end(JSON.stringify({ error: 'nonce mismatch' }));
              return;
            }
            res.writeHead(200, { ...corsHeaders, 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
            clearTimeout(timer);
            server.close();
            resolve(data);
          } catch {
            res.writeHead(400, corsHeaders);
            res.end(JSON.stringify({ error: 'invalid json' }));
          }
        });
        return;
      }

      res.writeHead(404);
      res.end();
    });

    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      const url = `https://tms.onetest.ai/settings/qa-agent/connect?callback_port=${port}&nonce=${nonce}`;

      const opened = openBrowser(url);
      if (opened) {
        console.log(`    ${icon.dot} Browser opened — complete the setup at tms.onetest.ai`);
      } else {
        console.log(`    ${icon.warn} Could not open browser automatically.`);
        console.log(`    ${c.dim}Open this URL manually:${c.reset}`);
        console.log(`    ${c.cyan}${url}${c.reset}`);
      }
    });

    timer = setTimeout(() => {
      server.close();
      resolve(null);
    }, timeoutMs);

    server.on('error', () => {
      clearTimeout(timer);
      resolve(null);
    });
  });
}

async function promptOnetestManual(mcpServers) {
  const url = await ask(`    OneTest MCP URL ${c.dim}(default: https://tms.onetest.ai/mcp/test-management)${c.reset}: `);
  const resolvedUrl = url.trim() || 'https://tms.onetest.ai/mcp/test-management';
  const apiKey = await ask(`    OneTest API key ${c.dim}(from tms.onetest.ai → Settings → API Keys)${c.reset}: `);
  if (!apiKey.trim()) {
    console.log(`    ${icon.warn} API key required — add manually to .mcp.json`);
    return;
  }
  const projectId = await ask(`    Project ID ${c.dim}(from tms.onetest.ai → Settings → Products, or leave empty)${c.reset}: `);
  const headers = { Authorization: `Bearer ${apiKey.trim()}` };
  if (projectId.trim()) {
    headers['X-Project-Id'] = projectId.trim();
  }
  mcpServers['test-management'] = { type: 'http', url: resolvedUrl, headers };
}

// ============================================================================
// Frontmatter parser
// ============================================================================

function parseFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) return { meta: {}, body: content.trim() };

  const raw = match[1];
  const body = match[2].trim();
  const meta = {};

  const nameMatch = raw.match(/^name:\s*(.+)$/m);
  if (nameMatch) meta.name = nameMatch[1].trim();

  const descBlockMatch = raw.match(/^description:\s*>\n((?:[ \t]+\S[^\n]*\n?)+)/m);
  const descInlineMatch = raw.match(/^description:\s*(\S[^\n]*)$/m);
  if (descBlockMatch) {
    meta.description = descBlockMatch[1].split('\n').map(l => l.trim()).filter(Boolean).join(' ');
  } else if (descInlineMatch) {
    meta.description = descInlineMatch[1].trim();
  }

  return { meta, body };
}

// ============================================================================
// Target compilers
// ============================================================================

function compileToCursorAgent(meta, body) {
  const name = meta.name || 'qa';
  const desc = (meta.description || '').replace(/\n/g, ' ');
  return `---\nname: ${JSON.stringify(name)}\ndescription: ${JSON.stringify(desc)}\nmodel: inherit\n---\n\n${body}\n`;
}

function compileToCopilotMd(meta, body) {
  return `# ${meta.name || 'QA Skill'}\n\n${body}\n`;
}

function compileToCopilotAgent(meta, body) {
  const name = meta.name || 'QA Agent';
  const desc = (meta.description || '').replace(/\n/g, ' ');
  return `---\nname: ${JSON.stringify(name)}\ndescription: ${JSON.stringify(desc)}\ntools:\n  - "*"\n---\n\n${body}\n`;
}

// ============================================================================
// MCP config writer
// ============================================================================

function writeMcpConfig(mcpPath, servers, key = 'mcpServers') {
  let existing = {};
  if (existsSync(mcpPath)) {
    try { existing = JSON.parse(readFileSync(mcpPath, 'utf8')); } catch (err) {
      console.log(`    ${icon.warn} Could not parse ${mcpPath}: ${err.message} — starting fresh`);
    }
  }
  if (!existing[key]) existing[key] = {};
  Object.assign(existing[key], servers);
  mkdirSync(dirname(mcpPath), { recursive: true });
  writeFileSync(mcpPath, JSON.stringify(existing, null, 2) + '\n');
}

// ============================================================================
// MCP credential prompts (data-driven for env-var MCPs)
// ============================================================================

// Simple env-var based MCPs — just ask for values, merge into config
const envMcpCredentials = [
  {
    key: 'sentry',
    title: 'Sentry MCP',
    fields: [
      { env: 'SENTRY_AUTH_TOKEN', label: 'Sentry auth token', hint: 'from sentry.io → Settings → Auth Tokens' },
    ],
  },
  {
    key: 'browserstack',
    title: 'BrowserStack MCP',
    fields: [
      { env: 'BROWSERSTACK_USERNAME', label: 'BrowserStack username', hint: '' },
      { env: 'BROWSERSTACK_ACCESS_KEY', label: 'BrowserStack access key', hint: 'from browserstack.com → Settings' },
    ],
  },
  {
    key: 'postman',
    title: 'Postman MCP',
    fields: [
      { env: 'POSTMAN_API_KEY', label: 'Postman API key', hint: 'from postman.co → Settings → API Keys' },
    ],
  },
];

async function promptEnvCredentials(selectedMcp, mcpServers, mcpDefs) {
  for (const cred of envMcpCredentials) {
    if (!selectedMcp.includes(cred.key)) continue;

    console.log('');
    console.log(`    ${c.bold}${cred.title}${c.reset}`);

    const env = {};
    let allProvided = true;

    for (const field of cred.fields) {
      const hint = field.hint ? ` ${c.dim}(${field.hint})${c.reset}` : '';
      const value = await ask(`    ${field.label}${hint}: `);
      if (value.trim()) {
        env[field.env] = value.trim();
      } else {
        allProvided = false;
      }
    }

    if (allProvided) {
      mcpServers[cred.key] = { ...mcpDefs[cred.key], env };
    } else {
      const envNames = cred.fields.map(f => f.env).join(' + ');
      console.log(`    ${c.dim}Set ${envNames} env var(s) before first use${c.reset}`);
    }
  }
}

// ============================================================================
// Target installers
// ============================================================================

async function installClaudeCode(allSkills, mcpServers) {
  // Agent — Claude Code expects flat .md files at .claude/agents/<name>.md.
  // Install AGENT.md as qa.md and put references in qa/references/ alongside it.
  const agentSrc     = join(rootDir, 'agents', 'qa', 'AGENT.md');
  const agentDest    = join(cwd, '.claude', 'agents', 'qa.md');
  const refSrc       = join(rootDir, 'agents', 'qa', 'references');
  const refDest      = join(cwd, '.claude', 'agents', 'qa', 'references');

  if (update || !existsSync(agentDest)) {
    mkdirSync(dirname(agentDest), { recursive: true });
    // Rewrite relative reference paths to match the new layout
    const content = readFileSync(agentSrc, 'utf8').replace(/\breferences\//g, 'qa/references/');
    writeFileSync(agentDest, content);
    console.log(`    ${update && existsSync(agentDest) ? icon.up : icon.add} .claude/agents/qa.md`);
  } else {
    console.log(`    ${icon.skip} .claude/agents/qa.md ${c.dim}(exists)${c.reset}`);
  }
  installComponent(refSrc, refDest, '.claude/agents/qa/references/');

  // browser-verify
  const bvDest = join(cwd, '.claude', 'skills', 'browser-verify');
  if (update || !existsSync(bvDest)) {
    let bvSrc = null;

    if (browserVerifyPath) {
      bvSrc = join(browserVerifyPath, 'skills', 'browser-verify');
      if (!existsSync(bvSrc)) {
        console.error(`    ${icon.fail} browser-verify not found at ${bvSrc}`);
        process.exit(1);
      }
    }

    if (!bvSrc) {
      const localPaths = [
        join(dirname(cwd), 'browser-verify', 'skills', 'browser-verify'),
        join(dirname(rootDir), 'browser-verify', 'skills', 'browser-verify'),
      ];
      bvSrc = localPaths.find(p => existsSync(p)) || null;
    }

    if (!bvSrc) {
      console.log(`    ${icon.dot} Downloading browser-verify from GitHub...`);
      const tmp = join(tmpdir(), `qa-bv-${Date.now()}`);
      mkdirSync(tmp, { recursive: true });
      try {
        const extracted = await downloadAndExtract(BV_REPO, BV_BRANCH, tmp);
        bvSrc = join(extracted, 'skills', 'browser-verify');
        installComponent(bvSrc, bvDest, '.claude/skills/browser-verify/');
      } finally {
        rmSync(tmp, { recursive: true, force: true });
      }
    } else {
      installComponent(bvSrc, bvDest, '.claude/skills/browser-verify/');
    }
  } else {
    console.log(`    ${icon.skip} .claude/skills/browser-verify/ ${c.dim}(exists)${c.reset}`);
  }

  // Skills
  for (const name of allSkills) {
    installComponent(
      join(rootDir, 'skills', name),
      join(cwd, '.claude', 'skills', name),
      `.claude/skills/${name}/`,
    );
  }

  // Permissions
  mkdirSync(join(cwd, '.claude'), { recursive: true });
  mergeSettings(join(cwd, '.claude', 'settings.json'), [
    'Bash(bash *chrome-launcher.sh*)',
    'Bash(node *cdp.mjs*)',
    'Bash(curl *)',
    'Bash(mkdir -p reports)',
    'Bash(mkdir -p tests)',
  ]);
  console.log(`    ${icon.add} .claude/settings.json ${c.dim}(merged permissions)${c.reset}`);

  // MCP
  if (Object.keys(mcpServers).length > 0) {
    writeMcpConfig(join(cwd, '.mcp.json'), mcpServers);
    console.log(`    ${icon.add} .mcp.json ${c.dim}(${Object.keys(mcpServers).join(', ')})${c.reset}`);
  }
}

async function installOctobots(allSkills, mcpServers) {
  await installClaudeCode(allSkills, mcpServers);

  function symlink(src, link, label) {
    if (!existsSync(link)) {
      try {
        mkdirSync(dirname(link), { recursive: true });
        execSync(`ln -s "${src}" "${link}"`, { stdio: 'pipe' });
        console.log(`    ${icon.add} ${label} ${icon.arrow} ${src.replace(cwd + '/', '')}`);
      } catch (err) {
        console.log(`    ${icon.warn} ${label} — symlink failed: ${err.message}`);
      }
    } else {
      console.log(`    ${icon.skip} ${label} ${c.dim}(exists)${c.reset}`);
    }
  }

  for (const name of allSkills) {
    symlink(resolve(cwd, '.claude', 'skills', name), join(cwd, 'skills', name), `skills/${name}`);
  }
  symlink(resolve(cwd, '.claude', 'agents', 'qa'), join(cwd, 'shared', 'agents', 'qa'), 'shared/agents/qa');
}

function installCursor(allSkills, mcpServers, agentMeta, agentBody) {
  mkdirSync(join(cwd, '.cursor', 'agents'), { recursive: true });
  mkdirSync(join(cwd, '.cursor', 'skills'), { recursive: true });
  mkdirSync(join(cwd, '.cursor', 'rules'), { recursive: true });

  writeComponentFile(
    join(cwd, '.cursor', 'agents', 'qa-agent.md'),
    compileToCursorAgent(agentMeta, agentBody),
    '.cursor/agents/qa-agent.md',
  );

  const desc = (agentMeta.description || '').replace(/\n/g, ' ');
  writeComponentFile(
    join(cwd, '.cursor', 'rules', 'qa-agent.mdc'),
    `---\ndescription: ${JSON.stringify(desc)}\nalwaysApply: true\n---\n\n${agentBody}\n`,
    '.cursor/rules/qa-agent.mdc',
  );

  for (const name of allSkills) {
    installComponent(join(rootDir, 'skills', name), join(cwd, '.cursor', 'skills', name), `.cursor/skills/${name}/`);
  }

  if (Object.keys(mcpServers).length > 0) {
    writeMcpConfig(join(cwd, '.cursor', 'mcp.json'), mcpServers);
    console.log(`    ${icon.add} .cursor/mcp.json ${c.dim}(${Object.keys(mcpServers).join(', ')})${c.reset}`);
  }
}

function installWindsurf(allSkills, mcpServers, agentMeta, agentBody) {
  mkdirSync(join(cwd, '.windsurf', 'rules'), { recursive: true });
  mkdirSync(join(cwd, '.windsurf', 'skills'), { recursive: true });

  const title = agentMeta.name || 'QA Agent';
  const desc = (agentMeta.description || '').replace(/\n/g, ' ');
  writeComponentFile(
    join(cwd, '.windsurf', 'rules', 'qa-agent.md'),
    `---\ntrigger: always\ntitle: ${JSON.stringify(title)}\ndescription: ${JSON.stringify(desc)}\n---\n\n${agentBody}\n`,
    '.windsurf/rules/qa-agent.md',
  );

  for (const name of allSkills) {
    installComponent(join(rootDir, 'skills', name), join(cwd, '.windsurf', 'skills', name), `.windsurf/skills/${name}/`);
  }

  if (Object.keys(mcpServers).length > 0) {
    writeMcpConfig(join(cwd, '.windsurf', 'mcp.json'), mcpServers);
    console.log(`    ${icon.add} .windsurf/mcp.json ${c.dim}(${Object.keys(mcpServers).join(', ')})${c.reset}`);
  }
}

function installCopilot(allSkills, mcpServers, agentMeta, agentBody) {
  mkdirSync(join(cwd, '.github', 'agents'), { recursive: true });
  mkdirSync(join(cwd, '.github', 'skills'), { recursive: true });

  writeComponentFile(
    join(cwd, '.github', 'agents', 'qa-agent.agent.md'),
    compileToCopilotAgent(agentMeta, agentBody),
    '.github/agents/qa-agent.agent.md',
  );

  writeComponentFile(
    join(cwd, '.github', 'copilot-instructions.md'),
    compileToCopilotMd(agentMeta, agentBody),
    '.github/copilot-instructions.md',
  );

  for (const name of allSkills) {
    installComponent(join(rootDir, 'skills', name), join(cwd, '.github', 'skills', name), `.github/skills/${name}/`);
  }

  if (Object.keys(mcpServers).length > 0) {
    writeMcpConfig(join(cwd, '.vscode', 'mcp.json'), mcpServers, 'servers');
    console.log(`    ${icon.add} .vscode/mcp.json ${c.dim}(${Object.keys(mcpServers).join(', ')})${c.reset}`);
  }
}

// ============================================================================
// Main
// ============================================================================

// --- Parse args ---
const args = process.argv.slice(2);
const command = args[0];

if (!command || (command !== 'init' && command !== '--help')) {
  console.log(`${c.bold}qa-agent${c.reset} — Composable QA agent for AI coding assistants`);
  console.log('');
  console.log('Usage:');
  console.log(`  npx github:onetest-ai/qa-agent init          ${c.dim}# Interactive${c.reset}`);
  console.log(`  npx github:onetest-ai/qa-agent init --all     ${c.dim}# Install everything${c.reset}`);
  console.log(`  npx github:onetest-ai/qa-agent init --update  ${c.dim}# Update existing${c.reset}`);
  process.exit(command === '--help' ? 0 : 1);
}

const update = args.includes('--update');
const installAll = args.includes('--all');
const browserVerifyPath = (() => {
  const idx = args.indexOf('--browser-verify');
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : null;
})();

async function main() {
  // Guard: don't install into the qa-agent repo itself
  if (resolve(cwd) === rootDir) {
    console.error(`\n  ${c.red}${c.bold}Error:${c.reset} Cannot install qa-agent into its own repository.`);
    console.error(`  ${c.dim}cd into your target project first, then re-run the installer.${c.reset}\n`);
    process.exit(1);
  }

  // Guard: interactive mode requires a TTY
  if (!installAll && !update && !process.stdin.isTTY) {
    console.error(`\n  ${c.red}${c.bold}Error:${c.reset} Interactive mode requires a terminal (stdin is not a TTY).`);
    console.error(`  ${c.dim}Use --all for non-interactive install, or --update to refresh an existing one.${c.reset}\n`);
    process.exit(1);
  }

  banner();

  // ── Step 1: Prerequisites ──────────────────────────────────────────────

  step('①', 'Prerequisites');

  const hasChrome = checkCommand('google-chrome') || checkCommand('chromium') ||
    existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  const nodeVersion = getCommandOutput('node --version');
  const nodeMajor = (() => { const m = nodeVersion?.match(/^v(\d+)/); return m ? parseInt(m[1]) : 0; })();
  const hasGh = checkCommand('gh');
  const ghAuthed = hasGh ? getCommandOutput('gh auth token') !== null : false;

  console.log(`    ${hasChrome ? icon.ok : icon.fail} Chrome/Chromium ${hasChrome ? '' : c.dim + '(required for browser-verify)' + c.reset}`);
  console.log(`    ${nodeMajor >= 22 ? icon.ok : icon.warn} Node.js ${nodeVersion || 'not found'} ${nodeMajor < 22 ? c.dim + '(22+ required)' + c.reset : ''}`);
  console.log(`    ${hasGh ? icon.ok : icon.skip} gh CLI ${hasGh ? (ghAuthed ? '' : c.dim + '(not authenticated)' + c.reset) : c.dim + '(optional)' + c.reset}`);

  // ── Step 2: Targets ────────────────────────────────────────────────────

  step('②', 'Installation Targets');

  let selectedTargets;

  if (installAll || update) {
    selectedTargets = ['claude'];
    console.log(`    ${icon.ok} Claude Code ${c.dim}(default)${c.reset}`);
  } else {
    selectedTargets = await selectMany('Where to install?', [
      { value: 'claude',   label: 'Claude Code',    desc: '.claude/ — agents, skills, permissions',                      default: true  },
      { value: 'octobots', label: 'Octobots',       desc: 'skills/ + shared/agents/ symlinks → .claude/',               default: false },
      { value: 'cursor',   label: 'Cursor',          desc: '.cursor/agents/ + skills/ + rules/',                         default: false },
      { value: 'windsurf', label: 'Windsurf',        desc: '.windsurf/rules/ + skills/',                                 default: false },
      { value: 'copilot',  label: 'GitHub Copilot',  desc: '.github/agents/ + instructions + .vscode/mcp.json',          default: false },
    ]);

    if (selectedTargets.length === 0) {
      console.log(`\n    ${icon.warn} No targets selected — nothing to install.`);
      closeRL();
      return;
    }
  }

  // ── Step 3: Skills ─────────────────────────────────────────────────────

  step('③', 'QA Skills');

  let selectedSpecialists;
  let selectedIntegrations;

  if (installAll || update) {
    selectedSpecialists = ['qa-accessibility', 'qa-security', 'qa-privacy', 'qa-performance', 'qa-mobile', 'qa-content', 'qa-ux', 'qa-testgen', 'qa-reproduce', 'qa-research'];
    selectedIntegrations = ['qa-onetest', 'qa-github', 'qa-init'];
    console.log(`    ${icon.ok} All specialist + integration skills`);
  } else {
    selectedSpecialists = await selectMany('Specialist skills (QA analysis domains)', [
      { value: 'qa-accessibility', label: 'Accessibility + WCAG',      desc: 'axe-core, WCAG 2.1 AA/AAA',         default: true },
      { value: 'qa-security',      label: 'Security + OWASP',          desc: 'XSS, CSRF, headers, injection',     default: true },
      { value: 'qa-privacy',       label: 'Privacy + GDPR',            desc: 'cookies, trackers, consent',        default: true },
      { value: 'qa-performance',   label: 'Performance + Console',     desc: 'CWV, network, JS errors',           default: true },
      { value: 'qa-mobile',        label: 'Mobile + Responsive',       desc: 'touch targets, viewport, layout',   default: true },
      { value: 'qa-content',       label: 'Content + SEO',             desc: 'copy, meta tags, structured data',  default: true },
      { value: 'qa-ux',            label: 'UI/UX + Page Types',        desc: 'forms, 20 page-type checks',        default: true },
      { value: 'qa-testgen',       label: 'Test Case Generation',      desc: 'smoke, regression, a11y, negative', default: true },
      { value: 'qa-reproduce',    label: 'Bug Reproduction',          desc: 'reproduce, confirm, document bugs', default: true },
      { value: 'qa-research',     label: 'Topic Research',            desc: 'web research for domain knowledge', default: true },
    ]);

    selectedIntegrations = await selectMany('Integration skills (optional connectors)', [
      { value: 'qa-onetest', label: 'OneTest',         desc: 'push findings, pull tests, run management',  default: false },
      { value: 'qa-github',  label: 'GitHub Issues',   desc: 'create issues, verify fixes, sync results',  default: hasGh  },
      { value: 'qa-init',    label: 'Project Scanner', desc: '/qa-init — configure QA for this project',   default: true   },
    ]);
  }

  const allSkills = [...selectedSpecialists, ...selectedIntegrations];

  // ── Step 4: MCP Configuration ──────────────────────────────────────────

  step('④', 'MCP Servers');

  const mcpServers = {};

  const mcpDefs = {
    'playwright':            { command: 'npx', args: ['-y', '@playwright/mcp'] },
    'chrome-devtools':       { command: 'npx', args: ['-y', 'chrome-devtools-mcp'] },
    'accessibility-scanner': { command: 'npx', args: ['-y', 'mcp-accessibility-scanner'] },
    'snyk':                  { command: 'snyk', args: ['mcp', '-t', 'stdio'] },
    'sentry':                { command: 'npx', args: ['-y', '@sentry/mcp-server'] },
    'browserstack':          { command: 'npx', args: ['-y', '@browserstack/mcp-server'] },
    'postman':               { command: 'npx', args: ['-y', '@postman/postman-mcp-server'] },
  };

  if (!installAll) {
    const selectedMcp = await selectMany('Optional tool integrations', [
      { value: 'playwright',            group: 'Browser automation', label: 'Playwright',        desc: 'multi-browser automation via MCP',         default: false },
      { value: 'chrome-devtools',       group: 'Browser automation', label: 'Chrome DevTools',   desc: 'Chrome automation + Lighthouse built-in',   default: false },
      { value: 'accessibility-scanner', group: 'Accessibility',      label: 'axe-core scanner',  desc: 'automated WCAG scanning',                  default: false },
      { value: 'snyk',                  group: 'Security',           label: 'Snyk',              desc: 'SAST, SCA, IaC, container scanning',       default: false },
      { value: 'sentry',               group: 'Error tracking',     label: 'Sentry',            desc: 'correlate findings with production errors', default: false },
      { value: 'browserstack',         group: 'Cross-browser',      label: 'BrowserStack',      desc: 'real device/browser testing',               default: false },
      { value: 'postman',              group: 'API testing',        label: 'Postman',           desc: 'API collections, requests, mock servers',   default: false },
      { value: 'context7',             group: 'Research',           label: 'Context7',          desc: 'library docs lookup for up-to-date API knowledge', default: false },
      { value: 'tavily',               group: 'Research',           label: 'Tavily Web Search', desc: 'web search, extract, crawl for research',   default: false },
      { value: 'github',               group: 'Integrations',       label: 'GitHub',            desc: 'issues, PRs, actions, code search',        default: false },
      { value: 'atlassian',            group: 'Integrations',       label: 'Atlassian Rovo',    desc: 'Jira issues, Confluence pages, Compass',   default: false },
      { value: 'onetest',              group: 'Integrations',       label: 'OneTest',           desc: 'test management, runs, execution',         default: false },
    ]);

    if (selectedMcp.length > 0) {
      // --- Install missing CLIs ---

      if (selectedMcp.includes('snyk') && !checkCommand('snyk')) {
        console.log('');
        const doInstall = await confirm(`    Snyk CLI not found. Install globally?`, true);
        if (doInstall) {
          if (installPackage('snyk', true)) {
            console.log(`    ${icon.dot} Authenticating Snyk (browser will open)...`);
            try { execSync('snyk auth', { stdio: 'inherit', timeout: 120000 }); } catch {
              console.log(`    ${icon.warn} Snyk auth skipped — run ${c.bold}snyk auth${c.reset} later`);
            }
          }
        } else {
          console.log(`    ${c.dim}Run: npm i -g snyk && snyk auth${c.reset}`);
        }
      }

      // --- Validate npx packages ---

      const npxMcps = selectedMcp.filter(k => mcpDefs[k]?.command === 'npx');
      if (npxMcps.length > 0) {
        console.log('');
        console.log(`    ${c.dim}Validating packages...${c.reset}`);
        for (const key of npxMcps) {
          const pkg = mcpDefs[key].args.find(a => !a.startsWith('-'));
          const exists = await packageExists(pkg);
          if (!exists) {
            console.log(`    ${icon.warn} ${pkg} — not found on npm registry`);
          }
        }
      }

      // --- Apply defaults for npx/CLI servers ---

      for (const key of selectedMcp) {
        if (mcpDefs[key]) mcpServers[key] = mcpDefs[key];
      }

      // --- Credential prompts: env-var MCPs (data-driven) ---

      await promptEnvCredentials(selectedMcp, mcpServers, mcpDefs);

      // --- Credential prompts: special MCPs ---

      if (selectedMcp.includes('github')) {
        console.log('');
        console.log(`    ${c.bold}GitHub MCP${c.reset}`);
        const ghToken = await ask(`    GitHub Personal Access Token ${c.dim}(needs repo, read:org scopes)${c.reset}: `);
        if (ghToken.trim()) {
          mcpServers['github'] = {
            type: 'http',
            url: 'https://api.githubcopilot.com/mcp/',
            headers: { Authorization: `Bearer ${ghToken.trim()}` },
          };
        } else {
          console.log(`    ${icon.warn} Token required — add manually to .mcp.json`);
          delete mcpServers['github'];
        }
      }

      if (selectedMcp.includes('atlassian')) {
        console.log('');
        console.log(`    ${c.bold}Atlassian Rovo MCP${c.reset}`);
        const useToken = await confirm(`    Use API token auth? ${c.dim}(No = OAuth browser login)${c.reset}`, false);
        if (useToken) {
          const atlToken = await ask(`    Atlassian API token ${c.dim}(from id.atlassian.com → API tokens)${c.reset}: `);
          const atlEmail = await ask(`    Atlassian account email: `);
          if (atlToken.trim() && atlEmail.trim()) {
            const basic = Buffer.from(`${atlEmail.trim()}:${atlToken.trim()}`).toString('base64');
            mcpServers['atlassian'] = { type: 'http', url: 'https://mcp.atlassian.com/v1/mcp', headers: { Authorization: `Basic ${basic}` } };
          } else {
            console.log(`    ${icon.warn} Email + token required — add manually to .mcp.json`);
            delete mcpServers['atlassian'];
          }
        } else {
          mcpServers['atlassian'] = { type: 'http', url: 'https://mcp.atlassian.com/v1/mcp' };
        }
      }

      if (selectedMcp.includes('context7')) {
        console.log('');
        console.log(`    ${c.bold}Context7 MCP${c.reset}`);
        const apiKey = await ask(`    Context7 API key ${c.dim}(from context7.com → Dashboard → API Keys)${c.reset}: `);
        if (apiKey.trim()) {
          mcpServers['context7'] = { type: 'http', url: 'https://mcp.context7.com/mcp', headers: { CONTEXT7_API_KEY: apiKey.trim() } };
        } else {
          console.log(`    ${icon.warn} API key required — add manually to .mcp.json`);
        }
      }

      if (selectedMcp.includes('tavily')) {
        console.log('');
        console.log(`    ${c.bold}Tavily Web Search MCP${c.reset}`);
        const apiKey = await ask(`    Tavily API key ${c.dim}(from tavily.com → Dashboard → API Keys)${c.reset}: `);
        if (apiKey.trim()) {
          mcpServers['websearch'] = { type: 'http', url: `https://mcp.tavily.com/mcp/?tavilyApiKey=${apiKey.trim()}`, headers: { DEFAULT_PARAMETERS: '{"include_images":true,"search_depth":"basic","max_results":10}' } };
        } else {
          console.log(`    ${icon.warn} API key required — add manually to .mcp.json`);
        }
      }

      if (selectedMcp.includes('onetest')) {
        console.log('');
        console.log(`    ${c.bold}OneTest MCP${c.reset}`);

        const useBrowser = await confirm(
          `    Connect via browser? ${c.dim}(opens tms.onetest.ai to configure automatically)${c.reset}`,
          true,
        );

        if (useBrowser) {
          console.log(`    ${icon.dot} Waiting for browser connection... ${c.dim}(press Ctrl+C to cancel)${c.reset}`);
          const result = await waitForOnetestCallback(120000);

          if (result && result.api_key) {
            const mcpUrl = result.mcp_url || 'https://tms.onetest.ai/mcp/test-management';
            mcpServers['test-management'] = {
              type: 'http',
              url: mcpUrl,
              headers: {
                Authorization: `Bearer ${result.api_key}`,
                'X-Project-Id': result.project_id,
              },
            };
            console.log(`    ${icon.ok} Connected to OneTest project '${result.project_name || result.project_id}'`);
          } else {
            console.log(`    ${icon.warn} Browser connection timed out — falling back to manual setup`);
            await promptOnetestManual(mcpServers);
          }
        } else {
          await promptOnetestManual(mcpServers);
        }
      }
    }
  } else {
    // --all: no MCP configs — just copy .mcp.json.example and show guidance
    const exampleSrc = join(rootDir, 'templates', 'mcp.json.example');
    const exampleDest = join(cwd, '.mcp.json.example');
    if (existsSync(exampleSrc) && !existsSync(exampleDest)) {
      copyFileSync(exampleSrc, exampleDest);
      console.log(`    ${icon.add} .mcp.json.example`);
    }
    console.log('');
    console.log(`    ${c.dim}MCP servers skipped in non-interactive mode.${c.reset}`);
    console.log(`    ${c.dim}To configure, either:${c.reset}`);
    console.log(`    ${c.dim}  1. Run interactive installer: npx github:onetest-ai/qa-agent init${c.reset}`);
    console.log(`    ${c.dim}  2. Copy .mcp.json.example → .mcp.json and fill in credentials${c.reset}`);
  }

  if (Object.keys(mcpServers).length === 0) {
    console.log(`    ${icon.skip} ${c.dim}none configured${c.reset}`);
  }

  // ── Step 5: Install ────────────────────────────────────────────────────

  step('⑤', 'Installing');

  // Parse agent frontmatter once for all targets
  const { meta: agentMeta, body: agentBody } = parseFrontmatter(
    readFileSync(join(rootDir, 'agents', 'qa', 'AGENT.md'), 'utf8'),
  );

  for (const target of selectedTargets) {
    if (selectedTargets.length > 1) {
      console.log(`    ${c.dim}── ${target} ──${c.reset}`);
    }
    if (target === 'claude')   await installClaudeCode(allSkills, mcpServers);
    if (target === 'octobots') await installOctobots(allSkills, mcpServers);
    if (target === 'cursor')   installCursor(allSkills, mcpServers, agentMeta, agentBody);
    if (target === 'windsurf') installWindsurf(allSkills, mcpServers, agentMeta, agentBody);
    if (target === 'copilot')  installCopilot(allSkills, mcpServers, agentMeta, agentBody);
  }

  // Output dirs
  for (const dir of ['reports', 'tests']) {
    const p = join(cwd, dir);
    if (!existsSync(p)) {
      mkdirSync(p, { recursive: true });
      writeFileSync(join(p, '.gitkeep'), '');
      console.log(`    ${icon.add} ${dir}/`);
    }
  }

  // .gitignore
  const gitignorePath = join(cwd, '.gitignore');
  const gitignoreBlock = [
    '',
    '# QA (qa-agent generated output + MCP configs with API keys)',
    'reports/*.html',
    'reports/*.log',
    'reports/*.txt',
    'tests/__pycache__/',
    '.mcp.json',
    '.cursor/mcp.json',
    '.windsurf/mcp.json',
    '.vscode/mcp.json',
    '',
  ].join('\n');

  if (existsSync(gitignorePath)) {
    if (!readFileSync(gitignorePath, 'utf8').includes('qa-agent generated output')) {
      appendFileSync(gitignorePath, gitignoreBlock);
      console.log(`    ${icon.add} .gitignore ${c.dim}(appended)${c.reset}`);
    }
  } else {
    writeFileSync(gitignorePath, gitignoreBlock.trimStart());
    console.log(`    ${icon.add} .gitignore`);
  }

  // GitHub CLI hint
  if (allSkills.includes('qa-github') && selectedTargets.includes('claude') && !installAll) {
    if (!hasGh) {
      console.log(`    ${icon.warn} gh CLI not installed — ${c.dim}https://cli.github.com/${c.reset}`);
    } else if (!ghAuthed) {
      console.log(`    ${icon.warn} gh CLI not authenticated — run ${c.bold}gh auth login${c.reset}`);
    }
  }

  // ── Done ───────────────────────────────────────────────────────────────

  const mcpCount = Object.keys(mcpServers).length;
  console.log('');
  console.log(`  ${c.bold}${c.green}┌─────────────────────────────────────────┐${c.reset}`);
  console.log(`  ${c.bold}${c.green}│${c.reset}  ${icon.ok} ${c.bold}Installation complete${c.reset}                    ${c.bold}${c.green}│${c.reset}`);
  console.log(`  ${c.bold}${c.green}└─────────────────────────────────────────┘${c.reset}`);
  console.log('');
  console.log(`    ${c.bold}Targets${c.reset}  ${selectedTargets.join(', ')}`);
  console.log(`    ${c.bold}Skills${c.reset}   ${allSkills.length} installed`);
  if (mcpCount > 0) {
    console.log(`    ${c.bold}MCPs${c.reset}     ${Object.keys(mcpServers).join(', ')}`);
  }
  console.log('');

  if (selectedTargets.includes('claude') || selectedTargets.includes('octobots')) {
    console.log(`    ${c.bold}Next:${c.reset}`);
    console.log(`    ${c.cyan}$${c.reset} claude`);
    if (allSkills.includes('qa-init')) {
      console.log(`    ${c.dim}>${c.reset} /qa-init              ${c.dim}# onboard to your product${c.reset}`);
    }
    console.log(`    ${c.dim}>${c.reset} audit <url>           ${c.dim}# multi-specialist analysis${c.reset}`);
    console.log(`    ${c.dim}>${c.reset} explore the login     ${c.dim}# exploratory testing${c.reset}`);
  }
  if (selectedTargets.includes('cursor'))   console.log(`    ${c.dim}Restart Cursor — rules active immediately${c.reset}`);
  if (selectedTargets.includes('windsurf')) console.log(`    ${c.dim}Restart Windsurf — rules active immediately${c.reset}`);
  if (selectedTargets.includes('copilot'))  console.log(`    ${c.dim}Copilot picks up instructions automatically${c.reset}`);
  console.log('');

  closeRL();
}

main().catch(err => {
  console.error(`\n  ${icon.fail} ${c.red}${err.message}${c.reset}`);
  process.exit(1);
});
