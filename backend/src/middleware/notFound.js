/*
  MIDDLEWARE : notFound.js
  ----------------------------------
  Placé APRES toutes les routes dans app.js : si une requete arrive
  jusqu'ici, c'est qu'aucune route ne correspondait a l'URL demandee.
  On transforme ca en ApiError 404 propre plutot que de laisser Express
  renvoyer sa page d'erreur HTML par defaut.
*/

const ApiError = require('../utils/ApiError');

function notFound(req, res, next) {
  next(new ApiError(404, `Route introuvable : ${req.method} ${req.originalUrl}`));
}

module.exports = notFound;
