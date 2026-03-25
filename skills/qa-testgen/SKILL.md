---
name: qa-testgen
description: >
  Test case generation. Produces structured test suites (smoke, regression,
  accessibility, negative) with executable browser-verify CDP stubs.
  Use when asked to "generate test cases", "create tests", or "test scenarios".
user-invocable: false
---

# Test Case Generation

Generate structured test suites for a page or feature.

## Step 1: Understand What to Test

Gather page data using browser-verify (same as the audit workflow Step 0).
Also check if there are findings from a prior bug audit — generated tests
should cover known issues.

Identify the page type and key user flows from the screenshot.

## Step 2: Generate Test Suite

Organize into four suites:

### Smoke Tests (critical path)
Minimum tests that must pass. Typically 3-8 cases covering the primary happy path.

### Regression Tests
Edge cases, boundary values, previously found bugs.
Error states, empty states, validation failures.

### Accessibility Tests
WCAG-focused: keyboard navigation, screen reader flow, color contrast, focus management.

### Negative Tests
Invalid inputs, unauthorized access attempts, boundary violations, network failures.

## Test Case Schema

```
TC-{N}: {Title}
Category: Smoke | Regression | Accessibility | Negative
Priority: High | Medium | Low
Preconditions: {what must be true before the test}
Steps:
  1. {action}
  2. {action}
  3. {action}
Expected Result: {what should happen}
```

For each test case, produce a browser-verify CDP stub:
```bash
node "$SCRIPTS/cdp.mjs" navigate "{url}"
node "$SCRIPTS/cdp.mjs" screenshot --output /tmp/tc-{N}-before.png
node "$SCRIPTS/cdp.mjs" click "{selector}"
node "$SCRIPTS/cdp.mjs" wait-for "{selector}"
node "$SCRIPTS/cdp.mjs" screenshot --output /tmp/tc-{N}-after.png
# verify: {expected element or text}
```

## Step 3: Generate Report

Use the test cases template from `agents/qa/references/html-templates.md`.
Group by suite with suite-level counts.

**Save to:** `reports/{site}-test-cases-{YYYY-MM-DD}.html`

## Step 4: Present in Chat

```
## Test Cases — {target}
{total} test cases across {suite_count} suites.

### Smoke (5 cases)
- TC-01: Homepage loads within 3 seconds [High]
- TC-02: Primary CTA navigates correctly [High]

### Regression (8 cases)
...

### Accessibility (4 cases)
...

### Negative (3 cases)
...
```
