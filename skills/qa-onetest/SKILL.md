---
name: qa-onetest
description: >
  OneTest integration. Push audit findings as test cases, record test execution
  results, pull test cases for execution, manage test runs. Use when the user
  mentions OneTest, wants to sync findings, or execute test runs from OneTest.
  Requires OneTest MCP server configured.
user-invocable: true
argument-hint: "[push findings | pull tests | run | status]"
---

# OneTest Integration

Optional integration with [OneTest](https://onetest.ai) test management platform.
Uses OneTest MCP tools — requires the `test-management` MCP server configured.

**Check availability:** If MCP tools like `create_test_case`, `list_test_cases`,
`create_run` are not available, tell the user to configure the OneTest MCP server:

```json
{
  "mcpServers": {
    "test-management": {
      "type": "http",
      "url": "https://tms.onetest.ai/mcp/test-management",
      "headers": {
        "Authorization": "Bearer <YOUR_OCTO_API_KEY>",
        "X-Project-Id": "<YOUR_PROJECT_ID>"
      }
    }
  }
}
```

Get the API key from **tms.onetest.ai → Settings → API Keys** (or run `npx github:onetest-ai/qa-agent init` and choose "Connect via browser" for automatic setup). Add this block
to `.mcp.json` in the project root, then restart Claude Code.

## Capabilities

| Command | What it does |
|---------|--------------|
| `/qa-onetest push findings` | Convert audit findings → OneTest test cases |
| `/qa-onetest pull tests` | Fetch test cases from OneTest for execution |
| `/qa-onetest run` | Execute a test run from OneTest |
| `/qa-onetest status` | Show current runs and execution queue |

---

## Push: Audit Findings → OneTest Test Cases

After a QA audit, convert findings into OneTest test cases.

### Priority Mapping

| QA Finding | OneTest |
|---|---|
| p0 | p0 |
| p1 | p1 |
| p2 | p2 |
| p3 | p3 |

### Category Mapping

| QA Specialist | OneTest test_category |
|---|---|
| qa-accessibility | accessibility |
| qa-security | security |
| qa-performance | performance |
| qa-ux, qa-mobile, qa-content | functional |
| qa-privacy | security |
| exploratory findings | exploratory |

### For each finding, create a test case:

```
create_test_case(
  title: "{finding.title}",
  description: "{finding.reasoning}",
  execution_type: "manual",
  test_category: "{mapped_category}",
  priority: "{finding.priority}",
  preconditions: "Navigate to {target_url}",
  steps: [
    { step_number: 1, action: "Observe: {finding.reasoning}", expected_result: "Issue should not be present" },
    { step_number: 2, action: "Apply fix: {finding.suggested_fix}", expected_result: "Issue resolved" },
    { step_number: 3, action: "Verify fix", expected_result: "No regression" }
  ],
  tags: ["{specialist_specialty}", "qa-agent"]
)
```

### Batch push workflow:

1. Collect all findings from the audit
2. Create test cases for p0 and p1 findings (skip p3 unless user asks for all)
3. Optionally create a test suite: `create_test_suite(name: "QA Audit — {site} — {date}")`
4. Add created test cases to the suite: `add_tests_to_suite(suite_name: ..., identifiers: [...])`
5. Report: "Created {N} test cases in OneTest. Suite: {suite_name}"

---

## Pull: OneTest Test Cases → Execute

Fetch test cases from OneTest and execute them using browser-verify.

### Fetch test cases:

```
list_test_cases(
  status: "ready",
  execution_type: "manual",
  test_category: "functional"
)
```

Or by suite:
```
list_test_cases(folder_id: "{suite_id}")
```

Or by search:
```
search_test_cases(search_text: "login", status: "ready")
```

### For each test case:

1. Read with `get_test_case(identifier: "TC-{N}", detail: "full")`
2. Parse steps: each step has `action` and `expected_result`
3. Execute using browser-verify CDP:
   - Interpret action descriptions as CDP commands
   - Take screenshots before/after each step
   - Check console after each step
4. Record result back to OneTest (see Run section)

---

## Run: Execute a OneTest Test Run

### Start a new run:

```
create_run(
  name: "QA Run — {date}",
  description: "Automated execution via qa-agent",
  identifiers: ["TC-001", "TC-002", ...]
)
```

Then start it:
```
start_run(run_id: "{run_id}")
```

### Execute each test:

For each execution in the run:

1. Get execution details from the run
2. Read the test case steps
3. Execute using browser-verify:
   ```bash
   bash "$SCRIPTS/chrome-launcher.sh" start --headless
   node "$SCRIPTS/cdp.mjs" navigate "{precondition_url}"
   # For each step: execute action, screenshot, verify expected
   bash "$SCRIPTS/chrome-launcher.sh" stop
   ```
4. Record result:
   ```
   record_test_result(
     execution_id: "{exec_id}",
     status: "passed" | "failed" | "blocked",
     step_results: [
       { step_number: 1, status: "passed", actual_result: "..." },
       { step_number: 2, status: "failed", actual_result: "Expected X but got Y" }
     ],
     failure_reason: "Bug in Application" | "Test Data Issue" | "Environment Issue",
     defect_links: ["{github_issue_url}"]
   )
   ```

### Record exploratory findings:

For findings discovered during exploratory testing that don't have a pre-existing test case:

```
record_exploratory_result(
  run_id: "{run_id}",
  name: "{finding_title}",
  status: "failed",
  steps: [
    { action: "Navigate to ...", expected_result: "...", actual_result: "..." }
  ],
  notes: "{reasoning}",
  failure_details: { reason: "Bug in Application", description: "{details}" }
)
```

### Complete the run:

```
complete_run(run_id: "{run_id}")
```

### Get analytics:

```
get_run_analytics(run_id: "{run_id}")
```

---

## Status: Check Current State

### My execution queue:
```
get_my_execution_queue()
```

### List active runs:
```
list_runs(status: "in_progress")
```

### Run details:
```
get_run(run_id: "{run_id}")
```

---

## Multi-Browser Execution

For running multiple non-conflicting tests in parallel, use separate Chrome
instances on different ports:

```bash
# Browser 1 (default port 9222)
CDP_PORT=9222 bash "$SCRIPTS/chrome-launcher.sh" start --headless
# Browser 2
CDP_PORT=9223 bash "$SCRIPTS/chrome-launcher.sh" start --headless

# Execute test on browser 1
CDP_PORT=9222 node "$SCRIPTS/cdp.mjs" navigate "http://localhost:3000/login"
# Execute test on browser 2
CDP_PORT=9223 node "$SCRIPTS/cdp.mjs" navigate "http://localhost:3000/signup"

# Stop both
CDP_PORT=9222 bash "$SCRIPTS/chrome-launcher.sh" stop
CDP_PORT=9223 bash "$SCRIPTS/chrome-launcher.sh" stop
```

Tests are non-conflicting when they target different URLs or don't share state
(e.g., separate user sessions).

---

## MCP Tools Reference

See `references/onetest-mcp-tools.md` for the complete list of 33 MCP tools
available from the OneTest test-management service.
