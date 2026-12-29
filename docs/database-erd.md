# Salam Vision database relationships

This diagram reflects `database/schema.sql`. The database uses InnoDB foreign keys; product IDs are retained across imports, order items preserve the product name and unit price, and `shipping_address` preserves the delivery snapshot.

```mermaid
erDiagram
  USERS ||--o{ CUSTOMER_MESSAGES : sends
  USERS o|--o{ AUDIT_LOGS : performs
  USERS ||--o{ PASSWORD_RESETS : owns
  CATEGORIES ||--o{ PRODUCTS : classifies
  BRANDS ||--o{ PRODUCTS : brands
  CUSTOMERS ||--o{ ORDERS : places
  CUSTOMERS ||--o{ CUSTOMER_MESSAGES : receives
  ORDERS ||--|{ ORDER_ITEMS : contains
  ORDERS o|--o{ CUSTOMER_MESSAGES : concerns
  PRODUCTS o|--o{ ORDER_ITEMS : snapshots

  USERS { int id PK string email UK string password enum role int session_version }
  CATEGORIES { int id PK string slug UK string label }
  BRANDS { int id PK string slug UK string name }
  PRODUCTS { int id PK string slug UK int category_id FK int brand_id FK decimal price int stock json specifications }
  CUSTOMERS { int id PK string email UK string password_hash int session_version }
  ORDERS { int id PK string order_number UK int customer_id FK json shipping_address decimal total enum status }
  ORDER_ITEMS { int id PK int order_id FK int product_id FK string product_name decimal unit_price int quantity }
  CONTACT_MESSAGES { int id PK string email enum status }
  CUSTOMER_MESSAGES { int id PK int customer_id FK int order_id FK int admin_id FK }
  MESSAGE_TEMPLATES { int id PK string name string subject }
  AUDIT_LOGS { int id PK int admin_id FK string action string entity_type int entity_id }
  PASSWORD_RESETS { int id PK int user_id FK string token datetime expires_at boolean used }
  SETTINGS { int id PK string site_name decimal free_shipping_threshold decimal flat_shipping_cost }
```

Deletion rules are defined in the schema. Categories and brands referenced by products are restricted; deleting an order cascades its items; deleting a product sets historical `order_items.product_id` to `NULL`; audit records retain their snapshot if an admin is removed.
