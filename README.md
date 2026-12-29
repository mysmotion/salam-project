# Salam Vision

Latest pass: [8 September 2026](docs/final-stabilization-2026-09-08.md). Fresh API/source checks pass; current browser sign-off is blocked by unavailable browser access.

Navigation fix: clean URL compatibility redirects have been removed. Use real `.html` paths; restart `npx serve frontend` to load the current configuration. See [navigation-loop audit](docs/navigation-loop-fix-2026-09-08.md).

Customer accounts: registration, login, profile, order history and internal inbox
are documented in [Customer accounts](docs/customer-accounts.md), including migration,
API routes, security boundaries, URLs and integration-test instructions.

Salam Vision est une application e-commerce consacrée à l’électroménager au Maroc. Le projet réunit une boutique publique responsive, une API REST Express, une base MySQL et un espace d’administration protégé.

Ce dépôt constitue un Projet de fin d’année (PFA) à l’EMSI. Son catalogue final contient exactement **90 produits**, chacun avec une image locale réelle, un nom de marque/modèle, une description, des spécifications, un prix, un stock et des données de notation.

## Fonctionnalités

### Boutique publique

- Accueil, catalogue, catégories, marques, À propos, contact, FAQ, CGV et confidentialité.
- Recherche, filtres, tri et pagination du catalogue.
- Fiches produit par identifiant ou slug, avec produits similaires.
- Panier persistant dans le navigateur et revalidation serveur des prix et stocks.
- Checkout invité, calcul serveur des totaux et création atomique des commandes.
- Confirmation de commande après enregistrement dans MySQL.
- Paiement à la livraison uniquement pour les nouvelles commandes. Historique des anciens paiements conservé. Voir [paiements](docs/payments.md).
- Interface responsive avec un système visuel partagé.

### Administration

- Connexion JWT par cookie `httpOnly`, déconnexion et protection des routes.
- Tableau de bord et statistiques.
- CRUD produits, catégories et marques.
- Gestion des commandes, clients, messages, paramètres et journal d’activité.
- Archivage/restauration des données métier concernées.
- Réinitialisation sécurisée côté serveur : le jeton brut n’est ni stocké ni retourné au client. L’envoi par e-mail reste à connecter à un service SMTP.

## Architecture

```text
Navigateur (HTML/CSS/JavaScript ES modules)
        |
        | HTTP JSON + cookie httpOnly
        v
API Express : routes -> validation -> contrôleurs -> modèles
        |                                      |
        |                                      +-> images produit locales
        v
MySQL : catalogue, clients, commandes, messages, comptes et audit
```

Le détail des entités, clés étrangères et règles de suppression figure dans le [diagramme ER de la base](docs/database-erd.md).

Le frontend est statique et sans étape de compilation. `frontend/assets/js/config/apiBase.js` reprend toujours le nom d’hôte courant et utilise le port backend `5050`, indépendamment du port choisi par le serveur frontend. Ainsi, `localhost` appelle `localhost:5050` et une adresse LAN appelle la même adresse LAN sur `5050`. Une valeur explicite peut être injectée avec `window.SALAM_API_BASE_URL`.

Le backend suit une séparation routes/contrôleurs/modèles. Les routes valident les données avec `express-validator`; les contrôleurs portent les règles métier; les modèles utilisent des requêtes MySQL paramétrées. La création d’une commande et la décrémentation du stock s’effectuent dans une transaction.

## Technologies

| Couche | Technologies |
| --- | --- |
| Frontend | HTML5, CSS3, JavaScript natif, modules ES |
| Backend | Node.js, Express.js |
| Base de données | MySQL, `mysql2/promise` |
| Authentification | JWT, cookie `httpOnly`, `bcryptjs` |
| Sécurité | Helmet, CORS, limitation de débit, validation serveur |
| Développement | npm, Nodemon, Morgan |

## Structure du projet

