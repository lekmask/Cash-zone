# CASH ZONE — Périmètre validé et audit préalable des retraits

**Date de décision : 5 décembre 2026**  
**Dépôt :** `lekmask/Cash-zone`  
**Branche de référence :** `main`  
**Statut :** addendum de référence ; remplace les décisions antérieures contradictoires du cahier des charges.

> En cas de divergence avec une ancienne version du cahier des charges, le présent document reflète la dernière décision explicite du propriétaire. Il fixe le périmètre produit, mais ne vaut ni preuve de fonctionnement de bout en bout, ni autorisation réglementaire, ni ordre de supprimer des données.

## 1. Décisions finales

### À GARDER — périmètre actif du produit

1. Telegram Mini App — interface principale de CASH ZONE, bot cible `@Czfr65bot`.
2. Profils utilisateurs et authentification sécurisée.
3. Missions rémunérées, avec validation vérifiable et crédit serveur.
4. Vidéos et publicités, avec récompense uniquement lorsqu'un partenaire autorise et confirme l'événement.
5. Portefeuilles distincts FREE, POKER et REWARD, avec grand livre traçable.
6. Roue de la fortune, tirage et crédit côté serveur.
7. Parrainage et commissions sur revenus éligibles vérifiés.
8. Bonus OWNER de 30 % sur les revenus bruts éligibles réellement encaissés et rapprochés.
9. Retraits, sans paiement simulé et avec statut de traitement vérifiable.
10. Poker gratuit multijoueur, avec jetons fictifs séparés de toute valeur monétaire.
11. Poker en argent réel — objectif conservé, mais fonction désactivée tant que fournisseur, autorisations, contrôles territoriaux, KYC/AML et jeu responsable ne sont pas validés.
12. Pronostics IA, avec sources fiables, probabilités, explications, horodatage et mesure de précision ; aucune garantie de résultat.
13. Assistant IA utilisateur — conservé dans le périmètre, avec accès, quotas et permissions limités ; ses capacités effectives doivent être vérifiées.
14. Contremaître et agents IA, avec outils autorisés, journalisation, contrôles d'accès et confirmations pour les actions sensibles.
15. Panel OWNER complet, avec contrôle serveur, permissions et journal d'audit.
16. Blomp multi-comptes pour le stockage extensible, sous contrôle OWNER et avec secrets conservés côté serveur.
17. Partenaires publicitaires et revenus PPC, uniquement après approbation partenaire, contrat, callback vérifié et rapprochement.
18. Autres jeux de casino — périmètre conservé, mais chaque jeu et chaque territoire doivent passer une validation juridique et fournisseur spécifique avant activation.
19. Liaison CENTRAL BLUMP — liaison indépendante par interfaces explicitement autorisées et Supabase ; CASH ZONE conserve sa propre identité, son dépôt et son backend. Aucun partage implicite de comptes, de secrets ou de données.

### À JETER — retrait du produit

- Applications natives iPhone et Android (projets natifs, binaires, publication App Store et Google Play).

**Portée exacte :** cela ne retire pas l'interface mobile responsive ni la compatibilité iPhone/Android dans Telegram. La Mini App reste une interface web hébergée, nécessaire au fonctionnement de Telegram. Aucun dossier natif n'a été trouvé à la racine du dépôt lors du contrôle (pas de répertoire `ios`, `android`, `capacitor` ou équivalent). Il n'y a donc pas de projet natif identifié à supprimer dans l'état inspecté.

- Deux catalogues de cartes cadeaux.

**Portée exacte :** les deux catalogues et leurs parcours commerciaux sortent du périmètre utilisateur et OWNER. Les tables, migrations, historiques, éventuelles commandes, références et fonctions liées restent préservés en l'état jusqu'à la fin de l'audit des dépendances. Aucun `DROP TABLE`, effacement de commande, purge de code cadeau ou suppression de migration n'est autorisé par cette décision seule.

### EN ATTENTE

- Application Web autonome indépendante de Telegram : aucune mise en avant, aucun parcours produit autonome ni publication dédiée avant une nouvelle décision. Le build web et l'hébergement nécessaires à la Telegram Mini App restent maintenus.

## 2. Contrôle de dépendances effectué en lecture seule

Le contrôle ci-dessous est un relevé ponctuel du dépôt et du projet Supabase. Il ne modifie aucune ressource.

