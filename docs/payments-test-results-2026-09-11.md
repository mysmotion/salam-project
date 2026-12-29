# Vérification paiements — 11 septembre 2026

**Archive de la préparation sandbox antérieure.** À la demande du propriétaire, le runtime est désormais entièrement simulé pour le PFA. Voir [fonctionnement actuel et nouveaux tests](payments.md). Les résultats ci-dessous ne décrivent pas la version courante.

Relevé des sorties observées dans cette session, rédigé après exécution (ce fichier n'est pas une sortie automatique du runner). Heure de référence relevée : 2026-09-11 02:32:33 UTC.

## SQL et HTTP réels, prestataire de test local

Commande depuis `backend` : `node --test --test-isolation=none scripts/testPayments.js`.

Dernière exécution observée avant ce relevé : exit 0, durée 16120.6764 ms ; **15 tests, 15 pass, 0 fail**, aucune annulation ni test ignoré. Le compte de 15 comprend le test racine et 14 sous-tests.

Scénarios réussis : carte désactivée sans écriture, rejet du mode live, rejet de données carte locales ; calcul monétaire et rollback ; trois créations concurrentes avec une même clé ; signature sur octets bruts, corps altéré, signature absente/périmée, montant/devise/session/environnement incohérents et absence de capture ; doublons concurrents et événements désordonnés ; refus/annulation/expiration avec stock restitué une fois ; capture tardive en revue ; panne lors d'annulation ; timeout de création avec session existante et reprise après redémarrage du service ; abandon et réconciliation ; propriété client, visibilité admin et restriction d'expédition/suppression ; COD avec et sans clé ; régressions existantes.

Sorties des scripts existants, exécutés en enfants **sur la même base temporaire** :

```text
PASS: 58 HTTP checks, bcrypt storage, cookie flags, order ownership/snapshot, guest checkout, admin separation, inbox, logout revocation and rate limiting.
PASS account count, auth, linked customer/product protection, line cascade, preserved message, sent-message/customer/template deletion, count refresh
```

Sources : `backend/scripts/testPayments.js`, `backend/scripts/paymentFixtures.js`, `backend/scripts/testCustomerAccounts.js`, `backend/scripts/testAdminDeletes.js`.

Le harness importe le schéma dans une nouvelle base au nom strictement contrôlé, applique deux fois la migration, insère uniquement des fixtures et supprime cette base en `finally`. Aucun prestataire externe n'est appelé. L'HMAC est propre au fixture. Les premiers essais confinés ont rencontré `spawn EPERM` avec le runner puis les scripts enfants ; l'exécution autorisée avec processus enfants a ensuite réussi. Ces erreurs d'environnement ne sont pas des réussites de test et ne sont pas masquées.

## Modules frontend

`node --test --test-isolation=none scripts/testPaymentUI.mjs` : exit 0, **5 tests, 5 pass, 0 fail**, durée observée 43.1355 ms.

- Double clic : une seule requête, clé persistée avant envoi.
- Réponse perdue : même clé ; stockage indisponible : aucune soumission.
- Panier conservé pour états non aboutis/revue/historiques ; vidé uniquement après paiement confirmé ou COD et correspondance du panier ; nouveau panier préservé.
- Query navigateur `payment=success&paid=true` : aucune confirmation ni création, message français explicite.
- Carte indisponible : envoi bloqué ; absence des champs PAN/CVV/expiration dans le HTML.

Sources : `backend/scripts/testPaymentUI.mjs` exécute les modules checkout et checkoutAttempt réels avec un DOM/API de test. Ce n'est pas un navigateur ni un sandbox bancaire.

`node scripts/testAccountArea.mjs` : exit 0, PASS (profil, historique/détail, messages, erreurs, échappement, navigation, déconnexion/redirection). `node scripts/testRegistrationForm.mjs` : exit 0, PASS (succès avant redirection, double soumission, erreurs et invalidité sans redirection). Ces deux scripts utilisent aussi des fixtures DOM/API.

## Migration et contrôle navigateur

`node scripts/migratePayments.js` sur la configuration locale existante : exit 0, sortie `Payment schema ready; historical payments remain unverified.` Migration additive, aucun historique marqué payé.

Chrome local, aperçu statique sur `127.0.0.1:3000`, chemin `/pages/checkout.html?payment=success` : avertissement français « ce retour ne prouve pas un paiement » observé, option Visa/Mastercard indisponible, aucun champ carte. Aucune commande n'a été soumise dans le navigateur. Le premier accès avant lancement de l'aperçu a renvoyé `ERR_CONNECTION_REFUSED`, puis le contrôle a pu être effectué. Le contrôle visuel a révélé un titre insuffisamment contrasté, corrigé dans le CSS du checkout.

## Limites à conserver dans tout rapport

Contrôle final du titre : texte blanc sur fond bleu marine observé après correction, avertissement lisible. [Capture de contrôle local](screenshots/payment-return-untrusted-2026-09-11.jpg). Le navigateur était affiché dans une fenêtre d'environ 940 × 810 pixels ; ce contrôle ne couvre pas toutes les tailles d'écran.

Contrôles complémentaires : `node --check` réussi sur 15 fichiers backend concernés ; `git diff --check` sans erreur d'espacement. L'exécution initiale de ces contrôles via enfants Node a rencontré `EPERM` ; l'appel direct depuis PowerShell a réussi. Endpoint local `GET /api/payments/availability` : HTTP 200, `cardAvailable: false`, `mode: sandbox`.

Ces résultats prouvent le comportement local testé, pas un encaissement Visa/Mastercard. Absence de credentials et de protocole officiel marchand : aucun test Naps/Payzone, aucun 3DS bancaire, aucun webhook bancaire réel, aucune capture ni règlement MAD vérifié. Ni mobile complet ni parcours bancaire E2E testé. Aucune activation live et aucun débit réel.