```text
SALAM_PROJECT/
|-- frontend/
|   |-- index.html                    # Accueil
|   |-- pages/                        # Pages publiques
|   |-- admin/                        # Tableau de bord
|   `-- assets/
|       |-- css/                      # Tokens, composants et pages
|       |-- fonts/                    # Polices locales
|       |-- images/                   # Images de catégories et produits
|       `-- js/                       # Configuration, services et modules
|-- backend/
|   |-- server.js                     # Point d’entrée HTTP
|   |-- .env.example                  # Configuration documentée
|   |-- src/
|   |   |-- routes/                   # Carte des endpoints REST
|   |   |-- controllers/              # Règles métier
|   |   |-- models/                   # Accès MySQL paramétré
|   |   |-- middleware/               # Auth, validation et erreurs
|   |   `-- config/                   # Pool MySQL
|   |-- scripts/
|   |   |-- importOfficialCatalog.js  # Import transactionnel du catalogue
|   |   |-- verifyFinalCatalog.js     # Audit exécutable des 90 produits
|   |   |-- seed.js                   # Réinitialisation de démonstration
|   |   `-- lib/finalCatalogPolicy.js # Politique reproductible des 90 IDs
|   `-- database/official/            # Sources du catalogue
|-- database/
|   |-- schema.sql                    # Schéma complet
|   `-- migration_v2_admin_dashboard.sql
`-- docs/screenshots/                 # Captures de démonstration
```

## Base de données

| Table | Rôle et relations principales |
| --- | --- |
| `users` | Comptes administratifs, mots de passe bcrypt |
| `categories` | Référencée par `products.category_id` |
| `brands` | Référencée par `products.brand_id` |
| `products` | Catalogue, prix, stock, image, notes et spécifications JSON |
| `customers` | Clients invités, reliés aux commandes |
| `orders` | En-têtes de commande, reliés à `customers` |
| `order_items` | Lignes reliées aux commandes; produit nullable pour conserver l’historique |
| `contact_messages` | Messages entrants du formulaire public |
| `customer_messages` | Messages admin vers client, commande facultative |
| `message_templates` | Réponses types de l’administration |
| `audit_logs` | Traçabilité des actions sensibles |
| `password_resets` | Empreintes SHA-256 de jetons temporaires à usage unique |
| `settings` | Paramètres globaux du site |

Les clés étrangères et règles `ON DELETE` sont définies dans `database/schema.sql`.

## Prérequis

- Node.js et npm.
- MySQL en fonctionnement.
- MySQL CLI, Workbench ou un outil équivalent pour importer le schéma.
- Un serveur statique pour `frontend/` (PHP/XAMPP, Live Server, etc.).

## Installation

```bash
cd backend
npm ci
```

Créez la configuration locale :

```powershell
Copy-Item .env.example .env
```

Exemple minimal :

```dotenv
PORT=5050
NODE_ENV=development
CLIENT_URL=http://127.0.0.1:3000
CLIENT_URLS=

DB_HOST=127.0.0.1
DB_PORT=3307
DB_USER=root
DB_PASSWORD=
DB_NAME=salam_vision

JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d

LOGIN_RATE_LIMIT_WINDOW_MS=900000
LOGIN_RATE_LIMIT_MAX=10
RESET_RATE_LIMIT_WINDOW_MS=3600000
RESET_RATE_LIMIT_MAX=5
```

`CLIENT_URLS` accepte des origines supplémentaires séparées par des virgules, par exemple `http://192.168.1.20:3000`. Ne versionnez jamais `.env` ni un secret réel.

## Initialisation et catalogue final

Importez d’abord le schéma :

```bash
mysql -h 127.0.0.1 -P 3307 -u root -p
```

```sql
SOURCE database/schema.sql;
```

Pour remplacer uniquement le catalogue sans effacer les comptes, clients ou commandes :

```bash
cd backend
npm run import:catalog
npm run verify:catalog
```

Sur une base existante créée avant cette stabilisation, appliquez les migrations idempotentes :

```bash
npm run migrate:accounts
npm run migrate:admin-sessions
```

La source contient 150 produits. La politique finale retire 59 produits sans image réelle puis le produit SQL **ID 15 — Beko DFN6832 — Lave-vaisselle 12 couverts**, candidat le moins complet parmi les 91 produits illustrés. Le résultat reproductible est de **90 produits**, sans réattribuer les IDs conservés.

`npm run verify:catalog` contrôle le total, les IDs attendus, les fichiers image, noms et descriptions uniques, spécifications, prix, stock, notes, catégories et marques.

Pour recréer entièrement une base locale de démonstration :

```bash
cd backend
npm run seed
```

> `npm run seed` vide les tables applicatives avant de les repeupler. Ne l’utilisez que sur une base locale ou jetable.

## Lancement

Terminal 1 — backend :

```bash
cd backend
npm run dev
```

Terminal 2 — frontend sur le port 3000 :

```bash
npx serve frontend -l 3000
```

Routing: `frontend/` is the web root. Use explicit `.html` paths. Only `/` internally serves `/index.html`; extensionless inner routes are intentionally unsupported. No JavaScript route redirect is used.

Le fichier `frontend/serve.json` conserve les extensions `.html`. Utilisez `/admin/index.html` pour acc?der ? l?administration.

Alternative avec XAMPP/PHP :

```powershell
& 'C:\xampp\php\php.exe' -S 0.0.0.0:3000 -t frontend
```

Adresses locales finales (remplacez `3000` par le port affiché par `serve`, par exemple `53653`) :

- Boutique : `http://localhost:3000/`
- Catalogue : `http://localhost:3000/pages/produits.html`
- Tableau de bord admin : `http://localhost:3000/admin/index.html`
- Connexion admin : `http://localhost:3000/admin/login.html`
- Administration : `http://localhost:3000/admin/index.html`
- API : `http://localhost:5050/api`
- Santé API : `http://localhost:5050/api/health`
- Compte client : `http://localhost:3000/pages/compte.html`
- Connexion client : `http://localhost:3000/pages/connexion.html`

