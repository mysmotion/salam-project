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
  const statusCode = err.statusCode || 500;
  const message = statusCode === 500 && process.env.NODE_ENV === 'production'
    ? 'Une erreur interne est survenue.'
    : err.message;

  if (statusCode === 500) {
    console.error(err);
  }

  res.status(statusCode).json({ success: false, message });
}

module.exports = errorHandler;
