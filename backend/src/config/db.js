/*
  CONFIGURATION : db.js
  ----------------------------------
  Cree un "pool" de connexions MySQL plutot qu'une connexion unique.
  Un pool garde plusieurs connexions ouvertes et les reutilise entre
  les requetes : c'est beaucoup plus performant qu'ouvrir/fermer une
  connexion a chaque requete HTTP, surtout quand plusieurs requetes
  arrivent en meme temps.

  On utilise "mysql2/promise" (plutot que le mysql2 "callback") pour
  pouvoir ecrire des requetes avec async/await, plus lisible.
*/

const mysql = require('mysql2/promise');

const requiredVariables = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_NAME'];
const missingVariables = requiredVariables.filter((name) => !process.env[name]);

if (missingVariables.length) {
  throw new Error(`Configuration MySQL incomplete : ${missingVariables.join(', ')}.`);
}

const databasePort = Number(process.env.DB_PORT);
if (!Number.isInteger(databasePort) || databasePort < 1 || databasePort > 65535) {
  throw new Error('DB_PORT doit etre un numero de port valide.');
}

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: databasePort,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true,
});

/** Verifie que la base est joignable au demarrage du serveur. */
async function testConnection() {
  const connection = await pool.getConnection();
  try {
    await connection.ping();
    console.log(`✔ Connecté à MySQL (base "${process.env.DB_NAME}")`);
  } finally {
    connection.release();
  }
}

module.exports = { pool, testConnection };
