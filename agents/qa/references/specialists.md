# Specialist Skills Index

Maps check types to specialist skills. Use this to determine which specialist
skill files to load for a given audit.

## Check-Type → Skill Mapping

| Check Type | Skill to Load | Domain |
|---|---|---|
| accessibility | qa-accessibility | Accessibility ♿ |
| wcag | qa-accessibility | WCAG Compliance 📋 |
| security | qa-security | Security 🔒 |
| owasp | qa-security | OWASP 🔒 |
| privacy | qa-privacy | Privacy 🍪 |
| cookie-consent | qa-privacy | Cookie Consent 🍪 |
| gdpr | qa-privacy | GDPR 🇪🇺 |
| networking | qa-performance | Networking 📡 |
| performance | qa-performance | Performance 📡 |
| console-logs | qa-performance | Console 🖥️ |
| javascript | qa-performance | JavaScript ⚡ |
| mobile | qa-mobile | Mobile 📱 |
| content | qa-content | Content ✍️ |
| ui-ux | qa-ux | UI/UX 🎨 |
| forms | qa-ux | Forms 🎨 |
| genai | qa-ux | GenAI 🤖 |
| error-messages | qa-ux | Error Messages ⚠️ |
| All page-type checks | qa-ux | Page-type UX |
| bug-reproduction | qa-reproduce | Bug Reproduction 🔍 |
| test-generation | qa-testgen | Test Generation 🧪 |

## Page-Type Checks (in qa-ux)

| Check Type | Domain |
|---|---|
| landing | Landing Pages 🚀 |
| homepage | Homepage 🏠 |
| pricing | Pricing 💰 |
| about | About ℹ️ |
| contact | Contact 📬 |
| signup | Signup 📝 |
| checkout | Checkout 💳 |
| shopping-cart | Shopping Cart 🛒 |
| product-details | Product Details 🛍️ |
| product-catalog | Product Catalog 📦 |
| search-box | Search 🔍 |
| search-results | Search Results 📊 |
| news | News 📰 |
| video | Video 🎥 |
| ai-chatbots | AI Chatbots 💬 |
| social-profiles | Social Profiles 👤 |
| social-feed | Social Feed 📱 |
| system-errors | System Errors 🔴 |
| legal | Legal ⚖️ |
| careers | Careers ⚠️ |

## Default Checks by Input Type

### URL / Web Page (always run)
- security → qa-security
- privacy → qa-privacy
- accessibility → qa-accessibility
- content → qa-content
- networking → qa-performance

### URL / Web Page (conditionally based on screenshot)
- ui-ux, forms → qa-ux
- mobile → qa-mobile
- Page-type checks → qa-ux (see page-types reference)
- gdpr → qa-privacy
- owasp → qa-security
- wcag → qa-accessibility

### Code Snippets (always run)
- security → qa-security
- javascript → qa-performance
- genai → qa-ux
- accessibility (HTML/JSX) → qa-accessibility
- ui-ux (HTML/CSS) → qa-ux
