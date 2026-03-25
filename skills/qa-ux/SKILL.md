---
name: qa-ux
description: >
  UI/UX, forms, and page-type analysis. Checks general UI patterns,
  form usability, and domain-specific UX for 20+ page types.
user-invocable: false
---

# UI/UX & Page-Type Analysis

Core pass:
- **UI/UX 🎨** — General UI patterns, forms, layout, navigation

Supporting passes (when detected):
- **GenAI 🤖** — AI/chatbot elements
- **Error Messages ⚠️** — Error states and messaging
- **Page-type checks** — domain-specific UX (see `references/page-types.md`)

## UI/UX 🎨 — Focus Areas

- Unclear CTA hierarchy (which button is primary?)
- Inconsistent spacing/alignment
- Illegible typography
- Form fields without labels/placeholders
- No inline validation
- Confusing navigation
- Broken layouts (overlapping, broken grid)
- Missing empty states
- Overwhelming information density
- Unclear affordances (clickable or not?)

### Form Checks

- Labels associated with inputs
- Required fields marked
- Inline error messages
- Success state after submission
- Tab order matches visual order
- Appropriate input types (email, tel, number)

## GenAI 🤖

Only when AI elements detected: chatbot failures, loading states, prompt injection
risks, missing escalation, no AI disclaimer, broken quick-replies.

## Error Messages ⚠️

Only when error states visible: generic messages, exposed stack traces, missing
retry mechanisms, no recovery path.

## Page-Type Checks

When the screenshot matches a specific page type, read `references/page-types.md`
for targeted domain-specific checks.

## Reference Files

- `references/page-types.md` — page-type specific focus areas
