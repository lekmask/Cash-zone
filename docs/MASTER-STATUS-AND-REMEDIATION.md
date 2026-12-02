# CASH ZONE — tableau de bord maître et plan de remise en état

Dernière vérification connectée : **2 décembre 2026**. Dépôt : `lekmask/Cash-zone`, branche `fix/root-files-audit-2026-12-02`.

Ce document est la source de vérité opérationnelle. Il distingue les éléments vérifiés, les éléments préparés et les actions qui exigent une session du propriétaire. Ne jamais présenter un contrôle de code comme une validation de production.

## Résumé

| Domaine | État observé | Prochaine action |
|---|---|---|
| GitHub / CI | Qualité, build, smoke tests et artefact Pages réussis sur PR; publication réelle ignorée comme prévu | Conserver les contrôles avant fusion vers main |
| Supabase DB | Projet actif, 33 tables publiques avec RLS | Maintenir l'audit en lecture seule |
| Supabase Auth | Protection des mots de passe compromis désactivée | Activer dans Dashboard > Authentication > Settings > Password Security |
| Fonctions SQL | 27 avertissements SECURITY DEFINER / authenticated | Examiner les 27 fonctions et tester USER / OWNER avant toute révocation |
| Politiques RLS | Avertissements de politiques permissives multiples | Examiner les politiques listées plus bas; ne pas les supprimer en bloc |
| Edge Functions | 6 fonctions actives; 6/6 sources locales comparées et équivalentes après retrait des commentaires locaux | Vérifier les secrets et les parcours réels avant déploiement |
| Cloudflare | Worker `cash-zone` actif, version 23 observée | Tester l'URL en navigateur et comparer la réponse à Pages |
| Google Cloud | IAM/WIF rédigés et validés en CI; ressources réelles non confirmées | Exécuter le bootstrap et le plan depuis Cloud Shell du compte propriétaire |
| Telegram | Fonction `telegram-auth` active; BotFather et Mini App non entièrement testés | Vérifier le domaine Mini App, le token serveur et le parcours de connexion |
| Missions / cadeaux / annonces / retraits | Tables présentes mais inventaire connecté : 0 mission, 0 complétion, 0 carte cadeau, 0 annonce, 0 parrainage, 0 retrait | Créer du contenu réel après validation des règles métier et des partenaires |
| Poker réel | Désactivé | Garder désactivé jusqu'à validation réglementaire et partenaire |
| iOS / Android | Capacitor non intégré | Après stabilisation Web, intégrer Capacitor et signer les builds |

## Résultats Supabase vérifiés

- Projet actif et sain; 33 tables publiques et RLS activé sur 33/33.
- 26 migrations distantes; les 26 fichiers locaux portent maintenant les versions/noms distants exacts, contrôlés par `supabase/migrations/remote-history.json` et `scripts/verify-migration-history.mjs`. Équivalence SQL comparée; aucune migration appliquée.
- 6 Edge Functions actives.
- Aucun avis critique de sécurité retourné au contrôle.
- Six tables sans politique client sont réservées à un accès serveur/Edge Function selon l'architecture observée : `ayet_reward_events`, `integration_admin_audit`, `integration_admin_operations`, `prediction_agent_usage`, `private_chat_usage`, `telegram_accounts`. RLS sans policy bloque l'accès direct; ne pas ajouter de policy sans besoin démontré.
- Les avertissements SECURITY DEFINER ne prouvent pas à eux seuls une faille. L'examen du code indique des fonctions de deux familles : fonctions utilisateur qui vérifient `auth.uid()`, et fonctions d'administration qui vérifient `is_owner()` / `is_privileged()`. Les fonctions gardent un `search_path` fixé dans l'inspection statique. Cela ne remplace pas un test réel avec un compte USER, le compte OWNER et un appel non authentifié.
- Les politiques multiples observées concernent principalement les lectures propriétaires et les lectures de ses propres lignes :
  - `wallets`: `own wallets` + `privileged wallets`
  - `transactions`: `own transactions` + `privileged transactions`
  - `withdrawals`: `read own withdrawals` + `owner read withdrawals`
  - `poker_tables`: politiques de lecture des tables FREE et accès privilégié aux tables REAL.
  PostgreSQL combine les politiques permissives par OR. La bonne correction est de vérifier les expressions et rôles, puis de consolider uniquement si l'équivalence est prouvée. Aucune politique n'a été modifiée.

## Ordre de correction unique

**Configuration active :** `supabase/config.jsonc` est désormais le seul fichier de configuration actif; l'ancien TOML est conservé sous `supabase/config.toml.legacy`. La configuration JSONC déclare les six Edge Functions et leurs règles JWT.

