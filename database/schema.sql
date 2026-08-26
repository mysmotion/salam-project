-- ==========================================================
-- SALAM VISION — SCHEMA DE BASE DE DONNEES
-- ==========================================================
-- Charset utf8mb4 : indispensable pour stocker correctement les
-- caracteres accentues francais (é, è, à...) et les emojis eventuels.
-- Moteur InnoDB : seul moteur MySQL supportant les cles etrangeres
-- (FOREIGN KEY), necessaires pour lier produits/categories/marques et
-- garantir l'integrite referentielle (impossible de creer un produit
-- pointant vers une categorie qui n'existe pas, par exemple).

CREATE DATABASE IF NOT EXISTS salam_vision
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE salam_vision;

-- ----------------------------------------------------------
-- Comptes d'administration (dashboard)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,      -- hash bcrypt, jamais le mot de passe en clair
  role ENUM('admin', 'manager') NOT NULL DEFAULT 'admin',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------
-- Categories de produits
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(100) NOT NULL UNIQUE,
  label VARCHAR(150) NOT NULL,
  description TEXT,
  icon VARCHAR(50),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------
-- Marques
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS brands (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(100) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  description TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------
-- Produits
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(220) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  category_id INT NOT NULL,
  brand_id INT NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  discount_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
  rating DECIMAL(2, 1) NOT NULL DEFAULT 0,
  review_count INT UNSIGNED NOT NULL DEFAULT 0,
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  is_new BOOLEAN NOT NULL DEFAULT FALSE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  short_description VARCHAR(300),
  description TEXT,
  specifications JSON,                  -- ex: {"Capacité": "450 L", "Garantie": "5 ans"}
  image_url VARCHAR(500),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
  CONSTRAINT fk_products_brand FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE RESTRICT,

  INDEX idx_products_category (category_id),
  INDEX idx_products_brand (brand_id)
) ENGINE=InnoDB;

-- ----------------------------------------------------------
-- Clients (crees automatiquement a la premiere commande)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS customers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(100) NOT NULL,
  prenom VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  telephone VARCHAR(20) NOT NULL,
  adresse VARCHAR(255) NOT NULL,
  ville VARCHAR(100) NOT NULL,
  code_postal VARCHAR(10) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  INDEX idx_customers_email (email)
) ENGINE=InnoDB;

-- ----------------------------------------------------------
-- Commandes
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_number VARCHAR(30) NOT NULL UNIQUE,
  customer_id INT NOT NULL,
  payment_method ENUM('livraison', 'carte') NOT NULL DEFAULT 'livraison',
  subtotal DECIMAL(10, 2) NOT NULL,
  shipping_cost DECIMAL(10, 2) NOT NULL DEFAULT 0,
  total DECIMAL(10, 2) NOT NULL,
  status ENUM('en_attente', 'confirmee', 'expediee', 'livree', 'annulee') NOT NULL DEFAULT 'en_attente',
  archived_at TIMESTAMP NULL DEFAULT NULL,   -- suppression douce : la commande reste en base (historique/audit) mais disparait des listes actives
  archive_reason VARCHAR(255) NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
  INDEX idx_orders_customer (customer_id),
  INDEX idx_orders_status (status)
) ENGINE=InnoDB;

-- ----------------------------------------------------------
-- Lignes de commande (produits + quantites d'une commande)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT NULL,                  -- NULL si le produit a ete supprime depuis
  product_name VARCHAR(200) NOT NULL,   -- copie du nom au moment de l'achat (historique fiable)
  unit_price DECIMAL(10, 2) NOT NULL,
  quantity INT UNSIGNED NOT NULL,

  CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_order_items_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
  INDEX idx_order_items_order (order_id)
) ENGINE=InnoDB;

-- ----------------------------------------------------------
-- Messages du formulaire de contact
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS contact_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  sujet VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('nouveau', 'lu', 'traite') NOT NULL DEFAULT 'nouveau',
  archived_at TIMESTAMP NULL DEFAULT NULL,
  archive_reason VARCHAR(255) NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------
-- Messages envoyes par l'admin vers un client (suivi de commande,
-- reponses, relances...). Distinct de "contact_messages" qui sont
-- les messages ENTRANTS envoyes par les visiteurs via le formulaire
-- public. Ici c'est le sens inverse : admin -> client.
-- ----------------------------------------------------------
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

-- ----------------------------------------------------------
-- Modeles de messages (reponses-types) reutilisables par les admins
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS message_templates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  subject VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------
-- Journal d'audit : trace qui a fait quoi et quand sur les actions
-- sensibles du dashboard (confirmation/suppression de commande,
-- envoi de message, changement de statut...).
-- ----------------------------------------------------------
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

-- ----------------------------------------------------------
-- Jetons de reinitialisation de mot de passe (mode demo : le jeton
-- est affiche a l'ecran au lieu d'etre envoye par email, faute de
-- service SMTP configure pour ce projet).
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS password_resets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  token VARCHAR(255) NOT NULL UNIQUE,
  expires_at TIMESTAMP NOT NULL,
  used BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_pwreset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------
-- Parametres generaux du site (une seule ligne, id=1)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS settings (
  id INT PRIMARY KEY DEFAULT 1,
  site_name VARCHAR(150) NOT NULL DEFAULT 'Salam Vision',
  contact_email VARCHAR(150) NOT NULL DEFAULT 'contact@salamvision.ma',
  contact_phone VARCHAR(20) NOT NULL DEFAULT '05 22 00 00 00',
  address VARCHAR(255) NOT NULL DEFAULT '123 Boulevard Zerktouni, Casablanca, Maroc',
  free_shipping_threshold DECIMAL(10, 2) NOT NULL DEFAULT 500,
  flat_shipping_cost DECIMAL(10, 2) NOT NULL DEFAULT 39,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT chk_settings_single_row CHECK (id = 1)
) ENGINE=InnoDB;
