/*
  CONTROLLER : authController.js
  ----------------------------------
  Gere la connexion/deconnexion du dashboard admin. Le JWT est envoye
  de deux facons a la fois pour rester flexible cote frontend :
  1. Dans un cookie httpOnly "token" (inaccessible en JavaScript cote
     client -> protection contre le vol de token par une faille XSS).
  2. Dans la reponse JSON (utile si le frontend prefere le stocker et
     l'envoyer manuellement en header Authorization).
*/

const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const generateToken = require('../utils/generateToken');
const userModel = require('../models/userModel');
const passwordResetModel = require('../models/passwordResetModel');
const logAction = require('../utils/auditLog');

const SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 1 jour (session normale)
const REMEMBER_ME_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 jours ("Se souvenir de moi")
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 heure

const login = asyncHandler(async (req, res) => {
  const { email, password, rememberMe } = req.body;

  const user = await userModel.findByEmail(email);
  if (!user) {
    throw new ApiError(401, 'Email ou mot de passe incorrect.');
  }

  const passwordMatches = await bcrypt.compare(password, user.password);
  if (!passwordMatches) {
    throw new ApiError(401, 'Email ou mot de passe incorrect.');
  }

  const maxAgeMs = rememberMe ? REMEMBER_ME_MAX_AGE_MS : SESSION_MAX_AGE_MS;
  const token = generateToken(user, rememberMe ? '30d' : '1d');

  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: maxAgeMs,
  });

  await logAction({ user }, { action: 'auth.login', entityType: 'user', entityId: user.id });

  res.json({
    success: true,
    data: {
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    },
  });
});

const logout = asyncHandler(async (req, res) => {
  res.clearCookie('token');
  res.json({ success: true, message: 'Déconnexion réussie.' });
});

const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: req.user });
});

// NOTE PEDAGOGIQUE : ce projet n'a pas de service SMTP configure. En
// production, le jeton serait envoye par email et JAMAIS renvoye dans
// la reponse HTTP. Ici, on le renvoie directement (mode demo) pour que
// le flux de reinitialisation reste testable de bout en bout.
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await userModel.findByEmail(email);

  if (!user) {
    // Reponse volontairement identique que l'email existe ou non,
    // pour ne pas laisser un attaquant deviner quels comptes existent.
    return res.json({
      success: true,
      message: "Si un compte existe pour cet email, un lien de réinitialisation a été généré.",
    });
  }

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  await passwordResetModel.create({ userId: user.id, token, expiresAt });

  res.json({
    success: true,
    message: "Si un compte existe pour cet email, un lien de réinitialisation a été généré.",
    devToken: token, // Mode démo uniquement — voir note ci-dessus.
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;

  const reset = await passwordResetModel.findValidByToken(token);
  if (!reset) {
    throw new ApiError(400, 'Ce lien de réinitialisation est invalide ou a expiré.');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await userModel.updatePassword(reset.user_id, passwordHash);
  await passwordResetModel.markUsed(reset.id);

  res.json({ success: true, message: 'Mot de passe réinitialisé. Vous pouvez maintenant vous connecter.' });
});

module.exports = { login, logout, me, forgotPassword, resetPassword };
