---
name: qa-github
description: >
  GitHub integration. Push audit findings as issues, pull issues for
  reproduction/verification, sync test results as comments, manage
  project board items. Uses gh CLI — no MCP needed.
user-invocable: true
argument-hint: "[push findings | pull issues | verify | status]"
---

# GitHub Integration

Optional integration with GitHub Issues and Projects.
Uses `gh` CLI — must be authenticated (`gh auth token`).

## Capabilities

| Command | What it does |
|---------|--------------|
| `/qa-github push findings` | Convert audit findings → GitHub issues |
| `/qa-github pull issues` | Fetch issues to reproduce/verify |
| `/qa-github verify` | Re-test a fixed issue, comment result |
| `/qa-github status` | Show open QA issues and project board |

---

## Push: Audit Findings → GitHub Issues

After a QA audit, create GitHub issues from findings.

### Priority → Label Mapping

| Finding | GitHub Label |
|---|---|
| p0 | `priority: critical`, `bug` |
| p1 | `priority: high`, `bug` |
| p2 | `priority: medium`, `bug` |
| p3 | `priority: low`, `improvement` |

### Category → Label Mapping

| Specialist | GitHub Label |
|---|---|
| qa-accessibility | `accessibility` |
| qa-security | `security` |
| qa-privacy | `privacy` |
| qa-performance | `performance` |
| qa-mobile | `mobile` |
| qa-content | `content` |
| qa-ux | `ux` |

### For each finding, create an issue:

```bash
gh issue create \
  --title "{finding.title}" \
  --label "{priority_label},{category_label},qa-agent" \
  --body "$(cat <<'BODY'
## {specialist_icon} {specialist_specialty}

**Priority:** {finding.priority}
**Confidence:** {finding.confidence}/10

### Description
{finding.reasoning}

### Suggested Fix
{finding.suggested_fix}

### Fix Prompt
```
{finding.fix_prompt}
```

### Evidence
- Audit report: `{report_path}`
- Date: {date}

---
*Created by qa-agent audit*
BODY
)"
```

### Batch push workflow:

1. Ensure labels exist (create if missing):
   ```bash
   gh label create "qa-agent" --color "4F7CFF" --description "Found by QA agent" 2>/dev/null
   gh label create "priority: critical" --color "f44336" 2>/dev/null
   gh label create "priority: high" --color "ff9800" 2>/dev/null
   gh label create "priority: medium" --color "9e9e9e" 2>/dev/null
   gh label create "priority: low" --color "2196f3" 2>/dev/null
   gh label create "accessibility" --color "6a1b9a" 2>/dev/null
   gh label create "security" --color "b71c1c" 2>/dev/null
   gh label create "performance" --color "e65100" 2>/dev/null
   gh label create "ux" --color "1565c0" 2>/dev/null
   ```
2. Create issues for p0 and p1 findings (skip p3 unless user asks for all)
3. Optionally add to a project board:
   ```bash
   gh project item-add {PROJECT_NUMBER} --owner {OWNER} --url {ISSUE_URL}
   ```
4. Report: "Created {N} issues. {P0_COUNT} critical, {P1_COUNT} high."

---

## Pull: GitHub Issues → Reproduce/Execute

Fetch QA-related issues for reproduction or test execution.

### Fetch open bugs:
```bash
gh issue list --label "qa-agent" --state open --json number,title,labels,body --limit 50
```

### Fetch by priority:
```bash
gh issue list --label "priority: critical" --state open --json number,title,body
```

### Fetch assigned to me:
```bash
gh issue list --assignee @me --label "bug" --state open --json number,title,body
```

### For each issue:

1. Parse the issue body for reproduction steps
2. Start browser-verify and attempt reproduction
3. Take screenshots at each step
4. Record whether the bug reproduces or not
5. Comment the result back (see Verify section)

---

## Verify: Re-test Fixed Issues

When a developer marks an issue as fixed, verify the fix.

### Find issues ready for verification:
```bash
gh issue list --label "qa-verify" --state open --json number,title,body
```

Or issues recently closed that need verification:
```bash
gh issue list --state closed --label "bug" --json number,title,closedAt --limit 20
```

### Verification workflow:

1. Read the issue: `gh issue view {NUMBER} --json title,body,comments`
2. Extract original reproduction steps from issue body
3. Execute reproduction steps with browser-verify
4. If bug is fixed:
   ```bash
   gh issue comment {NUMBER} --body "$(cat <<'BODY'
   ## Verified Fixed

   Reproduction steps from the original report were re-executed.
   The issue no longer reproduces.

   **Evidence:**
   - Screenshot: verified at {timestamp}
   - Console: no errors
   - Network: all requests successful

   ---
   *Verified by qa-agent*
   BODY
   )"
   gh issue edit {NUMBER} --remove-label "qa-verify" --add-label "verified"
   ```
5. If bug still reproduces:
   ```bash
   gh issue comment {NUMBER} --body "$(cat <<'BODY'
   ## Still Reproduces

   Re-executed original steps. The issue persists.

   **Steps executed:**
   1. {step}
   2. {step}

   **Actual result:** {what_happened}
   **Expected:** {what_should_happen}

   **Evidence:**
   - Screenshot: {path}
   - Console error: {error}

   ---
   *Tested by qa-agent*
   BODY
   )"
   gh issue reopen {NUMBER} 2>/dev/null  # reopen if was closed
   ```

---

## Sync: Link Test Results to Issues

After running tests (from qa-testgen or qa-onetest), comment results on related issues.

```bash
gh issue comment {NUMBER} --body "$(cat <<'BODY'
## Test Results

**Run:** {run_name}
**Date:** {date}
**Result:** {passed|failed}

### Test Cases Executed
| TC | Title | Result |
|---|---|---|
| TC-001 | {title} | Passed |
| TC-002 | {title} | Failed — {reason} |

**Report:** `{report_path}`

---
*Results from qa-agent test run*
BODY
)"
```

---

## Status: Current QA State

### Open QA issues by priority:
```bash
echo "=== P0 Critical ==="
gh issue list --label "priority: critical" --state open --json number,title
echo "=== P1 High ==="
gh issue list --label "priority: high" --state open --json number,title
echo "=== Awaiting Verification ==="
gh issue list --label "qa-verify" --state open --json number,title
```

### QA audit history (from issue labels):
```bash
gh issue list --label "qa-agent" --state all --json number,title,state,createdAt --limit 30
```

### Project board (if configured):
```bash
gh project item-list {PROJECT_NUMBER} --owner {OWNER} --format json --limit 50
```

---

## Exploratory Findings → Issues

For bugs discovered during exploratory testing sessions:

```bash
gh issue create \
  --title "[Exploratory] {finding_title}" \
  --label "bug,exploratory,{priority_label}" \
  --body "$(cat <<'BODY'
## Found During Exploratory Testing

**Charter:** {charter}
**Severity:** {severity}

### Steps to Reproduce
1. {step}
2. {step}
3. {step}

### Expected
{expected}

### Actual
{actual}

### Evidence
- Screenshot: {screenshot_path}
- Console: `{console_error}`
- Network: {network_info}

---
*Discovered during exploratory testing session*
BODY
)"
```
