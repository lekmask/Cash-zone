# CASH ZONE — Matrice des rôles et préparation des accès

Date de contrôle : 2 décembre 2026  
Dépôt : `lekmask/Cash-zone` — branche de référence `main`  
Projet Supabase : `gsybqmxspsuvtypmhtwr`  
Projet Google Cloud : `scenic-edition-516510-v4`

Ce document distingue les changements effectivement appliqués des accès encore à configurer. Il ne constitue pas une preuve de conformité réglementaire.

## 1. Rôles applicatifs Supabase — état confirmé

Le contrôle SQL du 2 décembre 2026 a confirmé :
- le compte personnel Gmail désigné par le propriétaire est le seul profil `OWNER` ;
- le compte Telegram associé est passé au rôle `USER` ;
- le comptage après mise à jour retourne exactement un profil `OWNER` et un profil `USER` ;
- aucun portefeuille, solde, transaction ou compte Auth n'a été modifié lors de cette opération.

Les identifiants et adresses complètes ne sont volontairement pas recopiés dans la documentation du dépôt.

## 2. Matrice cible

| Identité | Rôle cible | Permissions |
|---|---|---|
| Compte personnel propriétaire | `OWNER` | Administration applicative complète, fonctions OWNER protégées, gestion des rôles non protégés |
| Compte Telegram du propriétaire | `USER` | Parcours utilisateur standard uniquement |
| Utilisateur inscrit | `USER` | Données personnelles, missions, vidéos, portefeuille propre, demandes autorisées |
| Support futur | `SUPPORT` | Assistance limitée, sans gestion des soldes ni des rôles |
| Modération future | `MODERATOR` | Modération limitée, sans accès financier ni paramètres sensibles |
| Administrateur secondaire | Non attribué | Ne pas attribuer avant définition d'une matrice de permissions distincte et validation d'une identité |
| GitHub Actions / GCP audit | Service account lecture seule | Viewer, Logging Viewer, Monitoring Viewer, Service Usage Viewer uniquement |

Les rôles `ADMIN`, `SYSTEM` et les comptes de service ne doivent jamais être attribués à un utilisateur par défaut. Aucun compte secondaire n'est actuellement autorisé à recevoir un rôle privilégié.

## 3. Contrôles Supabase effectués

- 33 tables publiques recensées ; RLS activé sur 33/33.
- Six tables ont RLS activé sans politique client : `ayet_reward_events`, `integration_admin_audit`, `integration_admin_operations`, `prediction_agent_usage`, `private_chat_usage`, `telegram_accounts`. Ce refus d'accès direct peut être intentionnel lorsque l'accès est réservé aux fonctions serveur ; le conserver tant que le besoin d'accès client n'est pas démontré.
- Les fonctions `is_owner()` et `is_privileged()` contrôlent l'accès propriétaire ; `is_privileged()` délègue à `is_owner()`.
- La colonne `profiles.role` n'est pas modifiable directement par le rôle SQL `authenticated`.
- Les règles de lecture des portefeuilles et transactions sont filtrées par `auth.uid()`, avec accès propriétaire supplémentaire pour les vues administratives.
- Les règles OWNER de gestion utilisent `is_owner()` ou `is_privileged()`.

### Alertes à traiter sans révocation globale

1. Protection contre les mots de passe compromis désactivée dans Supabase Auth. L'activer dans les paramètres Auth du tableau de bord, après vérification des contraintes de mot de passe et du parcours de récupération.
2. Le linter signale 27 fonctions `SECURITY DEFINER` exécutables par `authenticated`. L'inspection montre que plusieurs fonctions vérifient explicitement `is_owner()`, `auth.uid()` ou `auth.role() = 'service_role'`. Chaque fonction doit être testée par rôle (anon, USER, OWNER) avant de modifier ses ACL. Ne pas révoquer en bloc : certaines fonctions sont nécessaires aux parcours utilisateur.
3. Vérifier les politiques permissives multiples en fonction de leurs prédicats : des politiques SELECT distinctes pour le propriétaire et l'utilisateur peuvent être intentionnelles.
4. Les fonctions de simulation doivent continuer à étiqueter explicitement les opérations comme simulées et ne doivent jamais être présentées comme des paiements ou retraits réels.

