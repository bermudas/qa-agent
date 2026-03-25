---
name: qa-research
description: >
  Topic research and domain knowledge collection. Searches the web, extracts
  key information about a product domain, and writes structured knowledge files
  to the project context. Use when you need to understand a product's domain
  before testing — game mechanics, industry regulations, competitor features,
  user expectations, technical standards, etc.
user-invocable: true
argument-hint: "<topic> [--depth shallow|deep]"
---

# Topic Research

Research a topic in depth and produce structured domain knowledge that makes
the QA agent more effective. The output feeds directly into the project's
QA context so specialist skills can reference real domain facts during analysis.

---

## When to Use

- **Before testing a product you don't know** — "research Fortnite game mechanics"
- **Domain-specific QA** — "research HIPAA compliance requirements"
- **Competitive analysis** — "research how Stripe handles checkout UX"
- **Technical standards** — "research WebRTC connection flow for video calls"
- **User expectations** — "research what users expect from a food delivery app"

---

## Workflow

### Step 1: Plan the Research

Break the topic into 3-7 research questions. Focus on what a QA engineer
needs to know — not general knowledge, but testable facts.

For a game like Fortnite, the questions aren't "what is Fortnite" but:
- What are the core gameplay loops and mechanics?
- What are the key UI flows (lobby → matchmaking → game → results)?
- What are common player pain points and known issue patterns?
- What platform/input combinations must work (controller, touch, KBM)?
- What are the performance expectations (FPS, latency thresholds)?
- What accessibility features exist or are expected?

Write the plan before searching:

```
## Research Plan — {topic}

Questions:
1. {question}
2. {question}
...

Depth: {shallow: 3-5 sources | deep: 10-15 sources}
```

### Step 2: Search and Extract

For each question, search the web and extract relevant information.

```
WebSearch("{topic} {specific question}")
```

For each useful result, fetch the full content:

```
WebFetch("{url}", "Extract information relevant to: {question}")
```

**Source quality priority:**
1. Official documentation, developer blogs, API docs
2. Industry standards bodies (W3C, OWASP, WCAG, ISO)
3. Reputable tech publications and analysis
4. Community wikis with active maintenance (verified against official sources)
5. Forum posts and discussions (for user expectations and pain points)

### Step 3: Take Notes Incrementally

Write findings as you go — don't wait until the end. Save to the research
output directory after each question is answered.

```
research/{topic-slug}/
  notes.md          <- Raw findings, quotes, data points with source URLs
  sources.md        <- All URLs consulted with brief description of each
```

This ensures work isn't lost if the session is interrupted. When resuming,
check for existing files and continue from where you left off.

### Step 4: Synthesize into Domain Knowledge

Compile notes into a structured knowledge file that specialist skills can use.

**Output:** `.claude/agents/qa/research/{topic-slug}.md`

```markdown
# Domain Knowledge — {Topic}

Researched: {date}
Sources: {count} sources consulted
Depth: {shallow|deep}

## Overview
{What this domain/product is, in 2-3 sentences}

## Core Mechanics / Features
{The key things that must work correctly}
- {mechanic/feature}: {what it does, why it matters}
- {mechanic/feature}: {what it does, why it matters}

## Key User Flows
{The critical paths users take}
1. {flow}: {steps}
2. {flow}: {steps}

## Platform / Environment Matrix
{What combinations must be tested}
| Platform | Input | Notes |
|---|---|---|
| {platform} | {input method} | {special considerations} |

## Performance Expectations
{What users expect in terms of speed, responsiveness}
- {metric}: {threshold}

## Common Issues and Pain Points
{Known problems in this domain, from user reports and forums}
- {issue}: {context}

## Accessibility Considerations
{What accessibility features exist or are expected in this domain}

## Regulatory / Compliance
{Any regulations that apply — COPPA, GDPR, HIPAA, PCI-DSS, etc.}

## QA Testing Priorities
{Based on research, what areas deserve the most attention}
1. {area} — {why}
2. {area} — {why}
3. {area} — {why}

## Sources
{Numbered list of all sources with URLs}
```

Adapt the sections to the topic — not every section applies to every domain.
A game needs "Core Mechanics" but not "Regulatory/Compliance" (unless COPPA applies).
A healthcare app needs "Regulatory" but not "Core Mechanics."

### Step 5: Link to Project Context

If `project-context.md` exists, suggest additions based on the research.
If it doesn't exist, note that `/qa-init` should be run to create it.

Print a summary of what was learned and how it affects QA priorities:

```
## Research Complete — {topic}

{count} sources analyzed. Knowledge saved to:
  .claude/agents/qa/research/{topic-slug}.md

Key QA implications:
- {implication 1}
- {implication 2}
- {implication 3}

This knowledge will be used by specialist skills during audits.
```

---

## Depth Levels

| Level | Sources | Time | Use when |
|---|---|---|---|
| **Shallow** | 3-5 | Quick | Familiar domain, need a refresher |
| **Deep** | 10-15 | Thorough | Unknown domain, complex product, regulated industry |

Default to **deep** unless the user specifies otherwise.

---

## Integration with QA Workflow

Research files in `.claude/agents/qa/research/` are available to all specialist
skills. During audits, the methodology's Step 0 (Load Context) picks up
project context including research files.

Specialists can reference domain knowledge to:
- Set appropriate priority levels (a broken core mechanic is p0, a cosmetic issue is p3)
- Understand user expectations (latency thresholds, UX conventions)
- Know what regulatory requirements apply
- Identify platform-specific test scenarios
