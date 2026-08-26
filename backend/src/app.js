/*
  APPLICATION EXPRESS : app.js
  ----------------------------------
  Configure l'application Express : middlewares globaux, montage des
  routes, gestion des erreurs. Separe de server.js pour pouvoir tester
  l'application (supertest, etc.) sans avoir a demarrer un vrai
  serveur HTTP a chaque test.

  Ordre des middlewares (important !) :
  1. cors            -> autorise le frontend (autre origine) a appeler l'API
  2. express.json     -> parse le corps des requetes JSON (req.body)
  3. cookie-parser    -> lit les cookies (utile pour le JWT en cookie httpOnly, Phase 9)
  4. morgan           -> journalise chaque requete HTTP dans la console
  5. routes /api/...
  6. notFound         -> capture les routes inexistantes
  7. errorHandler     -> capture et formate toutes les erreurs
*/

const path = require('path');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');

const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const routes = require('./routes');

const app = express();

// En developpement, on autorise toute origine locale (Live Server, le
// serveur statique node, VS Code...) car le port change souvent d'un
// poste a l'autre. En production, on se limiterait a CLIENT_URL uniquement.
const allowedOrigins = [process.env.CLIENT_URL, /^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/].filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.some((allowed) => (allowed instanceof RegExp ? allowed.test(origin) : allowed === origin))) {
      return callback(null, true);
    }
    callback(new Error('Origine non autorisée par CORS.'));
  },
  credentials: true,
}));
app.use(express.json());
app.use(cookieParser());

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'API Salam Vision opérationnelle.' });
});

// Sert les illustrations produits directement depuis le backend (meme
// origine que l'API, http://localhost:5050) plutot que de dependre du
// serveur statique du frontend. Ainsi les images fonctionnent quelle que
// soit la facon dont "frontend/" est servi (Live Server sur le dossier
// racine du workspace, serveur statique pointe sur un autre dossier...) :
// seule l'URL absolue vers l'API compte, exactement comme pour /api/*.
app.use('/images/products', express.static(path.join(__dirname, '..', '..', 'frontend', 'assets', 'images', 'products'), {
  maxAge: '7d',
}));

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
