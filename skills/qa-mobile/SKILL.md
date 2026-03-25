---
name: qa-mobile
description: >
  Mobile and responsive design analysis. Checks touch targets, viewport
  configuration, responsive layouts, and mobile-specific issues.
user-invocable: false
---

# Mobile & Responsive Analysis

**Mobile 📱** specialist pass.

## Data Collection

```bash
node "$SCRIPTS/cdp.mjs" emulate mobile
node "$SCRIPTS/cdp.mjs" screenshot --output /tmp/audit-mobile.png
node "$SCRIPTS/cdp.mjs" evaluate "JSON.stringify({
  viewport: { w: window.innerWidth, h: window.innerHeight },
  isMobile: window.matchMedia('(max-width: 768px)').matches,
  touchTargets: [...document.querySelectorAll('a, button')]
    .map(el => { const r = el.getBoundingClientRect();
      return { text: el.textContent.trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height), tooSmall: r.width < 44 || r.height < 44 }; })
    .filter(t => t.tooSmall).slice(0, 15)
})"
node "$SCRIPTS/cdp.mjs" emulate desktop   # always restore after
```

## Focus Areas

- Touch targets < 44x44px (WCAG 2.5.5 — p1)
- Horizontal scrolling (p1)
- Text < 16px (p2)
- Missing/misconfigured viewport meta (p1)
- Fixed-width layouts breaking (p1)
- Hover-only interactions (p1)
- Wrong mobile keyboard types (p2)
- Pinch-zoom disabled (p1)
- Content cut off/overlapping (p1)
- No mobile navigation pattern (p2)
- Non-responsive images (p2)
- Unusable modals on small screens (p1)

## Output

Reference element text and dimensions for touch target violations.
Always include mobile screenshot as evidence.