## 4. Actions Supabase restantes

- [ ] Activer Leaked Password Protection dans Authentication → Settings / Password Security.
- [ ] Tester les fonctions sensibles avec trois contextes : utilisateur anonyme, compte USER et compte OWNER.
- [ ] Vérifier individuellement les 27 fonctions SECURITY DEFINER et leurs ACL ; corriger seulement les cas sans contrôle d'autorisation adéquat.
- [ ] Revoir les six tables sans politique pour confirmer qu'elles sont exclusivement accessibles côté serveur.
- [ ] Vérifier les migrations locales et distantes avant toute migration supplémentaire.
- [ ] Refaire les contrôles de sécurité après chaque migration.

Aucun rôle ADMIN secondaire ne doit être créé tant qu'une personne et ses permissions exactes ne sont pas désignées.

## 5. Google Cloud IAM / Workload Identity Federation

État : Terraform et documentation présents dans le dépôt ; création des ressources GCP et liaison WIF non confirmées.

À appliquer depuis Cloud Shell avec le compte Google personnel disposant déjà du rôle Owner sur le projet :

1. Ouvrir https://console.cloud.google.com/cloudshell?project=scenic-edition-516510-v4
2. Exécuter :
   ```bash
   git clone https://github.com/lekmask/Cash-zone.git
   cd Cash-zone/infra/google-cloud/bootstrap
   terraform init
   terraform fmt -check
   terraform validate
   terraform plan -out=bootstrap.tfplan
   ```
3. Examiner le plan avant toute application, puis :
   ```bash
   terraform apply bootstrap.tfplan
   terraform output -raw state_bucket_name
   ```
4. Configurer le backend Terraform et exécuter `terraform plan` dans `infra/google-cloud`, conformément à `infra/google-cloud/README.md`. Examiner le plan : le compte de service doit rester en lecture seule ; aucun rôle Owner ou Editor ne doit être accordé au workflow.
5. Après application et vérification des sorties, ajouter dans GitHub → Settings → Secrets and variables → Actions → Variables les variables non secrètes `GCP_PROJECT_ID`, `GCP_WIF_PROVIDER`, `GCP_AUDIT_SERVICE_ACCOUNT` et, si requis par le workflow, `GCP_PROJECT_NUMBER`.
6. Lancer le workflow d'audit GCP et vérifier une authentification WIF réussie, limitée au dépôt `lekmask/Cash-zone` et à `refs/heads/main`.

Ne jamais créer de clé JSON persistante pour GitHub Actions et ne jamais accorder Owner/Editor au compte technique d'audit. Ne jamais coller de clé privée, jeton ou valeur secrète dans une issue, PR ou conversation.

## 6. Définition de terminé

- [ ] Un seul OWNER applicatif vérifié dans Supabase.
- [ ] Les comptes utilisateurs ne peuvent ni s'élever en privilège ni lire les données d'un autre utilisateur.
- [ ] Les fonctions SECURITY DEFINER ont des tests d'autorisation documentés.
- [ ] La protection des mots de passe compromis est activée.
- [ ] Le compte GCP d'audit existe et possède uniquement les rôles de lecture prévus.
- [ ] WIF GitHub fonctionne sans clé de service persistante.
- [ ] Le workflow d'audit GCP passe sur `main`.
- [ ] Les données financières et les soldes restent inchangés par les opérations IAM.

## 7. Liens opératoires

- IAM : https://console.cloud.google.com/iam-admin/iam?project=scenic-edition-516510-v4
- WIF : https://console.cloud.google.com/iam-admin/workload-identity-pools?project=scenic-edition-516510-v4
- Comptes de service : https://console.cloud.google.com/iam-admin/serviceaccounts?project=scenic-edition-516510-v4
- Supabase Auth : https://supabase.com/dashboard/project/gsybqmxspsuvtypmhtwr/auth/users
- Guide Terraform : `infra/google-cloud/README.md`
- Feuille de route : `docs/EXECUTION-ROADMAP.md`
