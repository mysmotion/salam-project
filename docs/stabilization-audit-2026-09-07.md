# Salam Vision stabilization audit — 7 September 2026

The stabilization changes are implemented and the checks below pass. A fresh local headless-Chrome walkthrough now covers desktop, tablet and mobile rendering, console/Network failures, customer authentication and purchase, and the protected admin flow. The computer-use provider exposed no interactive browser surface, so the project’s existing Chrome DevTools audit harness supplied the browser evidence instead.

## Scoring and comparison

The user supplied the previous score (**78%**) and formula: COMPLETE = 1; PARTIAL = 0.5; MISSING = 0; BROKEN = 0. Every feature has equal weight. Overall and area percentages are rounded to the nearest whole number; the overall uses all feature rows, not an average of rounded area percentages.

The previous detailed feature table was not available in the repository. The inventory below reconstructs the requested areas from the current task and documented project functionality. **The formula is identical, but an identical feature denominator cannot be established. The percentage-point comparison is therefore provisional, not a verified like-for-like increase.** Additional out-of-scope capabilities are explicitly listed as new audit items and excluded from the main score.

## Evidence

- `npm run test:stabilization`: **514 passing checks**, real configured MySQL and the current Express app on a temporary loopback port; frontend served by the actual cached `serve` executable on port 3000. Checks include Helmet headers, **84 HTML/legacy route variants**, 90 SQL-backed product detail responses, 90 image responses, cart validation for all products, all 90 products in a real test order, admin order visibility, catalog CRUD, contact processing, order lifecycle, invalid filters, authorization, CORS, and price-change transaction rollback.
- `npm run test:accounts`: **58 passing HTTP checks**, registration/login, bcrypt verification, cookie attributes, profile, order ownership/address snapshots, guest checkout, admin login and role separation, customer inbox/read state, customer/admin logout revocation, and both login rate limiters.
- `npm run test:frontend`: all **90 real product cards and cart operations**, SQL-ID link generation, stock/quantity limits, localhost/LAN/IPv6 API-base resolution, **54 compatibility aliases** retaining query/hash in execution of the actual redirect script, and **992 existing local HTML/CSS/JS references**. This is a Node module test with minimal storage/window stubs, not a browser rendering test.
- `npm run verify:catalog`: **90 products**, 10 categories, 8 brands, zero broken product images, placeholders, duplicate names/descriptions, missing descriptions/specifications, or generic names.
- Browser route sweep: **84/84 page/viewport checks**, zero horizontal overflow, broken images, visible loaders, console exceptions or unexpected HTTP failures across 1440px, 820px and 390px viewports.
- Browser interaction suite: **22/22 checks** for search, filtering, product detail, add-to-cart, quantity changes, cart/checkout validation, admin data/CRUD controls, and mobile navigation.
- `npm run test:browser-completion`: **15/15 checks** on both localhost and `192.168.56.1`: registration/login/logout, guest/member account menu, profile/history, complete product purchase, admin order visibility, client edit, settings save, session revocation, and zero console/Network failures. Fresh screenshots and [machine-readable results](browser-completion-results.json) are retained; all test fixtures were removed.
- Backup/restore drill: a 101,720-byte transactional dump was restored to a separate temporary database; counts matched for 90 products, 10 categories, 8 brands and settings. The temporary database and sensitive dump were removed. See [results](backup-restore-results.json).
- Machine-readable route and per-product results: [stabilization-results.json](stabilization-results.json). It records successful HTTP status, SQL ID, price, stock, cart result, and checkout coverage.
- Test orders, customers, temporary catalog/contact fixtures are removed, with purchased stock restored. Auto-increment sequences can advance. Tests must run on the development/demo database, without simultaneous catalog/stock edits.

`COMPLETE` below means the stated feature was established at the scope of its evidence. It does not imply visual verification or production certification.

## Feature matrix

