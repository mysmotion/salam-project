# Admin account counter and deletion

Comptes replaces Stock faible with the same stat-card markup/dimensions and a matching outline account icon. GET /api/stats/dashboard exposes totalAccounts from SELECT COUNT(*) FROM customers WHERE password_hash IS NOT NULL. Guest checkout records are excluded. Other counters retain their meaning.

Dashboard refreshes after admin mutations in the current tab, via storage events from other same-origin tabs, on focus, and every 30 seconds while visible (also catches customer registrations).

## Delete endpoints

New: DELETE /api/customers/:id, /api/orders/:id, /api/customer-messages/:id.
Reused: DELETE /api/products/:id (now transactionally blocks order references), /api/categories/:id, /api/brands/:id, /api/contact/:id, /api/customer-messages/templates/:id.
All routes require administrator authentication. New IDs require positive integers. Missing records return 404; blocked linked records return 409 with French feedback.

## UI

Products/categories/brands/contact messages retain their existing trash controls. Clients now have a trash control in each row. Orders have a permanent-delete trash control alongside the preserved archive/restore controls (archive has a distinct archive icon). Sent customer messages can be deleted in the client detail message history. Templates can be deleted with the trash control beside the template selector in the message composer.

Every delete uses a named-target confirmation modal with irreversible-action text. No DELETE request occurs before confirmation. Shared confirmation catches failed requests and displays the existing toast; successful deletion refreshes the relevant list and displays a success toast. No delete controls were added to statistic cards.

## Integrity

No schema migration. Products with order_items are blocked, rather than nulling historical product references. Categories/brands retain SQL RESTRICT and clear French conflict errors. Customers with any orders or sent messages are blocked; there is no cascading customer deletion through these controls. Remove only the intended linked test records explicitly first.

Deleting an order uses existing order_items ON DELETE CASCADE and customer_messages.order_id ON DELETE SET NULL: its line items are deleted, sent messages and customer records are preserved. Permanent order deletion does not change inventory; archive/status workflows remain available. New parent-reference checks and deletion occur in one transaction with parent-row locks. Deletions are logged in the admin journal. Template and contact deletions retain existing independent-record behavior.

## Changed files

- backend/src/controllers/adminDeleteController.js
- backend/src/controllers/statsController.js
- backend/src/routes/customerRoutes.js
- backend/src/routes/orderRoutes.js
- backend/src/routes/customerMessageRoutes.js
- backend/src/routes/productRoutes.js
- frontend/admin/index.html
- frontend/admin/assets/js/api.js
- frontend/admin/assets/js/confirmDialog.js
- frontend/admin/assets/js/deleteControl.js
- frontend/admin/assets/js/messageComposer.js
- frontend/admin/assets/js/pages/dashboard.js
- frontend/admin/assets/js/pages/clients.js
- frontend/admin/assets/js/pages/customerDetail.js
- frontend/admin/assets/js/pages/commandes.js
- backend/scripts/testAdminDeletes.js
- docs/stabilization-results.json (regenerated regression evidence)
- This report.

## Validation

New MySQL integration suite PASS: account-count increment/decrement, unauthenticated delete rejection, linked customer/product conflicts, order line cascade, retained message with null order ID, customer/message/template deletion and repeat-delete 404. Only disposable fixture data was deleted; catalog products were only tested for rejection while referenced.

Existing stabilization suite: 463 PASS. Frontend suite: 90 card/cart cases and 1009 references PASS. Shared delete-handler execution verifies zero requests before confirmation, named target, successful DELETE, refresh and toast. Changed scripts pass syntax checks.

Browser surfaces remain unavailable; current visual interaction tests were not performed. No browser-render PASS is claimed.
