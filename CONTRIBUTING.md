# Contributing to qa-agent

Thanks for your interest in contributing to qa-agent. This document covers setup, conventions, and the pull request process.

qa-agent is a composable QA agent toolkit for AI coding assistants. It ships agent definitions, skill prompts, reference checklists, and an interactive installer -- no build step, no test suite, zero runtime dependencies.

## Development Setup

```bash
git clone https://github.com/onetest-ai/qa-agent
cd qa-agent
```

**Requirements:**

- Node.js 22+ (ES modules)
- Chrome/Chromium (for browser-verify CDP scripts)
- `gh` CLI (optional, for testing qa-github integration)

**Test the installer locally:**

```bash
mkdir /tmp/qa-test && cd /tmp/qa-test
node /path/to/qa-agent/bin/init.mjs init
```

This runs the full interactive installer flow against a temporary directory. Verify that agents, skills, permissions, and MCP configs are written correctly.

**Syntax check:**

```bash
node --check bin/init.mjs
```

There is no build step and no test suite. The installer (`bin/init.mjs`) is a standalone ES module with zero dependencies. Validation is manual: run the installer, inspect the output.

## Adding a New Specialist Skill

Each specialist skill is a self-contained directory under `skills/` with its own SKILL.md and optional reference files.

### 1. Create the skill directory and SKILL.md

Create `skills/qa-<name>/SKILL.md` with YAML frontmatter:

```yaml
---
name: qa-<name>
description: >
  One-line description of what this specialist analyzes.
user-invocable: false
---
```

The body of SKILL.md contains the specialist's methodology: data sources, analysis passes, what to look for, and how to map findings to priorities.

### 2. Add domain references

Place domain-specific checklists or threshold files in `skills/qa-<name>/references/`. Examples from existing skills:

- `skills/qa-accessibility/references/wcag-checklist.md` -- WCAG 2.1 AA/AAA criteria
- `skills/qa-security/references/owasp-checklist.md` -- OWASP Top 10 indicators
- `skills/qa-performance/references/cwv-thresholds.md` -- Core Web Vitals budgets

Reference files should be self-contained and usable without the parent SKILL.md for maximum reusability.

### 3. Register the skill in the specialists index

Add a row to the check-type table in `agents/qa/references/specialists.md`:

```
| <check-type> | qa-<name> | <Domain Label> |
```

This is how the QA agent knows which skill to load for a given check type.

### 4. Add the skill to the installer

In `bin/init.mjs`, add the skill to the specialist selection so users can opt in during interactive installation. The installer copies the skill directory into the target project's skills folder.

### 5. Verify the full flow

Run the installer against a test directory. Confirm the skill is selectable, gets copied, and the agent can route to it.

## Adding a New MCP Server

MCP servers are optional tool integrations configured during installation.

### 1. Define the server in `bin/init.mjs`

Add a server definition object to the `mcpDefs` map. This includes the package name, command, args, and any environment variables.

### 2. Add it to the selection menu

Add an entry to the `mcpItems` array with the appropriate group (Browser Automation, QA Analysis, or Integrations).

### 3. Handle credentials

If the server needs API keys or tokens:

- Add a prompt block that asks during installation, or
- Add an entry in `envMcpCredentials` for environment-variable-based auth

Credential prompts must be non-fatal. If the user presses Enter without providing a value, skip the server gracefully.

### 4. Add the config template

Add the server's configuration to `templates/mcp.json.example` so users can configure it manually without re-running the installer.

### 5. Document it

Update the MCP server tables in `README.md` under the appropriate group.

## Adding a New Installation Target

The installer supports multiple AI coding assistants (Claude Code, Cursor, Windsurf, GitHub Copilot, Octobots). Each target has its own directory structure and format.

### 1. Create an install function

Add an `install<Target>()` function in `bin/init.mjs` that handles the target's specific directory layout and file format.

### 2. Add a target compiler (if needed)

If the target uses a different format than raw SKILL.md (e.g., different frontmatter, different directory structure), add a compiler function that transforms the source files.

### 3. Add it to target selection

Add the new target to the Step 2 target selection menu in the installer.

### 4. Wire it into the install loop