Pour tester depuis un téléphone, servez le frontend sur toutes les interfaces, ajoutez son origine LAN à `CLIENT_URLS`, puis ouvrez `http://ADRESSE_IP_DU_PC:PORT_FRONTEND/`. La connexion admin se trouve à `http://ADRESSE_IP_DU_PC:PORT_FRONTEND/admin/login.html` et le frontend appellera automatiquement `http://ADRESSE_IP_DU_PC:5050/api`. Le port frontend choisi et le port `5050` doivent être autorisés sur le réseau local.

`frontend/` est la racine servie : n’ajoutez jamais `/frontend` dans l’URL du navigateur. Utilisez les noms de fichiers `.html` explicites dans les liens et redirections admin.

## Accès administrateur de démonstration

Après `npm run seed` :

```text
E-mail : admin@salamvision.ma
Mot de passe : admin123
```

Ces identifiants sont réservés à la démonstration. Modifiez le mot de passe et `JWT_SECRET` avant toute exposition publique.

## Sécurité appliquée

- Hash bcrypt des mots de passe.
- JWT transmis uniquement par cookie `httpOnly`, `sameSite=lax` et `secure` en production.
- Révocation immédiate des sessions administratives et clientes lors de la déconnexion ou d’un changement de mot de passe.
- Routes d’administration protégées par rôle.
- Limitation des tentatives de connexion et de réinitialisation.
- En-têtes HTTP Helmet et politique CORS explicite.
- Corps JSON limité à 100 Ko.
- Validation serveur renforcée et requêtes SQL paramétrées.
- Messages d’erreur SQL normalisés sans fuite interne.
- Jetons de réinitialisation hachés en base et jamais retournés par l’API.

## Pages principales

| Espace | Page | Chemin |
| --- | --- | --- |
| Public | Accueil | `frontend/index.html` |
| Public | Catalogue | `frontend/pages/produits.html` |
| Public | Fiche produit | `frontend/pages/produit.html` |
| Public | Catégories / marques | `frontend/pages/categories.html`, `frontend/pages/marques.html` |
| Public | Panier / commande | `frontend/pages/panier.html`, `frontend/pages/checkout.html` |
| Public | À propos / contact | `frontend/pages/a-propos.html`, `frontend/pages/contact.html` |
| Admin | Connexion / tableau de bord | `frontend/admin/login.html`, `frontend/admin/index.html` |
| Admin | Catalogue | `frontend/admin/produits.html`, `frontend/admin/categories.html`, `frontend/admin/marques.html` |
| Admin | Opérations | `frontend/admin/commandes.html`, `frontend/admin/clients.html`, `frontend/admin/messages.html` |
| Admin | Paramètres / audit | `frontend/admin/parametres.html`, `frontend/admin/journal.html` |

## Captures d’écran

| Accueil | Catalogue | Connexion administration |
| --- | --- | --- |
| [Voir](docs/screenshots/accueil.png) | [Voir](docs/screenshots/catalogue.png) | [Voir](docs/screenshots/admin-login.png) |

| Commande créée | Compte client | Fiche client admin | Paramètres admin |
| --- | --- | --- | --- |
| [Voir](docs/screenshots/checkout-confirmation.png) | [Voir](docs/screenshots/customer-account.png) | [Voir](docs/screenshots/admin-client.png) | [Voir](docs/screenshots/admin-settings.png) |

Les quatre dernières captures proviennent du parcours navigateur automatisé final. Les enregistrements de test visibles dans ces captures ont été supprimés après validation.

## Vérification finale

Avec le backend et le frontend déjà lancés, les contrôles reproductibles se lancent depuis `backend/` :

```powershell
npm run test:accounts
npm run test:stabilization
npm run test:frontend
npm run verify:catalog
```

Le parcours Chrome complet est documenté dans le [rapport de stabilisation](docs/stabilization-audit-2026-09-07.md). Son résultat machine est conservé dans [browser-completion-results.json](docs/browser-completion-results.json); le test crée puis supprime ses propres comptes et commande et restaure le stock.

## Limites connues et évolutions possibles

- Conserver le paiement à la livraison uniquement ; fonctionnement et tests dans [docs/payments.md](docs/payments.md).
- Ajouter un service SMTP/transactionnel pour distribuer les liens de réinitialisation et les notifications.
- Ajouter une table et un parcours de collecte d’avis vérifiés; les notes actuelles appartiennent aux données de catalogue.
- Ajouter une suite E2E navigateur automatisée et une chaîne d’intégration continue.
- Ajouter le téléversement/optimisation d’images depuis l’administration.
- Ajouter une authentification à deux facteurs pour les comptes administratifs.

## Contexte académique

- Établissement : École Marocaine des Sciences de l’Ingénieur (EMSI).
- Cadre : Projet de fin d’année (PFA).
- Projet : Salam Vision.
- Auteur : Marwane (seul prénom identifiable dans le chemin de travail; nom complet non communiqué).
- Encadrant : non communiqué dans les sources du projet.
- Année universitaire : 2025–2026; audit finalisé en septembre 2026.
