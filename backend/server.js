/*
  POINT D'ENTREE : server.js
  ----------------------------------
  Charge les variables d'environnement (.env), verifie que la base de
  donnees est joignable, puis demarre le serveur HTTP Express. Separe
  de src/app.js pour que app.js reste "pur" (configurable et testable
  sans ouvrir de vrai port reseau).
*/

const path = require('path');

// Always load the environment file next to this entry point. This keeps the
// database configuration identical whether the command is run from backend/
// or from the repository root (for example: `node backend/server.js`).
require('dotenv').config({ path: path.join(__dirname, '.env') });
if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32) {
  throw new Error('JWT_SECRET doit contenir au moins 32 octets.');
}
const app = require('./src/app');
const { testConnection } = require('./src/config/db');

// The public and admin frontend clients use port 5050 for local API calls.
// Keep the fallback aligned so the app also works when PORT is omitted.
const PORT = process.env.PORT || 5050;

async function start() {
  try {
    await testConnection();
    app.listen(PORT, () => {
      console.log(`✔ Serveur Salam Vision démarré sur http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('✘ Impossible de démarrer le serveur : connexion à MySQL échouée.');
    console.error(error.message);
    process.exit(1);
  }
}

start();
