/*
  POINT D'ENTREE : server.js
  ----------------------------------
  Charge les variables d'environnement (.env), verifie que la base de
  donnees est joignable, puis demarre le serveur HTTP Express. Separe
  de src/app.js pour que app.js reste "pur" (configurable et testable
  sans ouvrir de vrai port reseau).
*/

require('dotenv').config();
const app = require('./src/app');
const { testConnection } = require('./src/config/db');

const PORT = process.env.PORT || 5000;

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
