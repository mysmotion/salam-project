/*
  MIDDLEWARE : errorHandler.js
  ----------------------------------
  Middleware d'erreur EXPRESS (reconnu grace a sa signature a 4
  parametres : (err, req, res, next)). C'est le dernier maillon de la
  chaine : des qu'un controller appelle next(error) (ou qu'une
  exception remonte via asyncHandler), Express saute directement ici.

  Objectif : ne JAMAIS renvoyer une stack trace ou un message d'erreur
  brut au client (fuite d'information), et toujours repondre avec un
  JSON de forme previsible : { success: false, message }.
*/

function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  const databaseStatusCodes = {
    ER_DUP_ENTRY: 409,
    ER_ROW_IS_REFERENCED_2: 409,
    ER_NO_REFERENCED_ROW_2: 422,
  };
  const statusCode = err.statusCode || databaseStatusCodes[err.code] || 500;
  const message = statusCode === 500
    ? 'Une erreur interne est survenue.'
    : (databaseStatusCodes[err.code]
      ? 'La modification demandée est incompatible avec les données existantes.'
      : err.message);

  if (statusCode === 500) {
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(err.details && typeof err.details === 'object' ? { details: err.details } : {}),
  });
}

module.exports = errorHandler;