**CLI Supabase :** scripts épinglés sur la CLI v3.5.0. Le push exécute un dry-run par défaut; l'application exige une confirmation de réconciliation, la vérification SQL, une sauvegarde restaurable et un opt-in séparé. Le déploiement Edge Functions exige la comparaison des sources et une confirmation explicite.

### A. Authentification (action Dashboard)
1. Ouvrir [Supabase Auth Settings](https://supabase.com/dashboard/project/gsybqmxspsuvtypmhtwr/auth/users), puis Authentication > Settings > Password Security.
2. Activer la protection contre les mots de passe compromis (HaveIBeenPwned).
3. Enregistrer et relancer l'audit sécurité.
4. Activer/configurer MFA pour le compte OWNER; garder les opérations sensibles derrière AAL2.

L'API connectée ne permet pas de modifier ce réglage Auth dans ce projet. Ne pas prétendre qu'il est activé avant vérification dans le Dashboard.

### B. Fonctions SECURITY DEFINER
1. Exécuter `scripts/supabase-readonly-audit.sql` avec un rôle de lecture.
2. Conserver les EXECUTE des fonctions utilisateur nécessaires (conversion, roue, missions, quotas, retraits, jeux de démonstration).
3. Pour chaque fonction `owner_*`, vérifier le garde `is_owner()` dans le corps et tester qu'un compte USER reçoit un refus.
4. Pour les fonctions de service, conserver l'accès `service_role` uniquement si requis par les Edge Functions.
5. Ne révoquer aucune permission tant que les tests USER/OWNER et les appels de l'application ne sont pas passés.

### C. Google Cloud — exécution unique dans Cloud Shell
Ouvrir [Cloud Shell du projet](https://console.cloud.google.com/cloudshell?project=scenic-edition-516510-v4) avec le compte qui détient réellement le rôle Owner. Puis :

```bash
git clone https://github.com/lekmask/Cash-zone.git
cd Cash-zone
bash scripts/cloud-shell-owner-agent.sh
```

Le script doit confirmer l'identité et le projet avant toute opération. Examiner les plans Terraform affichés. Le compte GitHub Actions `cash-zone-gha-audit` reste strictement en lecture seule : Viewer, Logging Viewer, Monitoring Viewer, Service Usage Viewer. Ne jamais lui donner Owner/Editor et ne jamais créer de clé JSON permanente. Si le script refuse car Owner est hérité d'un groupe/organisation, arrêter et vérifier IAM; ne pas contourner.

Après bootstrap, vérifier dans GitHub > Settings > Secrets and variables > Actions > Variables les identifiants de ressource WIF documentés dans `infra/google-cloud/README.md`. Ce sont des identifiants, pas des clés privées.

### D. CLI et intégrations
Le hub unique est `scripts/cash-zone-command-hub.sh`. Lancer `check` d'abord. Authentifier chaque CLI dans Cloud Shell uniquement si nécessaire, avec son propre flux officiel :
- `gh auth login`
- `gcloud auth login`
- `supabase login`
- `wrangler login`

Les sessions restent séparées; le hub vérifie leur présence et n'exporte ni ne fusionne leurs jetons.

### E. Recette produit et publication
1. Tester inscription, confirmation e-mail, connexion, déconnexion, récupération et MFA.
2. Tester avec un compte USER que les wallets et transactions sont limités à ses propres lignes; tester qu'il ne peut pas appeler les fonctions OWNER.
3. Tester le compte OWNER et l'espace d'administration.
4. Ajouter les missions, vidéos rémunérées, annonces, catalogues cadeaux et campagnes de parrainage uniquement après contrat partenaire, règles de calcul, plafonds et vérification anti-fraude.
5. Tester Telegram avec `@Agent_cashbot` dans le vrai client Telegram, pas uniquement en navigateur.
6. Refaire build, smoke tests et publication via GitHub Actions.

## Règles de protection

- Ne jamais écrire des soldes, des transactions ou des récompenses fictives pour faire paraître l'application opérationnelle.
- Les points POKER de démonstration ne sont pas de l'argent et ne sont pas retirables.
- Ne pas activer le poker argent réel sans revue juridique française, prestataire agréé/autorisé, KYC/AML, âge, géolocalisation, paiements et jeu responsable.
- Ne pas publier de secrets, tokens, clés de service ou données personnelles dans GitHub, les logs ou les conversations.
- Aucune migration destructive, modification de rôle, suppression de politique ou modification de portefeuille sans sauvegarde et validation.
