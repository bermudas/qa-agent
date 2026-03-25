---
name: qa-security
description: >
  Security and OWASP analysis. Reviews for XSS, CSRF, injection risks,
  missing security headers, and exposed data.
user-invocable: false
---

# Security & OWASP Analysis

**Security 🔒** specialist pass.

## Data Sources

**Visual + DOM analysis:**
- Input fields without visible validation
- URLs containing sensitive parameters
- Forms without CSRF tokens
- Mixed HTTP/HTTPS content
- Clickjacking risk (missing X-Frame-Options)

**Network data** from Step 0:
- `get-network --status error` for failed security-related requests
- `get-meta` for security-relevant meta tags

## Focus Areas

Look for:
- XSS vectors in forms/URLs (unescaped user input rendering)
- CSRF vulnerabilities (forms without tokens)
- Insecure HTTP resources on HTTPS pages (mixed content)
- Exposed sensitive data in URLs (tokens, passwords, PII)
- Weak password policies (no length/complexity requirements)
- Missing security headers (CSP, X-Frame-Options, HSTS)
- Clickjacking risks (pages embeddable in iframes)
- Open redirects (redirect parameters in URLs)
- Input validation gaps
- Exposed API keys or tokens in page source/network

## OWASP Top 10 Quick Check

See `references/owasp-checklist.md` for detailed criteria.

| OWASP | What to look for |
|---|---|
| A01 Broken Access | Direct object references, missing auth checks |
| A02 Crypto Failures | HTTP, sensitive data in localStorage |
| A03 Injection | Unparameterized inputs, reflected URL params |
| A05 Misconfiguration | Verbose error pages, default credentials |
| A07 Auth Failures | No rate limiting, weak password policy |

## Output

Security findings default to p0-p1 unless informational (p3).

## Reference Files

- `references/owasp-checklist.md` — OWASP Top 10 browser-visible indicators
