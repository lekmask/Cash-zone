# Architecture générale — CASH ZONE + CENTRAL BLUMP

**Référence : 5 décembre 2026**  
**Dépôt applicatif CASH ZONE :** `lekmask/Cash-zone`, branche `main`  
**Règle absolue :** deux systèmes indépendants, reliés uniquement par une passerelle Supabase explicitement autorisée.

## 1. Vue d'ensemble

CASH ZONE est le produit destiné aux utilisateurs. CENTRAL BLUMP est un système autonome de stockage, de mémoire et d'agents propres à Blomp. Ils ne constituent pas une seule application ni une seule base de données.

```text
Téléphone A ─┐
             ├── même compte CASH ZONE ── Telegram Mini App / client web
Téléphone B ─┘                                  │
                                                ▼
                                      Supabase CASH ZONE
                                      Auth, profils, wallets,
                                      missions, revenus, OWNER,
                                      Contremaître et agents CZ
                                                │
                                      passerelle autorisée
                                      messages/API via Supabase
                                                │
                                                ▼
                                      Supabase CENTRAL BLUMP
                                      identités et permissions Blump,
                                      agents Blump, assistants,
                                      mémoires, fichiers, tâches,
                                      sauvegardes, audits et stockage
                                                │
                                                ▼
                                      comptes de stockage externes
                                      ajoutés et validés par OWNER
```

Le schéma décrit l'architecture cible. Il ne prouve pas que chaque liaison, compte fournisseur ou scénario de synchronisation a déjà été recetté.

## 2. Deux téléphones : un compte, deux appareils

- Les deux téléphones utilisent le même compte utilisateur CASH ZONE ; il ne faut pas créer un second compte pour le deuxième téléphone.
- Chaque téléphone garde sa propre session et son identité d'appareil. Une session n'est pas copiée ou partagée entre appareils.
- Les données métier partagées (profil, portefeuilles, missions, parrainage et paramètres autorisés) résident côté serveur dans Supabase CASH ZONE.
- Les changements effectués sur un appareil doivent devenir visibles sur l'autre par relecture serveur et, lorsque le module le permet, par Supabase Realtime.
- Les fichiers et mémoires Blump ne sont accessibles qu'aux identités et permissions autorisées par CENTRAL BLUMP.
- Un appareil perdu doit pouvoir être révoqué sans supprimer le compte ni déconnecter obligatoirement l'autre appareil.

**État de validation :** le partage d'un même compte et le stockage serveur sont l'architecture retenue. La synchronisation instantanée de chaque écran et de chaque module entre deux téléphones n'est pas certifiée tant qu'un test réel A→B et B→A n'a pas été effectué sur les deux appareils. Ne pas annoncer une synchronisation universelle déjà opérationnelle avant cette recette.

## 3. Frontière entre les deux systèmes

### CASH ZONE

- Produit, interface Telegram Mini App, profils utilisateurs et authentification CASH ZONE.
- Portefeuilles FREE, POKER et REWARD, transactions et retraits.
- Missions, vidéos/récompenses, roue et parrainage.
- Contremaître CASH ZONE, assistants et agents propres à CASH ZONE.
- Panel OWNER et permissions métier.
- Base Supabase : projet `cash-zone`, région `eu-west-3`, référence `gsybqmxspsuvtypmhtwr`, état observé `ACTIVE_HEALTHY`.
- Au relevé du 5 décembre : 14 Edge Functions actives, dont `blomp-account-manager` v2, `memory-cloud` v2 et `ai-memory` v3 pour la partie intégration côté CASH ZONE.

### CENTRAL BLUMP

- Produit autonome ; il ne contient pas les agents CASH ZONE.
- Il héberge uniquement ses propres agents Blump, assistants, mémoires, tâches, objets de fichiers, sauvegardes, audits, approbations et comptes de stockage.
- Une IA de liaison peut échanger avec le Contremaître CASH ZONE, mais uniquement par messages/API autorisés via Supabase. Elle transmet des demandes, statuts, rapports, erreurs et résultats autorisés ; elle ne fusionne pas les deux systèmes.
- Base Supabase distincte : projet `central-blump`, région `eu-west-3`, référence `mudinaanjnmzsnqeqfvo`, état observé `ACTIVE_HEALTHY`.
- Les données applicatives sont dans le schéma privé `blump_private` (agents, assistants, mémoires, événements d'audit, sauvegardes, fichiers, messages d'intégration, approbations OWNER, invitations, adhésions, paramètres, comptes de stockage, tâches et transferts).
- Six migrations distantes étaient enregistrées au relevé. Une Edge Function `claim-owner-invite` était active.
- Ce projet Supabase est un backend ; sa présence ne signifie pas qu'une interface publique CENTRAL BLUMP est déjà publiée.