| Area | Feature | Status | Score | Evidence | Remaining issue |
| --- | --- | --- | ---: | --- | --- |
| Customer frontend | Accueil route and data | COMPLETE | 1 | index.html HTTP; products/categories API; bounded home catalog request | — |
| Customer frontend | Produits route | COMPLETE | 1 | HTML plus clean/trailing-slash aliases HTTP 200 | — |
| Customer frontend | Catégories route | COMPLETE | 1 | HTML/aliases HTTP 200; categories API | — |
| Customer frontend | À propos route | COMPLETE | 1 | HTML/aliases HTTP 200; local references | — |
| Customer frontend | Contact route and submission | COMPLETE | 1 | HTML/aliases; real test submission and admin processing | — |
| Customer frontend | Brands, FAQ, terms and privacy pages | COMPLETE | 1 | All HTML/aliases and local references checked | — |
| Customer frontend | Internal navigation and static assets | COMPLETE | 1 | 992 local references; SQL-ID cards; browser-tested customer/admin links | — |
| Catalog | Retained SQL catalog integrity | COMPLETE | 1 | 90 rows; catalog verifier | — |
| Catalog | Listing, filtering and pagination | COMPLETE | 1 | API queries; malformed query rejection; stale response guard | — |
| Catalog | SQL-ID product detail | COMPLETE | 1 | 90 ID endpoints and 90 generated product links | — |
| Catalog | Product images | COMPLETE | 1 | 90 image HTTP 200 responses with image MIME type | — |
| Catalog | Prices and stock | COMPLETE | 1 | API compared with SQL; cart final prices verified | — |
| Catalog | Related products and stale references | COMPLETE | 1 | Related IDs belong to retained set; deleted cart ID rejected | — |
| Cart/checkout | Add, update, persist and remove cart items | COMPLETE | 1 | Real cart module tests for all 90 products; storage failure feedback | — |
| Cart/checkout | Stock limits and stale cart cleanup | COMPLETE | 1 | Cart API validation; zero-stock and quantity regressions | — |
| Cart/checkout | Shipping and server totals | COMPLETE | 1 | Real settings; all-invalid cart total zero; no invented shipping fallback | — |
| Cart/checkout | Order creation and admin visibility | COMPLETE | 1 | 90-product order; SQL lines and admin list/detail verified | — |
| Cart/checkout | Browser buying journey | COMPLETE | 1 | Product detail → cart → checkout → confirmation → account history → admin visibility on localhost and LAN | — |
| Cart/checkout | Payment options | PARTIAL | 0.5 | Cash-on-delivery orders work; existing card mode is explicitly simulated | No real card payment integration |
| Customer account | Registration | COMPLETE | 1 | Valid/invalid/duplicate registration and bcrypt tests | — |
| Customer account | Login | COMPLETE | 1 | Login, cookie and failed-password checks | — |
| Customer account | Logout | COMPLETE | 1 | Session revocation; expired/invalid cookies cleared | — |
| Customer account | Profile | COMPLETE | 1 | Profile read/update and account HTML route | — |
| Customer account | Order history and details | COMPLETE | 1 | Ownership and shipping snapshot tests; compte.html#section=commandes | — |
| Customer account | Messages and read state | COMPLETE | 1 | Inbox, message ownership/read-state persistence; compte.html#section=messages | — |
| Customer account | Account dropdown and redirects | COMPLETE | 1 | Browser checks both guest and authenticated menus and `.html` targets | — |
| Admin | Login and protected entry | COMPLETE | 1 | Actual admin login in account suite; HTML/aliases; protected API tests | — |
| Admin | Dashboard | COMPLETE | 1 | Dashboard HTML and both statistics endpoints | — |
| Admin | Products CRUD | COMPLETE | 1 | Temporary product create/read/update/delete; real catalog unaffected | — |
| Admin | Categories CRUD | COMPLETE | 1 | Temporary category create/update/delete; in-use deletion rejected | — |
| Admin | Brands CRUD | COMPLETE | 1 | Temporary brand create/update/delete; in-use deletion rejected | — |
| Admin | Orders | COMPLETE | 1 | List/detail/status/archive/restore on test order | — |
| Admin | Messages | COMPLETE | 1 | Contact create/status/archive/restore/delete; internal inbox integration | — |
| Admin | Clients | COMPLETE | 1 | Browser search, detail and edit form persisted against a disposable customer | — |
| Admin | Settings | COMPLETE | 1 | Browser loaded and saved the real form without changing values | — |
| Admin | Journal | COMPLETE | 1 | Journal HTML; authenticated audit API; test CRUD creates audit records | — |
| Admin | Password recovery | PARTIAL | 0.5 | Forgot/reset HTML routes and server token implementation exist | SMTP delivery is not connected |
| Database | Schema and account migration state | COMPLETE | 1 | Configured schema supports all catalog/account integration tests | — |
| Database | Retained records and relationships | COMPLETE | 1 | 90 products; related IDs; FK protection tests | — |
| Database | Atomic order/stock changes | COMPLETE | 1 | Transactional creation; stock lock; stale-price rollback test | — |
| Database | Backup and restore readiness | COMPLETE | 1 | Fresh isolated dump/restore drill with matching core counts | — |
| Security | Authentication and admin/customer separation | COMPLETE | 1 | Customer token rejected by admin API and vice versa | — |
| Security | Customer data ownership | COMPLETE | 1 | Other customer's orders/messages return deliberate 404 | — |
| Security | Input validation and SQL boundaries | COMPLETE | 1 | Parametrized models; malformed filter/pagination tests; price tampering ignored | — |
| Security | Cookie, CORS and rate controls | COMPLETE | 1 | HttpOnly/SameSite, trusted-origin tests, denied-origin 403, rate tests | — |
| Security | Production deployment hardening | PARTIAL | 0.5 | Helmet, secure-cookie mode, origin allowlist and versioned admin/customer session revocation exist | TLS deployment and an independent security review are external to this local project |
| Responsive/UX | Desktop rendering | COMPLETE | 1 | Fresh 1440px sweep plus screenshots; no overflow/broken images/loaders/errors | — |
| Responsive/UX | Tablet rendering | COMPLETE | 1 | Fresh 820px sweep and filled-cart checks; no overflow/errors | — |
| Responsive/UX | Mobile rendering/navigation | COMPLETE | 1 | Fresh 390px sweep; public/admin menus and filled cart checked | — |
| Responsive/UX | Accessibility and error feedback | PARTIAL | 0.5 | Labels/live regions/reduced motion; retry/error/timeout handling | Keyboard, screen reader and offline browser checks not completed |
| Documentation | Installation and environment | COMPLETE | 1 | README setup, static-root commands and dynamic API explanation | — |
| Documentation | Architecture and accounts | COMPLETE | 1 | README schema/architecture; customer-accounts.md | — |
| Documentation | Reproducible audit and route inventory | COMPLETE | 1 | This report, three test commands, per-product/route JSON | Previous detailed feature matrix unavailable |

