# Public frontend navigation validation — 2026-09-07

The public frontend was served with `npx serve frontend` on port 3000 and tested in installed headless Chrome through the DevTools protocol. Tests covered direct navigation and real navbar clicks on localhost and LAN (`192.168.56.1`). Cache was disabled while collecting browser evidence.

## Root cause and fix

The navbar `href` values and page-relative asset paths already matched the static directory structure. The unstable behavior came from client-side rendering safeguards that failed closed:

1. `pageTransitions.js` prevented native link navigation, faded the whole document to opacity zero, and navigated later from a timer. An interrupted or restored navigation could leave the document transparent.
2. Inner-page hero content used optional CDN-backed GSAP/ScrollTrigger initialization. If that animation lifecycle stalled, content could remain in an animation state instead of serving as ordinary visible HTML.
3. Global initializers ran as one sequence. A synchronous error in an optional initializer prevented every initializer after it from running.

Navigation now remains native, inner public-page content renders independently of GSAP, and global initializers are isolated so one optional feature cannot prevent the others from starting. Updated query versions force browsers to fetch the repaired modules.

Guest account entry now checks `/api/account/session` before requesting the protected profile. Opening the Account URL while logged out redirects to Login without generating a 401 request.

## Final browser matrix

| Page | URL | HTTP Status | JS Errors | API Errors | Render Status |
| --- | --- | ---: | ---: | ---: | --- |
| Homepage | `/index.html` | 200 | 0 | 0 | PASS |
| Products | `/pages/produits.html` | 200 | 0 | 0 | PASS |
| Categories | `/pages/categories.html` | 200 | 0 | 0 | PASS |
| About | `/pages/a-propos.html` | 200 | 0 | 0 | PASS |
| Contact | `/pages/contact.html` | 200 | 0 | 0 | PASS |
| Product detail | `/pages/produit.html?id=1` | 200 | 0 | 0 | PASS |
| Cart | `/pages/panier.html` | 200 | 0 | 0 | PASS |
| Checkout | `/pages/checkout.html` | 200 | 0 | 0 | PASS |
| Customer login | `/pages/connexion.html` | 200 | 0 | 0 | PASS |
| Registration | `/pages/inscription.html` | 200 | 0 | 0 | PASS |
| Account | `/pages/compte.html` | 200 | 0 | 0 | PASS |

For a logged-out visitor, Account intentionally resolves to `/pages/connexion.html` after a successful 200 session check. The rendered login page was included in the PASS result.

## Canonical navbar targets

- Accueil: `/index.html`
- Produits: `/pages/produits.html`
- Catégories: `/pages/categories.html`
- À propos: `/pages/a-propos.html`
- Contact: `/pages/contact.html`

The source uses `pages/<file>.html` from the root page and `<file>.html` from files already inside `pages/`. Both forms resolve to the canonical targets above. No clean URL is required for normal navigation.

## Failure-state validation

Port 5050 was deliberately blocked in Chrome and the affected pages were loaded again:

- Products retained its heading and displayed unavailable-filter/product feedback.
- Categories retained its heading and displayed a retryable error state.
- About retained its complete static content.
- Contact retained its heading, static contact details, and visible form.

## Changed files

- `frontend/assets/js/modules/pageTransitions.js`
- `frontend/assets/js/main.js`
- `frontend/assets/js/modules/lifestyleMotion.js`
- `frontend/assets/js/pages/account.js`
- `frontend/index.html`
- Public HTML files under `frontend/pages/` that load `main.js`, plus the account pages' `account.js` cache version

## Supporting checks

- Browser navbar and direct-load runs: localhost and LAN, all requested rows PASS.
- `npm run test:browser-completion`: 15/15 PASS, including customer purchase/account and zero browser console/network failures.
- `npm run test:frontend`: PASS for 90 product renders, dynamic localhost/LAN/IPv6 API host resolution, 54 aliases, and 992 local references.
- Asset audit: 286 referenced assets checked, none missing.
- Changed JavaScript syntax and `git diff --check`: PASS.
