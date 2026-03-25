---
name: qa-privacy
description: >
  Privacy, cookie consent, and GDPR analysis. Audits cookies, trackers,
  storage, consent banners, and GDPR compliance.
user-invocable: false
---

# Privacy & GDPR Analysis

Two analysis passes:
- **Privacy 🍪** — Cookie consent, trackers, storage
- **GDPR 🇪🇺** — GDPR compliance

## Data Sources

**Primary — from Step 0** (no MCP can provide this):
```
get-cookies:   name, value, domain, httpOnly, secure, expires per cookie
get-storage:   localStorage keys/values, sessionStorage keys/values
```

**Tracker enumeration** (run these):
```bash
node "$SCRIPTS/cdp.mjs" evaluate "JSON.stringify({
  googleAnalytics: !!(window.ga || window.gtag || window.dataLayer),
  metaPixel: !!(window.fbq || window._fbq),
  hotjar: !!window.hj,
  intercom: !!window.Intercom,
  segment: !!window.analytics,
  mixpanel: !!window.mixpanel
})"
```

**Cookie banner detection:**
```bash
node "$SCRIPTS/cdp.mjs" evaluate "JSON.stringify({
  hasCookieBanner: !!document.querySelector('[class*=cookie],[class*=consent],[id*=cookie],[id*=consent],[class*=gdpr],[id*=gdpr]'),
  hasAcceptButton: !!document.querySelector('[class*=cookie] button,[class*=consent] button,button[id*=accept i],button[class*=accept i]')
})"
```

**Third-party scripts:**
```bash
node "$SCRIPTS/cdp.mjs" evaluate "JSON.stringify((() => {
  const host = location.hostname;
  return [...document.querySelectorAll('script[src]')].map(s => s.src).filter(src => !src.includes(host));
})()"
```

## Privacy 🍪 — Focus Areas

Look for:
- Missing cookie consent banner
- Tracking scripts loading BEFORE consent
- Unclear data collection disclosures
- Missing privacy policy link
- Third-party scripts without notice
- Sensitive data in localStorage (tokens, PII)
- Analytics firing without consent
- Cookies missing `httpOnly` or `secure` flags

## GDPR 🇪🇺 — Focus Areas

Look for:
- No explicit consent before tracking
- Bundled consent without granularity
- No right-to-withdraw mechanism
- Missing data retention disclosures
- Pre-ticked consent boxes
- Unclear privacy notices

See `references/gdpr-checklist.md` for detailed criteria.

## Output

Tracking-before-consent or sensitive data exposure = p0-p1.

## Reference Files

- `references/gdpr-checklist.md` — GDPR compliance checks
