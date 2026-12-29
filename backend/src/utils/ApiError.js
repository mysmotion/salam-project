/*
  UTILITAIRE : ApiError.js
  ----------------------------------
  Classe d'erreur "metier" qui transporte un code de statut HTTP en
  plus du message. Permet d'ecrire, dans un controller :

    throw new ApiError(404, "Produit introuvable");

  et de laisser le middleware d'erreurs centralise (errorHandler.js)
  transformer ca en reponse JSON propre avec le bon code HTTP.
*/

class ApiError extends Error {
  constructor(statusCode, message, details = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.name = 'ApiError';
  }
}

module.exports = ApiError;
