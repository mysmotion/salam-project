/*
  MIDDLEWARE : validate.js
  ----------------------------------
  Point de passage commun a toutes les routes qui declarent des regles
  de validation avec express-validator (voir par exemple
  routes/productRoutes.js). Chaque route definit ses propres regles
  (body('email').isEmail(), etc.), et ce middleware generique se
  contente de verifier le resultat et de renvoyer une erreur 422
  (Unprocessable Entity) uniforme si une regle echoue.
*/

const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

function validate(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();

  const firstError = errors.array()[0];
  next(new ApiError(422, firstError.msg));
}

module.exports = validate;
