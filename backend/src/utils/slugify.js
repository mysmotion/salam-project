/*
  UTILITAIRE : slugify.js
  ----------------------------------
  Transforme un nom de produit ("Réfrigérateur Combiné 450L") en un
  slug URL-friendly ("refrigerateur-combine-450l") : minuscules, sans
  accents, espaces remplaces par des tirets. Utilise quand l'admin crée
  un produit sans fournir explicitement de slug.
*/

function slugify(text) {
  return text
    .toString()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // retire les accents (marques diacritiques Unicode)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

module.exports = slugify;