## Score summary

| Area | Earned / features | Rounded score |
| --- | ---: | ---: |
| Customer frontend | 7 / 7 | 100% |
| Catalog | 6 / 6 | 100% |
| Cart/checkout | 5.5 / 6 | 92% |
| Customer account | 7 / 7 | 100% |
| Admin | 10.5 / 11 | 95% |
| Database | 4 / 4 | 100% |
| Security | 4.5 / 5 | 90% |
| Responsive/UX | 3.5 / 4 | 88% |
| Documentation | 3 / 3 | 100% |

**53 features: 49 COMPLETE, 4 PARTIAL, 0 MISSING, 0 BROKEN.**

**New score: round(51 / 53 × 100) = 96%. Previous: 78%. Provisional improvement: +18 percentage points.** The qualification about the unavailable previous denominator applies to this comparison.

## Bugs fixed in this pass

1. Clean customer/admin page paths previously returned 404. Explicit compatibility rewrites now resolve all existing page names, with and without a trailing slash.
2. Native `serve` redirects lose the query string. A small redirect entry preserves SQL IDs, filters, reset tokens and hash sections, then replaces the URL with the canonical HTML path. Unknown paths still return a real 404.
3. Checkout previously identified products only by mutable slugs. It now sends SQL IDs, while the backend supports old slug carts and combines duplicate ID/slug references by resolved SQL ID.
4. Invalid catalog filters could produce `IN ()`, and invalid pagination could reach MySQL LIMIT/OFFSET. Input is now rejected with 422; order/audit pagination and order dates/status are validated too.
5. Denied CORS origins incorrectly became internal errors. They now return 403.
6. An all-invalid cart could retain shipping charges. Its total is now zero.
7. Zero stock was interpreted as a missing value in add-to-cart. Zero stock is now respected; quantities are positive integers and capped.
8. Related-card buttons on a detail page inherited the main product's quantity input. Only the main product button now uses that selector.
9. Storage failures could throw during add-to-cart. Users now receive an explicit failure message instead of a success toast.
10. Checkout phone validation permitted spaces, but the submitted phone failed backend validation. Submission now strips whitespace consistently.
11. Expired/revoked customer cookies could keep guest checkout failing. Invalid sessions clear the stale cookie while returning 401.
12. Cart/checkout invented default shipping values after an API failure. Totals are now marked unavailable and checkout stops with an error until real settings/stock are available.
13. Fetches had no timeout and successful HTML/invalid JSON responses could be treated as valid API data. Both API clients now enforce a 15-second timeout and validate the response envelope.
14. Rapid catalog filter requests could overwrite newer results with an older response. Rendering now ignores superseded responses.
15. A product price change between controller lookup and transaction could use a stale price. The locked SQL row now validates price and rolls back with 409 if it changed.
16. Failed admin logout previously redirected as though logout succeeded. It now stays on the page with a retry action. Authenticated admin responses use `Cache-Control: no-store`.
17. The catalogue UI requested 1,000 rows after backend query hardening capped page size at 200. The request now matches the validated limit and renders all 90 products.
18. The fixed mobile navigation drawer enlarged the document width while closed. Root overflow clipping now prevents horizontal scrolling while preserving the drawer animation.
19. The navbar used protected `/account/profile` as a session probe, producing a 401 on every public page for guests. A data-minimal `/account/session` endpoint now returns an ordinary 200 authentication state.
20. Administrative JWTs remained usable after logout. Admin accounts now carry a session version; logout and password reset increment it, while middleware rejects and clears older tokens.
21. Administrative JWT verification now pins HS256, issuer and audience, and server startup rejects JWT secrets shorter than 32 bytes.
22. Unexpected backend exceptions could expose internal messages in development responses. All 500 responses are now normalized while the server retains the full error in its log.
23. The admin API client now normalizes timeouts/network failures into a user-facing retry message.
24. The previous browser harness contained stale product counts, slug URLs, a Promotions route and a hardcoded demo password. Current automated browser checks use SQL IDs, 90 products, current routes and disposable test identities.

