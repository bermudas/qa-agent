---
name: qa-accessibility
description: >
  Accessibility and WCAG compliance analysis. Uses axe-core results from
  browser-verify and visual analysis for issues automated tools miss.
user-invocable: false
---

# Accessibility & WCAG Analysis

Two analysis passes:
- **Accessibility ♿** — General a11y, user experience impact
- **WCAG Compliance 📋** — Technical WCAG 2.1 AA/AAA criteria

## Data Sources

**Primary — axe-core results** from `inject-axe` (collected in Step 0):
```
violations[].impact → priority mapping:
  critical → 9, serious → 7, moderate → 5, minor → 2
```
Each violation has `id`, `description`, `helpUrl`, `nodes[].html`, `nodes[].failureSummary`.

Attribute to **Accessibility ♿** (UX-focused: cognitive load, navigation clarity)
or **WCAG 📋** (technical: contrast ratios, ARIA roles).

**MCP enhancement** (if Accessibility Scanner available):
```
scan_page(url, tags=["wcag2a", "wcag2aa", "wcag21aa", "best-practice"])
audit_keyboard(url)
```
Merge with axe results — deduplicate by violation `id`.

**Visual analysis** — for issues axe cannot catch:
- Cognitive load and layout clarity
- Focus visibility (is focus ring visible?)
- Reading order vs visual order
- Motion/animation triggering vestibular issues
- Empty interactive elements with no accessible name

## Accessibility ♿ — Focus Areas

Look for: missing alt text, unlabeled form controls, poor color contrast, keyboard
navigation issues, missing ARIA roles, focus order problems, skip navigation,
screen reader compatibility, interactive elements without accessible names,
missing form error announcements.

## WCAG 📋 — Criteria

See `references/wcag-checklist.md` for full criteria:
- Contrast ratios below 4.5:1 (AA) or 7:1 (AAA)
- Missing text alternatives (1.1.1)
- Keyboard traps (2.1.2)
- Time limits without controls (2.2.1)
- No bypass blocks (2.4.1)
- Focus not visible (2.4.7)
- Language not specified (3.1.1)
- Error identification missing (3.3.1)
- Name/role/value violations (4.1.2)

## Output

Produce findings using the standard finding schema. Each finding must reference
specific evidence: axe violation ID, screenshot coordinates, or ARIA tree element.

## Reference Files

- `references/wcag-checklist.md` — WCAG 2.1 success criteria with priority mapping
