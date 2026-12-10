# CASH ZONE — sécurité du portefeuille POKER de démonstration

Date : 9 décembre 2026  
Statut : analyse et recette candidate uniquement. Aucun solde, portefeuille, RPC ou déploiement n'a été modifié.

## Faits vérifiés sur la branche main

- La migration `20261130193643_008_simulated_poker_deposits.sql` expose `public.simulate_poker_deposit(numeric)` à `authenticated` seulement (révocation à `public` et `anon`).
- La fonction exige une session, accepte seulement 100, 500 ou 1000, verrouille le portefeuille POKER de l'utilisateur, crédite le solde et écrit une transaction `SIMULATED_DEPOSIT` avec `simulation=true` et `payment_processed=false`.
- La fonction ne vérifie pas de plafond cumulatif, de quota quotidien ou de feature flag serveur : un utilisateur authentifié peut rappeler la fonction plusieurs fois.
- `src/App.jsx` présente ces crédits comme « jetons sans valeur monétaire, non retirables et non convertibles en récompenses », et les propose comme « jetons test ».
- Le portefeuille POKER est distinct des portefeuilles FREE et REWARD. Le parcours de retrait examiné utilise le portefeuille REWARD; la conversion examinée va de FREE vers POKER (ratio 2:1), pas de POKER vers FREE.
- Le jeu Casino présenté par l'interface est explicitement en démonstration. La section poker réel affiche `ARGENT RÉEL DÉSACTIVÉ`; le parcours de poker externe est proposé en mode FREE.
- Le smoke test UX vérifie actuellement l'existence de la RPC de démonstration, l'authentification, les montants fixes et la métadonnée `payment_processed=false`, mais ne teste pas le nombre de crédits cumulés ni les interdictions de conversion/retrait côté base.

## Conclusion calibrée

Dans le flux actuel inspecté, ces crédits sont présentés comme des jetons fictifs; ils sont séparés du portefeuille REWARD et aucun paiement réel n'est déclenché. Ce n'est pas une preuve d'un retrait possible des jetons POKER aujourd'hui.

Le point à verrouiller est l'absence de limite serveur et le risque de réutilisation accidentelle du portefeuille POKER dans un futur parcours à valeur réelle. Il faut préserver une séparation stricte entre jetons de démonstration, points FREE, récompenses REWARD et tout éventuel portefeuille d'un partenaire licencié.

## Proposition de durcissement avant évolution du poker

1. Maintenir le poker argent réel désactivé tant que la conformité et le partenaire ne sont pas validés.
2. Ajouter un réglage serveur explicite `POKER_DEMO_ENABLED` désactivé par défaut hors environnement de démonstration.
3. Définir un plafond de crédits test par utilisateur et par période, stocké et contrôlé côté serveur; ne pas se fier à l'interface.
4. Exiger que la fonction ne crédite que le portefeuille POKER de démonstration et refuse si un portefeuille de valeur réelle ou partenaire est ciblé.
5. Conserver la métadonnée de simulation, la référence idempotente et un audit de chaque attribution.
6. Garantir que les RPC de retrait n'acceptent jamais POKER/jetons simulés; les RPC de conversion ne doivent pas transformer POKER en FREE ou REWARD.
7. Pour tout poker partenaire, utiliser un ledger distinct, des callbacks signés, une idempotence serveur et une réconciliation indépendante; ne jamais convertir les crédits de démonstration en fonds partenaires.
8. Ne pas supprimer la fonction existante ni modifier les soldes : proposer un correctif dédié après validation de la cible produit.

## Tests isolés requis

| Test | Résultat attendu |
|---|---|
| Anonyme appelle la RPC | Refus |
| Utilisateur A crédite 100/500/1000 | Crédit POKER de démonstration uniquement |
| Montant non autorisé, nul, négatif ou décimal non prévu | Refus |
| Utilisateur A tente de créditer le wallet de B | Impossible; la RPC n'accepte aucun user_id |
| Répétitions au-delà du plafond proposé | Refus serveur |
| POKER simulé utilisé pour demander un retrait | Refus; aucun débit REWARD |
| POKER simulé utilisé pour conversion FREE/REWARD | Refus |
| Achat carte cadeau avec POKER simulé | Refus |
| Dépôt réel ou partenaire sans callback signé | Refus |
| Callback partenaire dupliqué ou rejoué | Une seule écriture |
| Panne au milieu d'une opération partenaire | Réconciliation idempotente, pas de crédit fantôme |

## Décisions et blocages

- Le cahier des charges consolidé mentionne le poker gratuit et maintient l'argent réel désactivé en attente de validation réglementaire et partenaire.
- Ne pas réutiliser le portefeuille POKER de démonstration comme ledger de fonds réels.
- Toute modification du plafond ou du comportement de la fonction doit passer par une branche/PR dédiée, des tests pgTAP et une validation OWNER.
- Aucune migration, donnée, solde, ACL, secret, configuration ou déploiement n'a été modifié dans cette passe.
