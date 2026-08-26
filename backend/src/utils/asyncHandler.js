/*
  UTILITAIRE : asyncHandler.js
  ----------------------------------
  Express ne rattrape pas automatiquement les erreurs lancees dans une
  fonction async (une Promise rejetee dans un controller planterait le
  process sans reponse au client). Ce wrapper enveloppe chaque
  controller async et transmet toute erreur a next(), qui declenche le
  middleware de gestion d'erreurs centralise (voir middleware/errorHandler.js).

  Sans ca, il faudrait repeter un try/catch dans CHAQUE controller.
*/

function asyncHandler(fn) {
  return function wrapped(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
