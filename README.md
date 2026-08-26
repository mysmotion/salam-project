# Salam Vision — Site e-commerce electromenager

Site vitrine et e-commerce premium pour **Salam Vision**, specialiste en electromenager.
Projet universitaire (EMSI) construit selon des standards professionnels, destine egalement a servir de piece de portfolio.

## Stack technique

- **Frontend public + Dashboard admin** : HTML5, CSS3, JavaScript vanilla (aucun framework)
- **Backend** : Node.js, Express.js
- **Base de donnees** : MySQL
- **Authentification** : JWT (cookie httpOnly)
- **Langue de l'interface** : Francais (le code — variables, fonctions, dossiers — reste en anglais)

## Structure du projet

```
SALAM_PROJECT/
├── frontend/
│   ├── index.html              # Page d'accueil (site public)
│   ├── pages/                   # Produits, panier, checkout, contact...
│   ├── admin/                   # Dashboard administrateur (SPA multi-pages)
│   ├── robots.txt
│   └── assets/
│       ├── css/                 # base/ (design tokens), components/, pages/
│       ├── js/
│       │   ├── data/            # Client API (produits, categories, marques, settings)
│       │   ├── services/api.js  # Client HTTP public
│       │   ├── components/      # productCard.js
│       │   ├── modules/         # navbar, panier, animations...
│       │   └── pages/           # Un script par page publique
│       └── images/
├── backend/
│   ├── server.js                 # Point d'entree
│   ├── scripts/seed.js           # Peuple la base a partir de database/seed-data.json
│   └── src/
│       ├── config/db.js          # Pool MySQL
│       ├── models/               # Requetes SQL
│       ├── controllers/          # Logique metier + reponses HTTP
│       ├── routes/               # Definition des endpoints REST
│       └── middleware/           # authMiddleware, validate, errorHandler
└── database/
    ├── schema.sql                 # DDL (tables + cles etrangeres)
    └── seed-data.json             # Donnees de demo (genere depuis le frontend)
```

## Etat d'avancement

- [x] Phase 1 — Fondations : structure du projet, design system, Navbar + Hero
- [x] Phase 2 — Page d'accueil complete
- [x] Phase 3 — Catalogue produits + filtres
- [x] Phase 4 — Detail produit + panier
- [x] Phase 5 — Checkout
- [x] Phase 6 — Pages secondaires
- [x] Phase 7 — Backend (Node/Express/MySQL)
- [x] Phase 8 — API REST produits/categories/marques/commandes/contact/cart
- [x] Phase 9 — Authentification JWT
- [x] Phase 10-11 — Dashboard admin
- [x] Phase 12 — Connexion frontend/backend
- [x] Phase 13 — Accessibilite, SEO de base, performance, documentation
- [x] Phase 14 — Dashboard admin v2 (voir section dediee ci-dessous)

## Dashboard admin v2

Extension du dashboard admin au-dela du CRUD de base (Phase 10-11) :

- **Connexion** : case "Se souvenir de moi" (session 30 jours au lieu de 1 jour), lien
  "Mot de passe oublie" -> reinitialisation par jeton avec verification de la force du
  mot de passe (majuscule/minuscule/chiffre/caractere special). Aucun service SMTP
  n'etant configure pour ce projet, le jeton de reinitialisation est affiche directement
  a l'ecran (mode demo, voir `authController.forgotPassword`) plutot qu'envoye par email.
- **Deconnexion automatique** apres 20 minutes d'inactivite, avec avertissement 2 minutes
  avant (`admin/assets/js/sessionTimeout.js`).
- **Commandes** : recherche (nom/n° commande), filtre par statut et par date, confirmation
  rapide (avec message automatique au client), envoi de message libre, suppression douce
  (archivage avec motif + restauration possible).
- **Messages de contact** : mêmes filtres, reponse par email (mailto), archivage avec motif,
  suppression definitive distincte de l'archivage.
- **Messagerie interne admin -> client** (`customer_messages`) : modeles de reponses-types
  reutilisables, historique complet par client, visible depuis la fiche client ou depuis
  une commande.
- **Fiche client** (`customer-detail.html`) : profil, edition des informations, historique
  des commandes et des messages en un seul endroit.
- **Journal d'audit** (`journal.html`) : trace en lecture seule des actions sensibles
  (confirmation/suppression de commande, envoi de message, modification client...) avec
  qui, quoi, quand.
- **Tableau de bord** : statistiques enrichies (commandes du mois, confirmations en
  attente, nouveaux messages) et mini-graphique des commandes des 7 derniers jours.
- **Cloche de notification** + horloge en temps reel dans la barre superieure, injectees
  automatiquement sur toutes les pages par `authGuard.js` (pas de duplication HTML).

Fonctionnalites explicitement laissees de cote (mentionnees comme "optionnelles/avancees"
dans le cahier des charges d'origine, hors perimetre raisonnable pour ce projet) : export
CSV/PDF, operations groupees, authentification a deux facteurs, mode sombre, envoi d'email
reel (necessiterait un service SMTP externe).

## Lancer le projet

### 1. Base de donnees MySQL

Importer le schema puis peupler la base :

```bash
mysql -u root < database/schema.sql
cd backend
cp .env.example .env   # puis renseigner DB_HOST/DB_PORT/DB_USER/DB_PASSWORD
npm install
npm run seed
```

Le seed cree un compte administrateur par defaut :
**admin@salamvision.ma / admin123** (mot de passe volontairement simple pour la démo/le développement — à changer en production).

> Si vous avez deja une base `salam_vision` initialisee avant l'ajout du "Dashboard admin
> v2" (messagerie, journal d'audit, archivage), appliquez la migration incrementale
> **sans perdre vos donnees existantes** :
> ```bash
> mysql -u root < database/migration_v2_admin_dashboard.sql
> ```
> `schema.sql` inclut deja ces tables pour une installation neuve — cette migration n'est
> utile que pour mettre a niveau une base existante.

### 2. Backend (API)

```bash
cd backend
npm run dev   # ou "npm start"
```

L'API demarre sur `http://locaelhost:5050` (port configurable dans `.env`).

### 3. Frontend

Le frontend est 100% statique : servez le dossier `frontend/` avec l'extension "Live Server"
de VS Code, ou tout serveur statique (`npx serve frontend`). Ouvrez ensuite :

- Site public : `frontend/index.html`
- Dashboard admin : `frontend/admin/login.html`

> Le frontend appelle l'API sur `http://localhost:5050/api` (voir `assets/js/services/api.js`
> et `admin/assets/js/api.js`). Le CORS backend autorise automatiquement toute origine
> `http://localhost:<port>` en developpement.
