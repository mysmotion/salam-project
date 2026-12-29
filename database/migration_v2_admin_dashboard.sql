-- ==========================================================
-- MIGRATION V2 — Extension du dashboard admin
-- ==========================================================
-- A appliquer sur une base "salam_vision" deja initialisee avec
-- schema.sql (Phase 1-13). N'efface aucune donnee existante.
-- Idempotent : peut etre relancee sans erreur bloquante grace aux
-- IF NOT EXISTS / verifications avant chaque ALTER.

USE salam_vision;

-- Version de session administrative : invalide immédiatement les JWT après
-- déconnexion ou changement de mot de passe.
SET @col_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = 'salam_vision' AND TABLE_NAME = 'users' AND COLUMN_NAME = 'session_version'
);
SET @sql = IF(@col_exists = 0,
  'ALTER TABLE users ADD COLUMN session_version INT UNSIGNED NOT NULL DEFAULT 0 AFTER role',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Colonnes de suppression douce (archivage) sur orders
SET @col_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = 'salam_vision' AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'archived_at'
);
SET @sql = IF(@col_exists = 0,
  'ALTER TABLE orders ADD COLUMN archived_at TIMESTAMP NULL DEFAULT NULL, ADD COLUMN archive_reason VARCHAR(255) NULL DEFAULT NULL',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Colonnes de suppression douce (archivage) sur contact_messages
SET @col_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = 'salam_vision' AND TABLE_NAME = 'contact_messages' AND COLUMN_NAME = 'archived_at'
);
SET @sql = IF(@col_exists = 0,
  'ALTER TABLE contact_messages ADD COLUMN archived_at TIMESTAMP NULL DEFAULT NULL, ADD COLUMN archive_reason VARCHAR(255) NULL DEFAULT NULL',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS customer_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  order_id INT NULL,
  admin_id INT NOT NULL,
  subject VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  attachment_name VARCHAR(255) NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_cm_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  CONSTRAINT fk_cm_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL,
  CONSTRAINT fk_cm_admin FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_cm_customer (customer_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS message_templates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  subject VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT NULL,
  admin_name VARCHAR(100) NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id INT NULL,
  details JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_audit_admin FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_audit_created (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS password_resets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  token VARCHAR(255) NOT NULL UNIQUE,
  expires_at TIMESTAMP NOT NULL,
  used BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_pwreset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Quelques modeles de messages de depart, utiles pour la demo
INSERT INTO message_templates (name, subject, body)
SELECT * FROM (SELECT
  'Commande confirmee' AS name,
  'Votre commande Salam Vision a ete confirmee' AS subject,
  'Bonjour,\n\nNous vous confirmons que votre commande a bien ete prise en charge et est en cours de preparation. Vous recevrez un nouveau message des son expedition.\n\nMerci de votre confiance,\nL''equipe Salam Vision' AS body
) AS tmp
WHERE NOT EXISTS (SELECT 1 FROM message_templates WHERE name = 'Commande confirmee');

INSERT INTO message_templates (name, subject, body)
SELECT * FROM (SELECT
  'Commande expediee' AS name,
  'Votre commande est en route' AS subject,
  'Bonjour,\n\nVotre commande vient d''etre expediee. Elle devrait arriver sous 2 a 5 jours ouvres.\n\nL''equipe Salam Vision' AS body
) AS tmp
WHERE NOT EXISTS (SELECT 1 FROM message_templates WHERE name = 'Commande expediee');

INSERT INTO message_templates (name, subject, body)
SELECT * FROM (SELECT
  'Relance stock' AS name,
  'Information sur votre commande' AS subject,
  'Bonjour,\n\nUn des articles de votre commande est temporairement en rupture de stock. Nous revenons vers vous rapidement avec un nouveau delai.\n\nL''equipe Salam Vision' AS body
) AS tmp
WHERE NOT EXISTS (SELECT 1 FROM message_templates WHERE name = 'Relance stock');