## 4. Séparation des identités et des secrets

- Les deux projets conservent leurs propres identifiants, rôles, politiques, secrets, journaux et données.
- **Consigne OWNER : CENTRAL BLUMP est le système désigné pour la gestion des secrets.** Cette responsabilité ne fusionne pas les deux projets : toute utilisation par CASH ZONE doit passer par une passerelle serveur explicite, authentifiée, limitée, auditée et validée en AAL2.
- **Blomp FTP/S3 reste un stockage de fichiers et de mémoires**, distinct de CENTRAL BLUMP. Les noms Blomp et BLUMP ne désignent pas le même composant.
- **Écart technique actuel à ne pas masquer :** le gestionnaire de comptes Blomp de CASH ZONE conserve encore les identifiants techniques et la clé de chiffrement des comptes de stockage dans Supabase Vault via `vault_secret_id`, afin d'amorcer les connexions Blomp. Ce coffre technique n'est pas encore remplacé par une intégration CENTRAL BLUMP. Ne supprimer ni migrer ces entrées avant d'avoir conçu la passerelle, validé la rotation et réussi un test de restauration.
- Les interfaces et exports d'architecture n'affichent jamais les valeurs de secrets ; seuls les noms de services, références opaques, états et journaux non sensibles peuvent être visibles.

- Aucune clé `service_role`, clé fournisseur, jeton Telegram ou mot de passe Blomp ne doit être partagé entre le navigateur et les projets.
- Aucun accès direct d'un téléphone au stockage fournisseur : les opérations passent par les fonctions serveur, les contrôles OWNER/MFA et les permissions correspondantes.
- La passerelle doit authentifier l'appelant, vérifier la portée et l'autorisation, limiter les données transmises, journaliser l'opération et exiger une approbation OWNER pour les actions sensibles.
- Les agents Blump ne peuvent pas accéder aux soldes, transactions ou secrets CASH ZONE ; les agents CASH ZONE ne sont pas hébergés dans Blump.

## 5. Surfaces de publication confirmées

| Surface | Rôle | État observé |
|---|---|---|
| GitHub `main` | Code source de référence CASH ZONE | À jour après PR #245 et commit de préservation du Worker |
| GitHub Pages | Hébergement web HTTPS du client Mini App / publication de secours | Publication et vérification HTML/JS/CSS réussies |
| Telegram `@Czfr65bot` | Entrée utilisateur prévue pour la Mini App | Fonctions serveur actives ; URL BotFather et test réel de lancement à confirmer |
| Cloudflare Worker `cash-zone` | Cible d'hébergement envisagée | Worker existant préservé ; aucune bascule ou mise à jour non approuvée |
| Supabase CASH ZONE | Backend du produit | Projet actif ; fonctions serveur observées |
| Supabase CENTRAL BLUMP | Backend autonome Blump | Projet actif ; schéma privé et fonction d'invitation observés |
| Web autonome séparé | Application distincte hors Telegram | En attente de décision ; ne pas la déclarer publiée |
| Applications natives iOS/Android | Binaires et publication stores | Hors périmètre validé ; aucune publication native à annoncer |

URL Pages actuellement publiée : https://lekmask.github.io/Cash-zone/

La page GitHub Pages sert le client web requis pour Telegram ; cela ne signifie pas qu'une application Web autonome distincte a été lancée. La configuration BotFather doit pointer vers l'URL de production validée. Le Worker Cloudflare ne doit pas être remplacé par le workflow Pages.

## 6. État fonctionnel : présence ≠ fonctionnement complet

