---
name: qa-performance
description: >
  Performance, networking, console, and JavaScript analysis.
  Checks Core Web Vitals, network issues, console errors, and JS problems.
user-invocable: false
---

# Performance, Network & Console Analysis

Three analysis passes:
- **Performance 📡** — Core Web Vitals, load times, resource sizes
- **Console 🖥️** — Runtime errors, warnings, CSP violations
- **JavaScript ⚡** — Async issues, memory leaks, deprecated APIs

## Data Sources

**Performance** uses `get-performance` and `get-network` from Step 0:
```
timing.loadComplete, timing.firstByte
coreWebVitals.lcp, coreWebVitals.cls
resources.top20Slowest
get-network --status error → 4xx/5xx requests
```

**Console** uses `get-console` from Step 0.

**Additional** (run if needed):
```bash
node "$SCRIPTS/cdp.mjs" get-network --type xhr
node "$SCRIPTS/cdp.mjs" get-network --type script
```

## Performance 📡 — Thresholds

See `references/cwv-thresholds.md` for complete thresholds.

| Metric | Good | Poor | Priority |
|---|---|---|---|
| LCP | < 2500ms | > 4000ms | p0 |
| CLS | < 0.1 | > 0.25 | p1 |
| TTFB | < 800ms | > 1800ms | p1 |
| Total load | < 1500ms | > 5000ms | p0 |

Look for: slow resources, oversized images, waterfall bottlenecks, missing caching,
CORS errors, render-blocking scripts, broken resource URLs.

## Console 🖥️ — Focus Areas

Look for: JS errors, deprecated API warnings, CSP violations, failed resource loads,
unhandled rejections, compatibility warnings.

Priority: console.error = p1, console.warn = p2, deprecated API = p3.

## JavaScript ⚡ — Focus Areas

Look for: uncaught promise rejections, missing error handlers, blocking operations,
memory leaks, race conditions, deprecated APIs, failed dynamic imports.

## Output

Any 4xx/5xx = p1. Console errors = p1. Poor CWV = p0-p1.

## Reference Files

- `references/cwv-thresholds.md` — Core Web Vitals and performance thresholds
