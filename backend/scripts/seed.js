/*
  Réinitialise entièrement une base de développement.
  Le catalogue final de 90 produits provient des fichiers SQL officiels dans
  backend/database/official/, puis applique la politique d'images validées.
  Pour remplacer seulement le catalogue sans
  toucher aux commandes, clients ou utilisateurs, utiliser npm run import:catalog.
*/

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const bcrypt = require('bcryptjs');
const { pool } = require('../src/config/db');
const { loadOfficialCatalog, insertOfficialCatalog } = require('./lib/officialCatalog');

const DEFAULT_ADMIN_EMAIL = 'admin@salamvision.ma';
const DEFAULT_ADMIN_PASSWORD = 'admin123';

async function run() {
  const catalog = loadOfficialCatalog();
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

    console.log('→ Insertion du catalogue final de 90 produits...');
    await insertOfficialCatalog(connection, catalog);

    console.log('→ Création du compte administrateur par défaut...');
    const passwordHash = await bcrypt.hash(DEFAULT_ADMIN_PASSWORD, 10);
    await connection.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      ['Administrateur', DEFAULT_ADMIN_EMAIL, passwordHash, 'admin'],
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
        [template.name, template.subject, template.body],
      );
    }

    console.log('\n✔ Base de données peuplée avec succès.');
    console.log(`  ${catalog.categories.length} catégories, ${catalog.brands.length} marques, ${catalog.products.length} produits finaux.`);
    console.log(`  Compte admin : ${DEFAULT_ADMIN_EMAIL} / ${DEFAULT_ADMIN_PASSWORD}`);
  } finally {
    try {
      await connection.query('SET FOREIGN_KEY_CHECKS = 1');
    } finally {
      connection.release();
      await pool.end();
    }
  }
}

run().catch((error) => {
  console.error('✘ Erreur lors du seed :', error.message);
  process.exit(1);
});