Existing dynamic-host API configuration, canonical product links, account functionality and earlier project changes were preserved, not claimed as newly implemented here. No redesign was performed.

## Routes fixed

Every following stem works as both `.html` and legacy clean/trailing-slash paths:

- `/pages/`: `a-propos`, `categories`, `checkout`, `compte`, `confidentialite`, `conditions`, `connexion`, `contact`, `faq`, `inscription`, `marques`, `panier`, `produit`, `produits`.
- `/admin/`: `categories`, `clients`, `commandes`, `customer-detail`, `forgot-password`, `index`, `journal`, `login`, `marques`, `messages`, `parametres`, `produits`, `reset-password`.
- Existing `/`, `/index.html`, `/admin`, and `/admin/` entry points remain available.
- Customer orders and messages are account sections: `/pages/compte.html#section=commandes` and `/pages/compte.html#section=messages`, not separate missing HTML pages.
- Product detail: `/pages/produit.html?id=<real SQL ID>`. All 90 tested IDs/prices/stocks appear in the JSON evidence.

## Remaining errors, missing capabilities and priorities

- **Unintended 404s observed in the tested intended route/product/asset set: 0.** Unknown routes, deleted SQL IDs and another customer's private records deliberately return 404. This is correct behavior.
- **Unexpected 500s observed in the final automated and browser suites: 0.** This does not certify every possible input or a production deployment.
- **Browser console/Network failures in the final localhost and LAN completion runs: 0.**
- **401/403 are retained where required** for logged-out requests, expired sessions, denied origins and access control; they have not been hidden or bypassed.
- Connect SMTP if password recovery is required for the demonstration. Keep card payment clearly labelled as simulated unless a real payment provider is implemented.
- Deploy behind HTTPS and obtain an independent security/accessibility review if production certification is required.
- Replace the README's evidence-based partial author metadata with the author's full name and supervisor when those details are available.

**New audit items, excluded from the 53-feature denominator:** customer self-service password reset (MISSING), customer review submission (MISSING), real attachment upload/delivery (MISSING), and complete academic identity metadata (PARTIAL: the author surname and supervisor were not present anywhere in the project). These are additional capabilities found during inspection, not silently added to the comparison. Real card processing and SMTP delivery are already disclosed within the payment/recovery rows above. Implementing new external services or inventing personal data is outside this stabilization pass.

## Reproduction

From the project root, run the backend in one terminal and the frontend in another:

```powershell
node backend/server.js
npx serve frontend
```

Restart `serve` after editing `frontend/serve.json`; its configuration is loaded at startup. Use `.html` links as canonical links. Compatibility entry pages require JavaScript, as does the application itself. The API derives the browser hostname and uses port 5050; frontend ports are unrestricted in development for allowed local/private origins.

Then, from `backend/` against the development/demo database:

```powershell
$env:FRONTEND_URL = 'http://localhost:3000'
npm run test:stabilization
npm run test:accounts
npm run test:frontend
npm run verify:catalog
```

For the browser completion test, start installed Chrome with a temporary profile and remote debugging on port 9223, then run:

```powershell
$env:SALAM_CHROME_PORT = '9223'
$env:FRONTEND_URL = 'http://127.0.0.1:4173' # or the LAN URL
npm run test:browser-completion
```

`test:frontend` needs the API running on localhost:5050. `test:stabilization` starts its own API instance and defaults to frontend port 4173 if FRONTEND_URL is not set. The browser test needs Chrome's DevTools endpoint. These tests temporarily create test records and restore stock in cleanup. Avoid concurrent purchases/catalog changes while running them.
