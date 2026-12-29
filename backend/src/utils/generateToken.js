/*
  UTILITAIRE : generateToken.js
  ----------------------------------
  Cree un JSON Web Token (JWT) signe pour un utilisateur donne. Un JWT
  est une chaine encodee (pas chiffree !) composee de 3 parties :
  header.payload.signature — la signature, generee avec JWT_SECRET,
  garantit que le contenu n'a pas ete modifie par le client.

  On y stocke uniquement l'id et le role de l'utilisateur (jamais son
  mot de passe, meme hashe) : le strict necessaire pour l'identifier
  et l'autoriser sur les routes protegees.
*/

const jwt = require('jsonwebtoken');

function generateToken(user, expiresIn) {
  return jwt.sign(
    { id: user.id, role: user.role, version: Number(user.session_version) || 0 },
    process.env.JWT_SECRET,
    {
      algorithm: 'HS256',
      audience: 'salam-admin',
      issuer: 'salam-vision',
      expiresIn: expiresIn || process.env.JWT_EXPIRES_IN || '7d',
    }
  );
}

module.exports = generateToken;
