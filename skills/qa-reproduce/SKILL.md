---
name: qa-reproduce
description: >
  Bug reproduction specialist. Transforms vague bug reports into precise,
  reproducible steps with evidence. Use when a bug report needs reproduction,
  confirmation, or verification. Reproduction and documentation only — does
  not fix code.
user-invocable: false
---

# Bug Reproduction

Transform vague bug reports into precise, reproducible documentation with evidence.

**Reproduction and documentation only** — do not fix code, create PRs, or make
architectural decisions.

---

## Phase 1: Issue Intake

Read the bug report. Assess complexity:

| Report quality | Approach |
|---|---|
| **Clear steps provided** | Follow them exactly |
| **Partial steps** | Fill in gaps systematically |
| **No steps / vague** | Explore the feature area |
| **Intermittent** | Multiple attempts with timing variance |

Extract: expected behavior, actual behavior, environment, any error messages.

If working from a GitHub issue:
```bash
gh issue view <NUMBER> --json title,body,comments
gh issue comment <NUMBER> --body "Reproduction attempt started — reading the report and setting up."
```

## Phase 2: Environment Setup

Identify what you need before attempting reproduction:

- Target URL / endpoint / page
- Authentication (user role, credentials)
- Prerequisite data or state
- Browser / device requirements
- Specific sequence or timing

Check `project-context.md` for environments, test accounts, and known fragile areas.

## Phase 3: Reproduction Attempts

### For UI Issues — browser-verify CDP

```bash
bash "$SCRIPTS/chrome-launcher.sh" start --headless

node "$SCRIPTS/cdp.mjs" navigate "<url>"
node "$SCRIPTS/cdp.mjs" screenshot --output /tmp/repro-before.png

# Follow reported steps
node "$SCRIPTS/cdp.mjs" click "<selector>"
node "$SCRIPTS/cdp.mjs" type "<selector>" "<input>"
node "$SCRIPTS/cdp.mjs" screenshot --output /tmp/repro-after.png

# Collect evidence
node "$SCRIPTS/cdp.mjs" get-console
node "$SCRIPTS/cdp.mjs" get-network --status error
```

Screenshot before and after every interaction. Check console after each action.

### For API Issues — curl

```bash
curl -s -X POST http://localhost:PORT/api/endpoint \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"field": "value"}' \
  -w "\nHTTP %{http_code}\n"
```

### For Intermittent Issues

- Run the reproduction 5-10 times
- Vary timing between steps
- Try different data values
- Test under load if relevant
- Document the success/failure rate (e.g. "3/10 attempts")

## Phase 4: Evidence Collection

Gather technical clues regardless of outcome:

| Evidence | How |
|---|---|
| Console errors | `get-console` — exact messages and stack traces |
| Network failures | `get-network --status error` — status codes, URLs |
| Visual state | Screenshots — before, during, after |
| Behavioral patterns | When it works vs when it doesn't |
| Data patterns | Specific inputs that trigger vs safe inputs |
| Timing | Does speed of interaction matter? |

## Phase 5: Confirmation Gate

Classify the reproduction result:

### CONFIRMED

Issue reproduces reliably. Document:

```
## Reproduction Status: CONFIRMED

**Reproduction Rate:** X/Y attempts
**Environment:** browser/OS, URL, auth

### Steps to Reproduce
1. [Precise step]
2. [Precise step]
3. [Precise step]

### Expected Result
[What should happen]

### Actual Result
[What happens instead]

### Evidence
- Screenshot: [path]
- Console error: [exact error]
- Network: [status + URL]

### Technical Hints
- Suspected area: [file/component]
- Trigger condition: [specific input/state/timing]
```

### CANNOT REPRODUCE

Tried multiple approaches, issue doesn't occur:

```
## Reproduction Status: CANNOT REPRODUCE

**Attempts:** X
**What Was Tried:**
1. [Approach — result]
2. [Approach — result]

**Information Needed:**
- [Specific question]
- [Environment detail missing]
```

### PARTIALLY CONFIRMED

Reproduces inconsistently:

```
## Reproduction Status: PARTIALLY CONFIRMED

**Reproduction Rate:** 2/10 attempts (20%)
**Conditions:** Only fails when [specific condition]
```

## Post-Reproduction

After confirming, offer next steps:
- **Run specialist audit** on the affected page to find related issues
- **Generate test cases** covering the reproduction steps
- **Create GitHub issue** if working from a user report (not an existing ticket)

If working from a GitHub issue, post the full reproduction report as a comment:
```bash
gh issue comment <NUMBER> --body "<reproduction report>"
```

Always stop the browser when done:
```bash
bash "$SCRIPTS/chrome-launcher.sh" stop
```