| Élément contrôlé | Observation | Conséquence sûre |
|---|---|---|
| Dépôt / structure native | React + Vite ; aucun dossier natif `ios`, `android` ou `capacitor` dans les répertoires racine inspectés | Ne pas supprimer React/Vite, le responsive, les workflows ou l'hébergement web : ils servent à la Mini App Telegram. Retirer seulement un éventuel chantier natif futur des feuilles de route. |
| Cartes cadeaux — schéma | Tables `gift_catalogs`, `gift_cards`, `gift_orders` présentes ; relevé Supabase : 0 ligne dans chacune au moment du contrôle | Pas de données enregistrées dans ces trois tables à cet instant, mais conserver schéma et historique de migrations tant que la recherche complète des références et des dépendances n'est pas terminée. |
| Cartes cadeaux — frontend | `src/App.jsx` lit les trois tables, conserve un état catalogue/cartes et contient une fonction `purchaseGiftCard` | Le retrait d'un écran seul ne suffit pas. Il faut tracer les appels, états, boutons, permissions OWNER, fonctions SQL/Edge, tests et imports avant désactivation ciblée. |
| Portefeuilles / transactions | `profiles` : 2 lignes ; `wallets` : 3 ; `transactions` : 4 au relevé | Données réelles présentes : intouchables. Les tables et écritures financières ne doivent pas être modifiées par le retrait des catalogues cadeaux. |
| Retraits / conformité | `withdrawals` : 0 ligne ; `compliance_settings` : 1 ligne | Préserver les réglages de conformité et le modèle de retrait ; les retraits restent dans le périmètre. |
| Poker | Tables poker présentes ; `poker_provider_settings` contient 1 ligne | Préserver les réglages ; mode argent réel désactivé jusqu'aux validations nécessaires. |
| Agents / OWNER | `owner_agent_tasks` : 1 ; registre IA : 56 ; permissions attribuées : 618 ; liens assistant : 27 ; audit IA : 3 | Ces données de configuration et d'audit sont conservées ; ne pas assimiler le nombre de rôles à des agents tous opérationnels. |
| Telegram / OWNER | `telegram_accounts` : 1 ; `owner_telegram_links` : 1 ; `owner_account_members` : 1 | Préserver les associations existantes ; toute modification d'identité nécessite vérification serveur. |
| Blomp / mémoire | Tables `memory_storage_*` et `ai_memory_*` présentes ; relevé actuel à 0 ligne pour les tables mémoire listées | Conserver schéma, fonctions, politiques et audit ; la présence des tables ne prouve pas qu'un stockage externe est connecté et testé. |
| Pronostics IA / assistant | Fonctions Supabase `prediction-agent` et `private-chat` actives ; tables de quotas présentes | Conserver les modules et leurs garde-fous ; tester les secrets, quotas, sources et scénarios avant de déclarer les services opérationnels. |

### Limites du contrôle

- Le relevé Supabase est un instantané en lecture seule ; les nombres de lignes peuvent évoluer.
- Les zéros observés ne justifient pas de supprimer les tables ou migrations : des références applicatives, journaux, contraintes, vues, fonctions, sauvegardes ou commandes futures peuvent en dépendre.
- Les fichiers du dépôt, les demandes de fusion ouvertes et les ressources distantes ne sont pas tous fusionnés ou déployés ensemble.
- Le relevé des fonctions Edge au moment du contrôle comprend notamment `telegram-auth`, `owner-control-agent`, `owner-agent-worker`, `prediction-agent`, `private-chat`, `ayet-rewards`, `ai-memory`, `memory-cloud` et `blomp-account-manager`. Leur statut actif ne prouve pas à lui seul un parcours complet recetté.

## 3. Plan de retrait sans perte de données

### A. Applications natives iPhone / Android

1. Vérifier les workflows CI/CD, scripts, dépendances et secrets qui cibleraient un binaire natif.
2. Confirmer l'absence de projets natifs et de certificats/profils de signature gérés par le dépôt.
3. Retirer les tâches de publication native des documents de livraison.
4. Ne toucher ni au rendu responsive, ni au client React, ni à l'URL HTTPS de la Mini App.

### B. Catalogues de cartes cadeaux

1. Rechercher toutes les références à `gift_catalogs`, `gift_cards`, `gift_orders`, `purchaseGiftCard`, composants, routes, menus et actions OWNER.
2. Identifier fonctions SQL, Edge Functions, vues, triggers, RLS, politiques, contraintes, migrations et tâches planifiées dépendantes.
3. Vérifier les lignes et références dans la base au moment de la modification, puis sauvegarder et tester une restauration.
4. Préparer une désactivation réversible des écrans et des actions d'achat ; ne pas effacer les commandes ni les codes déjà délivrés.
5. Garder les tables et migrations en place en mode archivé/inactif tant qu'une revue complète ne démontre pas qu'elles peuvent être retirées sans effet de bord.
6. Tester que missions, vidéos, portefeuilles, retraits, parrainage et panel OWNER fonctionnent toujours après retrait de l'interface cadeau.

