# Customer accounts

The customer account system reuses `customers`, `orders`, `order_items`, and
`customer_messages`. Admin users remain in `users`.

## Setup and URLs

From `backend/`, run `npm run migrate:accounts`, then restart the backend with
`npm run dev`. Serve `frontend/` on port 3000 using the existing README instructions.
The migration has already been applied to the configured local MySQL database.

- Login: http://localhost:3000/pages/connexion.html
- Registration: http://localhost:3000/pages/inscription.html
- Account/profile: http://localhost:3000/pages/compte.html
- Orders: http://localhost:3000/pages/compte.html#section=commandes
- Inbox: http://localhost:3000/pages/compte.html#section=messages

Replace 3000 with the actual frontend port. API endpoints use port 5050 by default.

## Database changes

- `customers.password_hash`: nullable bcrypt hash, cost 12; null for guest records.
- `customers.account_created_at`: nullable account creation timestamp.
- `customers.session_version`: invalidates customer JWTs after logout.
- Unique index `uq_customers_email` on `customers.email`.
- `orders.shipping_address`: JSON snapshot of checkout delivery/contact details.
- Existing `customer_messages.is_read` and `created_at` are reused.
- No new tables or foreign-key changes. No existing customer identities are merged.

`backend/scripts/migrateCustomerAccounts.js` is rerunnable. It refuses duplicate
normalized emails before making changes and snapshots existing order addresses.
`database/schema.sql` includes the same additions for fresh installations.

## API routes

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/account/register` | Create account; explicit login follows |
| POST | `/api/account/login` | Issue customer cookie |
| POST | `/api/account/logout` | Revoke customer sessions and clear cookie |
| GET / PUT | `/api/account/profile` | Read profile / update full name and phone |
| GET | `/api/account/orders` | Own order history, including archived orders |
| GET | `/api/account/orders/:id` | Own order details and delivery snapshot |
| GET | `/api/account/messages` | Internal inbox with dates and read state |
| GET | `/api/account/messages/:id` | Open own message |
| PUT | `/api/account/messages/:id/read` | Mark own message as read |

All account endpoints except registration/login require customer authentication.
Registration validates full name, email, optional Moroccan phone, password (at
least 12 characters, at most 72 UTF-8 bytes), and confirmation. Profile email is
read-only; changing it would require a verified email-change flow.

Changed existing routes:

- `POST /api/orders`: optional customer authentication, JSON/origin protection,
  identity from the authenticated session and immutable delivery snapshot.
- `POST /api/customer-messages`: retains admin-only access, validates that an
  optional order belongs to the selected customer and bounds subject/body size.
- Removed admin `PUT /api/customer-messages/:id/read`: customer read receipts
  are now written through the ownership-protected account route.
- All existing admin endpoints reject customer-role JWTs, even if copied into
  the admin cookie or Authorization header.

## Authentication and isolation

Customer JWTs use HS256, issuer `salam-vision`, audience `salam-customer`, role
`customer`, and a one-day lifetime. The separate `customer_token` cookie has
`HttpOnly`, `SameSite=Lax`, path `/api`, and `Secure` in production. JWT signing
uses the existing server-side `JWT_SECRET`; no token is returned in JSON or
stored in localStorage. Admin cookie `token` cannot authenticate a customer.
Both sessions may coexist. Customer logout revokes all customer sessions for
that account without logging out the admin.

Registration and login each allow 10 attempts per IP per 15 minutes. Account
responses disable caching. Mutations require JSON and a trusted Origin when
present, using the application's configured origin policy. Use HTTPS and explicit
`CLIENT_URL`/`CLIENT_URLS` in production. Rate limits use the existing in-process
architecture; multiple backend instances would need a shared rate-limit store.

Customer DTOs explicitly exclude hashes and session versions, including when
accessed by admins. Orders/messages are scoped to the authenticated customer ID.
Customer-provided content is escaped when rendered in the inbox.

## Orders and messaging

The checkout stock locks, server price calculations, and order/items transaction
remain intact. Signed-in checkout uses the session's customer ID, not an ID or
email supplied by the browser. Guest checkout remains available. Using a
registered email as a guest asks the shopper to sign in and never updates that
account. Delivery addresses are stored on each order so profile changes do not
rewrite the order's delivery details.

Admin: open **Clients → Voir la fiche → Envoyer un message** (or the existing
order message composer). Messages are stored in MySQL and visible under
**Mon compte → Mes messages**. Opening a message marks it read, and the admin
customer detail displays its read status. This is an internal inbox, not email
or SMS. Existing attachment names are only metadata, not downloadable files.

Existing guest email addresses cannot be claimed by registration alone. The
registration response directs these customers to contact Salam Vision; there is
no automated legacy-account conversion or email-verification service. This
deliberately prevents an unverified signup from revealing old orders/messages.
Similarly, anonymous contact submissions are not exposed by matching email;
the profile links to the existing contact form without claiming ownership of
historical visitor submissions.

## Validation

Run `npm run test:accounts` from `backend/` against a local test database with
the schema and an in-stock product. It creates isolated test customer/admin
records, exercises the real HTTP application and MySQL, then removes its own
fixtures and restores stock. The successful run covered 45 HTTP checks:
registration, validation, duplicate email, wrong password, login, product/cart
validation, customer and guest checkout, admin customer/order access, message
send, ownership denials, read persistence, profile/address isolation, logout
revocation, and rate limiting. Bcrypt storage and cookie attributes are asserted.

All 110 application JavaScript files parsed and all 87 local references in the
three new pages resolved. A browser visual/click-through test could not run:
the available browser automation reported no browser provider. The HTTP tests
exercise the full backend flow, not an actual browser cart interaction.

For browser acceptance: register and log in; add a catalog product to the cart;
checkout with payment on delivery; inspect Mes commandes; use a separate admin
session to open the customer and send an internal message; reopen the customer
inbox, open the message, refresh to confirm its read state, and log out. Opening
compte.html without a customer session must redirect to connexion.html.

## Files added or changed for this feature

New:

- `backend/src/controllers/accountController.js`
- `backend/src/middleware/customerAuth.js`
- `backend/src/routes/accountRoutes.js`
- `backend/scripts/migrateCustomerAccounts.js`
- `backend/scripts/testCustomerAccounts.js`
- `frontend/pages/connexion.html`, `inscription.html`, `compte.html`
- `frontend/assets/js/pages/account.js`
- `frontend/assets/js/modules/customerNav.js`
- `frontend/assets/css/pages/account.css`
- `frontend/assets/css/components/customer-nav.css`
- `docs/customer-accounts.md`

Modified:

- `database/schema.sql`, `backend/package.json`, `README.md`
- `backend/src/app.js`, `backend/src/routes/index.js`
- `backend/src/middleware/authMiddleware.js`
- `backend/src/models/customerModel.js`, `orderModel.js`
- `backend/src/controllers/orderController.js`, `customerMessageController.js`
- `backend/src/routes/orderRoutes.js`, `customerMessageRoutes.js`
- `frontend/assets/js/services/api.js`, `modules/navbar.js`, `pages/checkout.js`
- `frontend/admin/assets/js/messageComposer.js`, `pages/customerDetail.js`

The workspace already contained unrelated changes; they were preserved.
