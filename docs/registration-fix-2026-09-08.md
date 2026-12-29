# Customer registration repair

## Confirmed defects

The fullName and password validator chains attached their French message only to the LAST validator. Earlier failures (name pattern and password minimum length) returned the default English Invalid value; missing/invalid email also had no French message. The phone validator accepted only compact Moroccan numbers, rejecting common formatted input such as 06 12 34 56 78. Browser native validation could prevent submit without putting any feedback in the page, and confirmation was checked only after sending to the server.

These defects are fixed. The specific user's failed input/error was not provided, so none is asserted as the sole cause of that attempt. Valid compact input already worked in the existing integration suite. No broken API route, hashing or schema was found.

## Flow

inscription.html -> account.js bindForm -> api.post('/account/register', payload) -> POST http://<current hostname>:5050/api/account/register -> accountRoutes validators -> accountController.register -> bcrypt cost 12 -> customers INSERT -> 201 -> connexion.html?created=1.

Registration deliberately does not establish a session. Subsequent POST /api/account/login creates the customer_token HttpOnly SameSite=Lax cookie on /api. Frontend fetch includes credentials. The navbar reads /api/account/session on the destination page; after login this returns authenticated:true, and logout invalidates the session version.

## Changes

- backend/src/routes/accountRoutes.js: explicit French messages at each failing validation step; phone formatting normalization before validating the Moroccan number; email trim/lowercase retained; password minimum 12 characters and bcrypt 72-byte maximum retained.
- backend/src/controllers/accountController.js: failed database insert returns a French 503 message identifying account creation/database failure; original database error logged server-side. Duplicate email retains 409. No SQL details/secrets exposed.
- frontend/assets/js/pages/account.js: French inline required/email/password native validation feedback; confirmation and byte-length checks before POST; existing server messages preserved and submit button restored after failure.
- frontend/pages/inscription.html, connexion.html, compte.html: account script cache version 3.
- backend/scripts/testRegistration.js: live backend/MySQL regression and optional LAN test.
- backend/scripts/testRegistrationForm.mjs: actual frontend handler execution with DOM/transport stubs.
- This report.

Database: no schema migration, no changes to existing accounts. Test-only customer rows were created, bcrypt-verified and removed. Normalized phone numbers are stored on new registrations/profile edits. Existing guest email conflicts are still rejected rather than allowing an unauthenticated person to claim historical orders.

## Fresh results

| Case | Result |
| --- | --- |
| Unique email / formatted Moroccan phone | PASS: 201 and actual MySQL row |
| Password storage | PASS: bcrypt.compare true; stored value differs from plaintext |
| Duplicate email including case variant | PASS: 409 French message |
| Invalid email | PASS: 422 French message |
| Missing name, email or password | PASS: 422 French message |
| Short password | PASS: 422 French message |
| Wrong confirmation | PASS: handler blocks POST; server independently returns 422 |
| Login after registration | PASS: 200 and HttpOnly session cookie |
| Navbar session endpoint | PASS: authenticated true |
| Logout | PASS: 200; prior cookie rejected with 401 |
| LAN login/logout + CORS | PASS on 192.168.1.9:5050 |
| Database unavailable | PASS: injected query failure returns French 503, full cause logged |
| Backend unavailable | PASS: actual API module with rejected fetch returns French NETWORK_ERROR |
| Frontend submission | PASS with DOM/transport stubs: fields POST, login redirect, visible feedback property, button reset |
| Existing account suite | PASS: 58 HTTP checks |

Live tests used the running backend on 5050 and actual configured MySQL. Fault-injection/DOM tests are explicitly not browser rendering tests. Browser visual verification remains unavailable in this session; no UI screenshot/click certification is claimed.

## Reproduce

From backend: node scripts/testRegistration.js (optionally set REGISTRATION_LAN to the machine's LAN hostname), node scripts/testRegistrationForm.mjs, npm run test:accounts. Registration endpoint allows 10 attempts per 15 minutes per IP; repeated live test runs consume that normal limit.

Registration: http://localhost:4173/pages/inscription.html
LAN: http://192.168.1.9:4173/pages/inscription.html
Use the port printed by serve if changed; API stays on 5050.
