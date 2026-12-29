-- Additional tables; order columns are added idempotently by migratePayments.js.
-- Never persist raw gateway payloads, card data, secrets, or checkout bearer keys.
CREATE TABLE IF NOT EXISTS checkout_payments (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  key_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  request_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  owner_id INT NULL,
  order_id INT NOT NULL UNIQUE,
  provider VARCHAR(40) NOT NULL,
  environment ENUM('sandbox','none','simulation') NOT NULL,
  amount_minor BIGINT UNSIGNED NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'MAD',
  session_id VARCHAR(200) CHARACTER SET ascii COLLATE ascii_bin NULL,
  checkout_url VARCHAR(2048) NULL,
  status ENUM('initializing','pending','paid','declined','cancelled','expired','review','simulated','unpaid') NOT NULL,
  stock_state ENUM('held','consumed','released') NOT NULL,
  expires_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_gateway_session (provider, environment, session_id),
  INDEX idx_payment_reconcile (status, updated_at),
  CONSTRAINT fk_checkout_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payment_events (
  provider VARCHAR(40) NOT NULL,
  event_id VARCHAR(200) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  payment_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  received_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (provider, event_id),
  CONSTRAINT fk_event_payment FOREIGN KEY (payment_id) REFERENCES checkout_payments(id) ON DELETE CASCADE
) ENGINE=InnoDB;
