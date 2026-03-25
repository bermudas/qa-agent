# OneTest MCP Tools Reference

33 tools available from the `test-management` MCP server.

## Test Cases (9 tools)

| Tool | Description |
|------|-------------|
| `create_test_case` | Create with title, execution_type (manual/automated), test_category (functional/performance/security/accessibility/exploratory), priority (p0-p3), steps, tags, folder_id |
| `get_test_case` | Get by identifier (TC-0001) or UUID. detail: basic/default/full. format: toon/json |
| `update_test_case` | Update any field. Auto-creates version on content change. change_reason for audit |
| `list_test_cases` | Filter by status, execution_type, test_category, folder_id, search. Paginated |
| `search_test_cases` | Multi-criteria: search_text, tags, status, test_type, owner, suite_name |
| `compare_versions` | Diff between two versions of a test case |
| `bulk_move_tests` | Move multiple tests to a folder |
| `bulk_tag_tests` | Add/remove tags from multiple tests |
| `bulk_update_status` | Change status (draft/ready/deprecated) for multiple tests |

## Test Runs (10 tools)

| Tool | Description |
|------|-------------|
| `create_run` | Create manual or exploratory run. Optional identifiers to pre-load test cases |
| `get_run` | Get run details with statistics |
| `start_run` | Transition planned → in_progress (freezes scope) |
| `complete_run` | Mark run as completed |
| `abort_run` | Terminate run early |
| `add_tests_to_run` | Add test cases by identifier |
| `add_tests_from_oql` | Add tests via OQL query |
| `record_test_result` | Record result: status (passed/failed/blocked/skipped), step_results, failure_reason, defect_links |
| `record_exploratory_result` | Record ad-hoc finding without pre-existing test case |
| `get_my_execution_queue` | Get executions assigned to current user |
| `list_runs` | List runs by source (manual/automated), status, paginated |

## Test Suites (5 tools)

| Tool | Description |
|------|-------------|
| `list_test_suites` | List all suites with hierarchy |
| `create_test_suite` | Create suite with name, description, parent |
| `add_tests_to_suite` | Add test cases to suite |
| `remove_test_from_suite` | Remove test from suite |
| `delete_test_suite` | Delete suite |

## Analytics (4 tools)

| Tool | Description |
|------|-------------|
| `get_run_analytics` | Pass/fail rates, completion %, duration, failure breakdown |
| `get_run_items` | List executions in run (supports hierarchical drilling) |
| `get_run_item_details` | Single execution: status, failure, step results, defects |
| `get_run_item_logs` | Execution logs and attachments |

## Queries (4 tools)

| Tool | Description |
|------|-------------|
| `create_saved_query` | Save query with filters for reuse |
| `execute_saved_query` | Run saved query |
| `list_saved_queries` | List all saved queries |
| `list_tags` | List all tags in product |

## Failure Reasons

When recording failed results, use these categories:
- `Bug in Application`
- `Test Data Issue`
- `Environment Issue`
- `Test Needs Update`
- `Blocked by Other`
- `Other`

## Test Case Status Lifecycle

`draft` → `ready` → `deprecated`

## Run Status Lifecycle

`planned` → `in_progress` → `completed` or `aborted`

## Execution Status Values

`passed` | `failed` | `blocked` | `skipped` | `not_run` | `in_progress`
