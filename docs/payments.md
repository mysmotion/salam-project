# Paiement à la livraison uniquement

État du 11 septembre 2026. Cette version remplace le checkout carte simulée : **toute nouvelle commande doit utiliser le paiement à la livraison**. Aucun prestataire ni encaissement en ligne.

## Interface et serveur

Le checkout affiche sans sélecteur : **Paiement à la livraison** — **Réglez votre commande à la réception.** Les options carte, coordonnées fictives, logos et gestion du choix de paiement ont été retirés. La mise en page française bleu marine/bleu est conservée.

Le frontend envoie explicitement `paymentMethod: livraison`. `POST /api/orders` et le service transactionnel refusent les autres valeurs, notamment `carte`, avec HTTP 422 avant création d'une commande ou modification du stock. L'endpoint de compatibilité `/api/payments/availability` renvoie `cardAvailable: false, mode: livraison`.

Le serveur continue à calculer prix, remises et frais depuis la base, à verrouiller les produits, à valider le stock et à créer client/commande/lignes dans une transaction. Le stock est déduit une seule fois pour une même clé de commande. Les nouvelles commandes portent `payment_status=unpaid`, `payment_environment=none` : elles sont enregistrées, pas payées en ligne.

La confirmation n'est affichée qu'après réponse réussie du backend. Elle reprend le numéro et le montant serveur et indique le paiement à la livraison. L'historique client, les détails et listes admin utilisent le même libellé partagé. Les opérations logistiques et contrôles d'accès existants sont conservés.

## Historique préservé

Aucune migration ni réécriture des commandes existantes n'a été effectuée pour ce changement. Les valeurs historiques carte/simulation/sandbox restent dans le schéma et sont affichées comme telles, sans les transformer en paiements à la livraison. La lecture d'un ancien reçu reste possible. Seule la création de nouvelles commandes est limitée au COD.

## Résultats de tests

Relevé des exécutions de cette session, depuis `backend` :

- `node --test --test-isolation=none scripts/testPayments.js` : **8 tests réussis, 0 échec**, test racine inclus ; durée 13134.4733 ms. Base SQL temporaire créée puis supprimée, aucune commande de test ajoutée à la base métier.
- Couverture HTTP/SQL : rejet carte sans écriture, total recalculé à **261 DH** malgré un prix client falsifié, déduplication de trois créations concurrentes, diminution du stock une fois, quantité/stock insuffisants et rollback, récupération de commande, historique/propriété client, détail/transitions/suppression admin, paiement COD impayé et absence de session bancaire, conservation d'une commande carte historique.
- Cette suite inclut les **58 contrôles HTTP clients existants** et la régression des suppressions admin : PASS pour les deux.
- `node --test --test-isolation=none scripts/testPaymentUI.mjs` : **5 tests réussis, 0 échec**, durée 59.3825 ms. Vérification de l'envoi COD sans sélecteur, absence de confirmation pendant l'attente serveur, confirmation et nettoyage du panier après succès, double clic, erreur réseau, reprise avec même clé, stockage indisponible, panier modifié conservé et retour navigateur non fiable.
- `node scripts/testAccountArea.mjs` : PASS, notamment historique/détail, erreurs, navigation et contrôle d'accès côté module.
- Vérification syntaxique du checkout et `git diff --check` : sans erreur. API locale : HTTP 200, carte désactivée, mode livraison.

Les contrôles frontend exécutent les modules réels avec des fixtures DOM/API ; ils ne constituent pas un nouveau parcours visuel complet dans un navigateur. Les anciens rapports sandbox/simulation sont des archives, pas la description de cette version.

Sources principales : `frontend/pages/checkout.html`, `frontend/assets/js/pages/checkout.js`, `frontend/assets/js/utils/paymentStatus.js`, `backend/src/routes/orderRoutes.js`, `backend/src/payments/service.js`, `backend/scripts/testPayments.js`, `backend/scripts/testPaymentUI.mjs`.
