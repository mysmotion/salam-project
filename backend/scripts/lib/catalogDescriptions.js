const descriptions = require('./catalogDescriptions.fr.json');

function applyCatalogDescriptions(catalog) {
  const ids = Object.keys(descriptions).map(Number);
  if (catalog.products.length !== 90 || ids.length !== 90
    || catalog.products.some(product => !descriptions[product.id])) {
    throw new Error('Descriptions : les 90 identifiants du catalogue doivent correspondre.');
  }
  const seen = new Set();
  const segmenter = new Intl.Segmenter('fr', { granularity: 'sentence' });
  return {
    ...catalog,
    products: catalog.products.map(product => {
      const entry = descriptions[product.id];
      const text = entry.description.trim();
      const words = text.split(/\s+/u).length;
      const sentences = [...segmenter.segment(text)].length;
      const normalized = text.normalize('NFC').toLocaleLowerCase('fr');
      if (entry.name !== product.name || words < 60 || words > 100
        || sentences < 3 || sentences > 5 || seen.has(normalized)) {
        throw new Error(`Description invalide pour le produit #${product.id}.`);
      }
      seen.add(normalized);
      return { ...product, description: text };
    }),
  };
}

module.exports = { applyCatalogDescriptions };
