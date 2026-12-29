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
const helmet = require('helmet');
const morgan = require('morgan');

const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const routes = require('./routes');

const app = express();
app.locals.payments = require('./payments/service').createPaymentService({
  pool: require('./config/db').pool,
});

if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// CLIENT_URLS permet d'ajouter plusieurs origines explicites, separees par
// des virgules. En developpement, les origines loopback et reseau prive sont
// aussi acceptees afin que le meme frontend fonctionne sur desktop et mobile.
const configuredOrigins = [
  process.env.CLIENT_URL,
  ...(process.env.CLIENT_URLS || '').split(','),
].map((origin) => origin?.trim()).filter(Boolean);

const developmentOriginPatterns = [
  /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/,
  /^http:\/\/\[::1\](?::\d+)?$/,
  /^http:\/\/10(?:\.\d{1,3}){3}(?::\d+)?$/,
  /^http:\/\/192\.168(?:\.\d{1,3}){2}(?::\d+)?$/,
  /^http:\/\/172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}(?::\d+)?$/,
];

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (configuredOrigins.includes(origin)) return true;
  return process.env.NODE_ENV !== 'production'
    && developmentOriginPatterns.some((pattern) => pattern.test(origin));
}

app.locals.isAllowedOrigin = isAllowedOrigin;

app.use(cors({
  origin(origin, callback) {
    if (isAllowedOrigin(origin)) return callback(null, true);
    const error = new Error('Origine non autorisée par CORS.');
    error.statusCode = 403;
    return callback(error);
  },
  credentials: true,
}));
app.use(helmet({
  // Product images are intentionally consumed by the separately hosted
  // storefront during local/LAN development.
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
app.use(express.json({ limit: '100kb' }));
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