Connect the install function in the Step 5 install loop so it runs when the user selects the target.

### 5. Test the full flow

Run the interactive installer, select the new target, and verify the output directory structure is correct.

## Guidelines and Conventions

### Design principles

- **Skills are self-contained.** Each SKILL.md should work independently. An accessibility audit never loads performance thresholds.
- **Agent is thin.** AGENT.md contains personality and pointers. Methodology lives in shared reference files (`agents/qa/references/`).
- **Integration skills are data bridges.** qa-onetest and qa-github contain no QA logic. They read/write to external systems; analysis stays in specialist skills.
- **No build step.** The repo is distributed as-is via `npx`. No compilation, no bundling, no transpilation.
- **Never modify the target project's CLAUDE.md.** Everything lives in `.claude/agents/` and `.claude/skills/`.

### Finding schema

Every specialist produces findings with this structure:

| Field | Description |
|-------|-------------|
| `title` | Short description of the finding |
| `types[]` | Array of check-type labels (e.g., `["accessibility", "wcag"]`) |
| `priority` | Severity level: p0, p1, p2, or p3 |
| `confidence` | Certainty score from 1 (uncertain) to 10 (definitive) |
| `reasoning` | Evidence and analysis supporting the finding |
| `suggested_fix` | How to resolve the issue |
| `fix_prompt` | A prompt that could be given to an AI assistant to fix the issue |
| `specialist_icon` | Icon for the specialist that found the issue |
| `specialist_specialty` | Label for the specialist domain |

**Priority levels:**

| Priority | Meaning | Color |
|----------|---------|-------|
| p0 | Critical -- blocks UX, security risk, data loss | Red |
| p1 | High -- degrades experience, affects many users | Orange |
| p2 | Medium -- noticeable, workaround exists | Gray |
| p3 | Low -- minor polish, edge case | Blue |

### Frontmatter format

**Agent definitions** (`agents/<name>/AGENT.md`):

```yaml
---
name: <agent-name>
description: >
  What the agent does.
model: sonnet
tools: [Read, Grep, Glob, Bash, Write]
skills:
  - <skill-name>
---
```

**Skill definitions** (`skills/<name>/SKILL.md`):

```yaml
---
name: <skill-name>
description: >
  What the skill analyzes.
user-invocable: false
---
```

### File conventions

- Agent definitions: `agents/<name>/AGENT.md`
- Skill definitions: `skills/<name>/SKILL.md`
- Domain references: `skills/<name>/references/*.md`
- Report output: `reports/{site}-bug-audit-{YYYY-MM-DD}.html`
- Generated tests: `tests/`
- Installer templates: `templates/`

### Installer conventions

- The installer (`bin/init.mjs`) must remain a standalone ES module with zero dependencies.
- MCP credential prompts must be non-fatal (skip gracefully on empty input).
- Settings.json merges must be additive -- never overwrite existing user permissions.
- Test the interactive installer flow end-to-end after any changes to `bin/init.mjs`.

## Pull Request Process

1. **Fork** the repository and create a branch from `main`.
2. **Make your changes.** Follow the conventions described above.
3. **Test locally.** Run the installer against a temporary directory. Verify the syntax check passes (`node --check bin/init.mjs`).
4. **Open a pull request** against `main` at [github.com/onetest-ai/qa-agent](https://github.com/onetest-ai/qa-agent).
5. **Describe what changed and why.** If adding a new skill or MCP server, include a summary of what it covers.
6. **Wait for review.** A maintainer will review your PR. Expect feedback on naming, scope, and consistency with existing skills.

Keep PRs focused. One skill, one MCP server, or one target per PR when possible.

## Reporting Bugs

Open an issue at [github.com/onetest-ai/qa-agent/issues](https://github.com/onetest-ai/qa-agent/issues). Include:

- What you were trying to do
- What happened instead
- Node.js version, OS, and which AI coding assistant you're using
- Installer output or error messages (if applicable)

## Code of Conduct

This project follows a code of conduct to ensure a welcoming environment for all contributors. Be respectful, constructive, and inclusive in all interactions.

## License

By contributing to qa-agent, you agree that your contributions will be licensed under the [Apache-2.0 License](LICENSE).
