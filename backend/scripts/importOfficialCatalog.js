const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { pool } = require('../src/config/db');
const { loadOfficialCatalog, replaceOfficialCatalog } = require('./lib/officialCatalog');

async function run() {
  const catalog = loadOfficialCatalog();
  const connection = await pool.getConnection();

  try {
    const counts = await replaceOfficialCatalog(connection, catalog);
    console.log('Catalogue final Salam Vision importé avec succès.');
    console.log(`  Produits uniques : ${Number(counts.products)}`);
    console.log(`  Catégories : ${Number(counts.categories)}`);
    console.log(`  Marques : ${Number(counts.brands)}`);
    console.log(`  Lignes produits_maroc.sql : ${catalog.source.mainRows}`);
    console.log(`  Lignes produits_refrigerateurs.sql : ${catalog.source.refrigeratorRows}`);
    console.log(`  Ajouts propres au fichier réfrigérateurs : ${catalog.source.refrigeratorAdditions}`);
    console.log(`  Doublons exacts ignorés entre les sources : ${catalog.source.duplicatesRemoved}`);
    console.log(`  Produits source : ${catalog.source.sourceProductCount}`);
    console.log(`  Produits sans image retirés : ${catalog.source.removedWithoutImage}`);
    console.log(`  Retrait qualitatif supplémentaire : SQL #${catalog.source.additionalRemovalId}`);
  } finally {
    connection.release();
    await pool.end();
  }
}

run().catch((error) => {
  console.error(`Import du catalogue officiel impossible : ${error.message}`);
  process.exit(1);
});