Les règles métier et les dépendances des modules sont détaillées dans [la carte projet](./PROJECT-MAP.md) et le [registre des intégrations](./integrations/README.md).

- Les profils, sessions et portefeuilles sont conservés côté CASH ZONE ; ne jamais réinitialiser les soldes ou transactions pour tester la synchronisation.
- Les missions et vidéos ne génèrent une récompense que si un fournisseur valide un événement signé et rapproché.
- Le bonus OWNER reste de 30 % des revenus bruts éligibles réellement encaissés et rapprochés.
- Les retraits et paiements réels exigent un prestataire contractuel et des contrôles KYC/AML.
- Le poker réel et les jeux d'argent restent désactivés tant que l'autorisation française applicable, le fournisseur, les contrôles territoriaux et le jeu responsable ne sont pas validés.
- Les pronostics météo sont présents ; les pronostics sportifs restent bloqués sans source autorisée.
- Les fonctions IA déployées ne prouvent pas à elles seules que les secrets fournisseurs, modèles, quotas et coûts sont configurés.
- Les comptes Blomp ne doivent pas être considérés comme créés ou opérationnels avant ajout sécurisé, vérification des droits/capacités et test de stockage aller-retour.
- Les catalogues de cartes cadeaux sont sortis du périmètre utilisateur, mais leurs tables et historiques sont conservés pour ne pas casser les dépendances.

## 7. Recette obligatoire de synchronisation des deux téléphones

À effectuer avec deux appareils physiques et le même compte de test, sans manipuler de soldes réels :

1. Se connecter au même compte CASH ZONE sur les deux appareils.
2. Modifier un champ de profil sur A ; vérifier sur B après synchronisation et rechargement.
3. Répéter dans le sens B→A.
4. Vérifier la déconnexion/révocation d'un seul appareil sans affecter l'autre.
5. Vérifier que les portefeuilles et historiques affichés proviennent du serveur et restent identiques ; ne créer aucune transaction financière réelle.
6. Tester une mise à jour de statut non financière (par exemple une préférence) et observer le délai de propagation.
7. Vérifier que CENTRAL BLUMP n'expose que les fichiers, tâches et messages explicitement autorisés ; aucune donnée financière ou identité privée inutile ne traverse la passerelle.
8. Conserver les journaux de test et corriger tout conflit d'écriture avant d'annoncer la synchronisation temps réel.

## 8. Règle de publication

Une surface n'est déclarée publiée que si son URL ou son déploiement est vérifié. Un module n'est déclaré opérationnel que si sa configuration, ses autorisations et son test de bout en bout sont confirmés. Toute modification du schéma de production exige la réconciliation des migrations, une sauvegarde restaurable, un test isolé et une revue préalable.

**Aucune étape de ce document n'autorise à modifier les soldes, les transactions, les rôles OWNER, les secrets ou les données existantes.**


## 9. Vérification technique Realtime — 5 décembre 2026

Lecture directe des publications PostgreSQL Supabase : dans CASH ZONE, seule la table `public.owner_agent_messages` est actuellement incluse dans `supabase_realtime`. Dans CENTRAL BLUMP, aucune table n'est actuellement incluse dans cette publication. En conséquence, la présence d'un compte partagé et de données serveur ne suffit pas à démontrer une diffusion instantanée des changements. Les écrans doivent relire les données serveur ; les canaux Realtime pour profils, paramètres, portefeuilles et messages Blump restent à concevoir et valider individuellement après revue des politiques RLS et de la confidentialité. Ne pas publier toutes les tables en bloc : notamment les soldes, transactions, mémoires, secrets, fichiers privés et journaux doivent conserver leurs contrôles d'accès. Aucun changement de publication n'a été appliqué pendant cet audit.

## 10. Vérification du dernier pipeline

Le commit documentaire `bf992d37c6d9d9b81d6e5c231f8afcb9d1065395` a été fusionné dans `main`. Les workflows Pages et qualité associés à ce commit apparaissent annulés ; le workflow de file d'attente a réussi. Le dernier pipeline complet réussi précédemment observé concerne le commit applicatif `812a32f21b61b19280d876506ba98b3972c16d48`. La documentation ne doit donc pas être présentée comme une nouvelle livraison applicative ayant repassé tous les tests.
