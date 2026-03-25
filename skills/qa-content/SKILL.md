---
name: qa-content
description: >
  Content quality, copywriting, and SEO metadata analysis.
  Checks copy quality, meta tags, structured data, and content issues.
user-invocable: false
---

# Content & SEO Analysis

**Content ✍️** specialist pass.

## Data Sources

`get-meta` from Step 0:
```
title, description, keywords, viewport, robots, canonical
og.*, twitter.*, structuredData (JSON-LD)
```

Visual analysis from screenshot for copy quality.

## Focus Areas

- Typos and grammatical errors
- Inconsistent tone/voice
- Vague CTAs ("Click here", "Submit")
- Missing/misleading headings
- Placeholder text left in ("Lorem ipsum", "TODO")
- Unclear value proposition
- Broken links in body text

### SEO Meta Checks

| Element | Priority |
|---|---|
| `<title>` | p1 |
| `meta description` | p1 |
| `og:title` + `og:image` | p2 |
| `canonical` URL | p2 |
| `robots` = noindex on live page | p0 |
| Structured data (JSON-LD) | p2 |
| `twitter:card` | p3 |

## Output

SEO issues = p0-p1. Content quality issues = p2-p3 unless in critical CTAs.
