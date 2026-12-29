/*
  MIDDLEWARE : authMiddleware.js
  ----------------------------------
  Deux middlewares pour proteger les routes du dashboard admin :

  - protect : verifie qu'un JWT valide est present (cookie httpOnly
    "token", ou header "Authorization: Bearer <token>"). Si oui,
    decode le token et attache l'utilisateur a req.user pour que les
    controllers suivants sachent QUI fait la requete. Si non -> 401.

  - adminOnly : a utiliser APRES "protect". Verifie que req.user.role
    vaut bien "admin" -> sinon 403 (authentifie, mais pas autorise).

  Difference 401 vs 403 : 401 = "je ne sais pas qui tu es" (pas connecte
  ou token invalide), 403 = "je sais qui tu es, mais tu n'as pas le droit".
*/

const jwt = require('jsonwebtoken');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const userModel = require('../models/userModel');

const protect = asyncHandler(async (req, res, next) => {
  const bearer = req.headers.authorization;
  const token = req.cookies?.token || (bearer?.startsWith('Bearer ') ? bearer.split(' ')[1] : null);

  if (!token) {
    throw new ApiError(401, 'Authentification requise.');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
      audience: 'salam-admin',
      issuer: 'salam-vision',
    });
  } catch (error) {
    throw new ApiError(401, 'Session invalide ou expirée, veuillez vous reconnecter.');
  }

  if (!['admin', 'manager'].includes(decoded.role)) {
    throw new ApiError(401, 'Session administrative requise.');
  }
  const user = await userModel.findById(decoded.id);
  if (!user) {
    throw new ApiError(401, 'Utilisateur introuvable.');
  }
  if (!Number.isInteger(decoded.version) || decoded.version !== Number(user.session_version)) {
    res.clearCookie('token');
    throw new ApiError(401, 'Session administrative révoquée. Veuillez vous reconnecter.');
  }

  req.user = user;
  res.set('Cache-Control', 'no-store');
  next();
});

function adminOnly(req, res, next) {
  if (req.user?.role !== 'admin') {
    throw new ApiError(403, 'Accès réservé aux administrateurs.');
  }
  next();
}

module.exports = { protect, adminOnly };
