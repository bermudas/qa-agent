# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Is

qa-agent is a composable QA agent toolkit for AI coding assistants. It installs into user projects via target-specific directories (`.claude/`, `.cursor/`, `.windsurf/`, `.github/`). The repo itself has no build step, no test suite, and no compiled output — it is a distribution of agent definitions, skill prompts, reference checklists, and an interactive installer supporting Claude Code, Cursor, Windsurf, GitHub Copilot, and Octobots.

## Installation & Distribution

```bash
npx github:onetest-ai/qa-agent init          # Interactive installer
npx github:onetest-ai/qa-agent init --all     # Non-interactive, everything
npx github:onetest-ai/qa-agent init --update  # Update existing install
```

The installer (`bin/init.mjs`) is a standalone Node.js ES module script with zero dependencies. It copies agents/skills into the target project, merges permissions into `settings.json` additively, configures optional MCP servers (Playwright, Chrome DevTools, accessibility-scanner, OneTest), and downloads `browser-verify` from GitHub (`arozumenko/browser-verify`). It supports five targets: Claude Code, Cursor, Windsurf, GitHub Copilot, and Octobots.

## Architecture

```
agents/qa/AGENT.md              <- Thin agent: personality + pointers
agents/qa/references/           <- Shared methodology, finding schema, templates
  qa-methodology.md             <- Core QA workflow (audit, reproduce, explore, test, verify)
  specialists.md                <- Check-type -> skill routing table
  html-templates.md             <- Report CSS/HTML (light theme, glass morphism)
  persona-review.md             <- Diverse user persona review
skills/qa-*/SKILL.md            <- Self-contained specialist skills (load on demand)
skills/qa-*/references/         <- Domain checklists (WCAG, OWASP, GDPR, CWV, etc.)
```

**Data flow:** User question -> QA agent (AGENT.md) -> reads qa-methodology.md -> loads relevant specialist skills -> produces findings (standardized schema) -> HTML report + optional GitHub/OneTest sync.

**Key design rules:**
- Agent is thin — methodology lives in shared reference files, not in AGENT.md.
- Skills load on demand — an accessibility audit never loads performance thresholds.
- Integration skills (qa-github, qa-onetest) are pure data bridges with no QA logic.
- Persona perspective (novice, power user, accessibility user, mobile user) is embedded in every specialist, not a separate pass.

## Finding Schema

Every specialist produces findings in this structure:
- `title`, `types[]`, `priority` (p0-p3), `confidence` (1-10)
- `reasoning`, `suggested_fix`, `fix_prompt`
- `specialist_icon`, `specialist_specialty`

Priority levels: p0=critical/red, p1=high/orange, p2=medium/gray, p3=low/blue. Aligned with OneTest severity mapping.

## File Conventions

- Agent definitions: `agents/<name>/AGENT.md` with YAML frontmatter (name, description, model, tools, skills)
- Skill definitions: `skills/<name>/SKILL.md` with YAML frontmatter
- Domain references: `skills/<name>/references/*.md` (checklists, thresholds)
- Reports output to: `reports/{site}-bug-audit-{YYYY-MM-DD}.html`
- Generated tests output to: `tests/`
- Installer templates: `templates/` (settings.json, mcp.json.example, gitignore-additions)

## External Dependencies

- `arozumenko/browser-verify` — CDP browser automation, downloaded by the installer (separate repo, stays under arozumenko)
- This repo lives at `onetest-ai/qa-agent`
- Optional MCP servers: `@playwright/mcp`, `chrome-devtools-mcp`, `mcp-accessibility-scanner`, `snyk` CLI, `@sentry/mcp-server`, `@browserstack/mcp-server`, `@postman/postman-mcp-server`, GitHub HTTP MCP, Atlassian Rovo HTTP MCP, OneTest HTTP MCP

## Requirements

- Node.js 22+ (ES modules, used by installer and browser-verify CDP scripts)
- Chrome/Chromium (headless browser automation via CDP)
- `gh` CLI (optional, for qa-github integration)
- OneTest MCP (optional, for qa-onetest integration)
