/*
  SCRIPT : scripts/seed.js
  ----------------------------------
  Remplit la base de donnees avec des donnees de demonstration :
  - Les categories, marques et produits proviennent de
    database/seed-data.json, genere a partir des memes donnees que
    celles utilisees par le frontend statique (Phases 2-6) : le
    catalogue reste identique entre les deux, pas de double saisie.
  - Un compte administrateur par defaut est cree (mot de passe hashe
    avec bcrypt : jamais stocke en clair, meme dans un script de seed).

  Execution : "npm run seed" depuis le dossier backend/.
  ATTENTION : ce script vide (TRUNCATE) les tables avant de les
  repeupler — a n'utiliser que sur une base de developpement.
*/

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { pool } = require('../src/config/db');

const SEED_DATA_PATH = path.join(__dirname, '..', '..', 'database', 'seed-data.json');
const DEFAULT_ADMIN_EMAIL = 'admin@salamvision.ma';
const DEFAULT_ADMIN_PASSWORD = 'admin123';

async function run() {
  const { categories, brands, products } = JSON.parse(fs.readFileSync(SEED_DATA_PATH, 'utf-8'));
  const connection = await pool.getConnection();

  try {
    console.log('→ Suppression des données existantes...');
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    const tablesToTruncate = [
      'order_items', 'orders', 'customer_messages', 'message_templates',
      'audit_logs', 'password_resets', 'customers', 'contact_messages',
      'products', 'brands', 'categories', 'users', 'settings',
    ];
    for (const table of tablesToTruncate) {
      await connection.query(`TRUNCATE TABLE ${table}`);
    }
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');

    console.log('→ Insertion des catégories...');
    const categoryIds = {};
    for (const category of categories) {
      const [result] = await connection.query(
        'INSERT INTO categories (slug, label, description, icon) VALUES (?, ?, ?, ?)',
        [category.slug, category.label, category.description, category.icon]
      );
      categoryIds[category.slug] = result.insertId;
    }

    console.log('→ Insertion des marques...');
    const brandIds = {};
    for (const brand of brands) {
      const [result] = await connection.query(
        'INSERT INTO brands (slug, name, description) VALUES (?, ?, ?)',
        [brand.slug, brand.name, brand.description]
      );
      brandIds[brand.slug] = result.insertId;
    }

    console.log('→ Insertion des produits...');
    for (const product of products) {
      await connection.query(
        `INSERT INTO products
          (slug, name, category_id, brand_id, price, discount_percent, rating, review_count,
           stock, is_new, is_featured, short_description, description, specifications, image_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          product.slug,
          product.name,
          categoryIds[product.categorySlug],
          brandIds[product.brandSlug],
          product.price,
          product.discountPercent,
          product.rating,
          product.reviewCount,
          product.stock,
          product.isNew,
          product.isFeatured,
          product.shortDescription,
          product.description,
          JSON.stringify(product.specifications),
          product.images[0],
        ]
      );
    }

    console.log('→ Création du compte administrateur par défaut...');
    const passwordHash = await bcrypt.hash(DEFAULT_ADMIN_PASSWORD, 10);
    await connection.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      ['Administrateur', DEFAULT_ADMIN_EMAIL, passwordHash, 'admin']
    );

    console.log('→ Insertion des paramètres par défaut...');
    await connection.query('INSERT INTO settings (id) VALUES (1)');

    console.log('→ Insertion des modèles de messages par défaut...');
    const defaultTemplates = [
      {
        name: 'Commande confirmée',
        subject: 'Votre commande Salam Vision a été confirmée',
        body: "Bonjour,\n\nNous vous confirmons que votre commande a bien été prise en charge et est en cours de préparation. Vous recevrez un nouveau message dès son expédition.\n\nMerci de votre confiance,\nL'équipe Salam Vision",
      },
      {
        name: 'Commande expédiée',
        subject: 'Votre commande est en route',
        body: "Bonjour,\n\nVotre commande vient d'être expédiée. Elle devrait arriver sous 2 à 5 jours ouvrés.\n\nL'équipe Salam Vision",
      },
      {
        name: 'Relance stock',
        subject: 'Information sur votre commande',
        body: "Bonjour,\n\nUn des articles de votre commande est temporairement en rupture de stock. Nous revenons vers vous rapidement avec un nouveau délai.\n\nL'équipe Salam Vision",
      },
    ];
    for (const template of defaultTemplates) {
      await connection.query(
        'INSERT INTO message_templates (name, subject, body) VALUES (?, ?, ?)',
        [template.name, template.subject, template.body]
      );
    }

    console.log('\n✔ Base de données peuplée avec succès.');
    console.log(`  ${categories.length} catégories, ${brands.length} marques, ${products.length} produits.`);
    console.log(`  Compte admin : ${DEFAULT_ADMIN_EMAIL} / ${DEFAULT_ADMIN_PASSWORD}`);
  } finally {
    connection.release();
    await pool.end();
  }
}

run().catch((error) => {
  console.error('✘ Erreur lors du seed :', error.message);
  process.exit(1);
});