**Aucune suppression physique n'est exécutée dans cette mise à jour documentaire.** Une éventuelle suppression future exigera une migration séparée, une sauvegarde restaurable, une preuve d'absence de dépendances et une revue préalable.

## 4. Règles métier conservées

- Bonus OWNER : 30 % de revenus bruts éligibles, calculés uniquement sur les revenus effectivement encaissés et rapprochés. Définition comptable, sources éligibles, taxes, remboursements et frais restent à verrouiller avant activation.
- FREE / POKER : facteur de conversion précédemment décidé = 2 ; le sens, les unités et les limites doivent être explicités côté OWNER. Les jetons gratuits restent sans valeur monétaire.
- Roue : tirage côté serveur, probabilités totalisant exactement 100 %, crédit atomique et protection contre le rejeu.
- Parrainage : aucune commission sans événement de revenu vérifié, attribué et non annulé ; taux exact à confirmer.
- Retraits : aucun paiement réel avant contrat, prestataire, contrôles KYC/AML, conformité et rapprochement.
- Poker en argent réel et autres jeux de casino : conserver comme objectifs, mais désactiver tant que le cadre légal et le fournisseur ne sont pas validés pour chaque territoire.
- IA : clés et appels externes côté serveur ; quotas, sources, coûts et journaux ; aucune action sensible sans permission serveur et confirmation requise.
- CENTRAL BLUMP : liaison explicite via Supabase uniquement ; aucune fusion de projets ou de données par défaut.

## 5. Conditions d'acceptation avant changement du code

- [ ] Inventaire des références frontend, backend, SQL, RLS, triggers, Edge Functions et workflows terminé.
- [ ] Sauvegarde de la base et preuve de restauration disponibles.
- [ ] Aucune donnée utilisateur, aucun solde, aucune transaction et aucun journal supprimé.
- [ ] Parcours Telegram Mini App conservé et testé sur iPhone/Android.
- [ ] Écrans et actions des catalogues cadeaux désactivés sans casser les autres sections.
- [ ] Build, tests unitaires, contrôles RLS et tests de fumée réussis.
- [ ] PR revue et fusionnée seulement après résultats vérifiables.

## 6. État de cette mise à jour

Cette version formalise les décisions et les dépendances identifiées. Elle ne prétend pas que tous les modules sont déjà opérationnels et ne déclenche aucun déploiement, paiement, migration Supabase ou suppression de données.


## 7. Résultat complémentaire du traçage des cartes cadeaux — 5 décembre 2026

Le traçage du code a confirmé des dépendances concrètes qui interdisent une suppression rapide :

- `src/App.jsx` maintient les états `giftOrders`, `giftCatalogs` et `giftCards`.
- Au chargement, le frontend lit `gift_catalogs`, `gift_cards` et `gift_orders`.
- Le parcours utilisateur affiche les cartes, l'historique des commandes et appelle `purchaseGiftCard`.
- Le panneau OWNER comprend le formulaire de gestion des cartes et catalogues, l'activation/désactivation et la suppression de cartes.
- La migration initiale crée les trois tables et la fonction SQL `public.purchase_gift_card(p_gift_card uuid)`. Cette fonction verrouille la carte, vérifie le catalogue et le portefeuille, diminue le stock, crée une commande et écrit une transaction de portefeuille.
- La clé étrangère `gift_cards.catalog_id` référence `gift_catalogs.id` avec `ON DELETE CASCADE`. Supprimer un catalogue pourrait donc supprimer ses cartes liées ; les commandes référencent les cartes.
- Plusieurs migrations ultérieures renforcent les contrôles d'accès et d'achat : `20261202075627_require_auth_for_missions_and_gifts.sql` et la migration canonique `20261204175709_validate_active_gift_catalog_purchase.sql` (le doublon local strictement identique a été archivé hors du dossier des migrations).

**Conclusion technique :** le retrait des catalogues est un retrait de fonctionnalité, pas une suppression de tables. Il faut d'abord neutraliser les points d'entrée UI de façon réversible, vérifier les appels RPC et les droits OWNER, puis tester les autres parcours. La fonction de crédit/débit du portefeuille et la table `transactions` ne doivent pas être touchées par cette opération.

Au relevé de base effectué pendant cet audit, les trois tables cadeaux comptaient zéro ligne ; les tables `profiles`, `wallets` et `transactions` contenaient respectivement 2, 3 et 4 lignes. Ces chiffres sont un instantané, pas une garantie future. Ils justifient le maintien d'un contrôle avant toute migration ultérieure.
