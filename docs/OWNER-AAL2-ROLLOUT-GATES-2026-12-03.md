# Garde-fous de mise en service — MFA AAL2 OWNER

Date : 2026-12-03

## Portée du correctif

La PR #91 exige le claim `aal2` du JWT dans les trois points d'entrée OWNER :
- `owner-control-agent`
- `owner-agent-worker`
- le chemin utilisateur de `owner-architecture-inspector`

Le jeton est d'abord validé par `auth.getUser(token)`. Le rôle OWNER est ensuite vérifié. Le contrôle AAL2 intervient seulement après confirmation du rôle, avant les opérations privilégiées. Le chemin CI à clé dédiée reste indépendant.

## Blocage MFA à lever avant déploiement

Le fichier versionné `supabase/config.jsonc` indique actuellement :
- `auth.mfa.totp.enroll_enabled = false`
- `auth.mfa.totp.verify_enabled = false`

Ces valeurs décrivent la configuration locale du dépôt. Elles ne prouvent pas à elles seules l'état de la configuration Auth distante ; celle-ci n'a pas été modifiée ni confirmée pendant cet audit.

Avant tout déploiement du contrôle AAL2, un administrateur doit confirmer dans les réglages Auth du projet Supabase que TOTP peut être enrôlé et vérifié, activer les options appropriées après validation, puis enrôler et vérifier un facteur MFA sur le compte OWNER. Prévoir un moyen de récupération et tester une seconde session d'administration. Ne pas activer un contrôle qui pourrait verrouiller l'unique compte OWNER.

## Préproduction et tests obligatoires

- Tester avec deux comptes synthétiques distincts : OWNER et utilisateur non-OWNER.
- Session OWNER AAL1 : réponse 403 `OWNER_MFA_REQUIRED`.
- Session OWNER AAL2 : chemin autorisé après contrôle du rôle.
- Utilisateur non-OWNER, même AAL2 : refus d'accès OWNER.
- Jeton absent/invalide : refus 401.
- Chemin CI : refus sans clé dédiée ; acceptation uniquement avec clé correcte dans le workflow push sur `main`.
- Vérifier les appels imbriqués du worker vers l'inspecteur et l'agent avec le même contexte de session AAL2.
- Ne pas utiliser le vrai compte OWNER comme compte de test.

Les tests unitaires présents dans cette PR vérifient uniquement le parsing du claim JWT ; ils ne remplacent pas ces tests d'intégration.

## État Supabase observé en lecture seule

Projet `gsybqmxspsuvtypmhtwr` : `ACTIVE_HEALTHY`, PostgreSQL 17.12, région `eu-west-3`.

Historique distant : 26 migrations appliquées au dernier contrôle. Dépôt : 32 fichiers SQL. Six migrations restent en attente de test et de revue ; aucune n'est appliquée en production :
- `20261202234000_owner_agent_atomic_task_leases.sql`
- `20261202234500_add_foreign_key_indexes.sql`
- `20261202235000_owner_architecture_inspector.sql`
- `20261203030000_memory_cloud_storage.sql`
- `20261203010000_owner_adjustable_concurrency_cap.sql`
- `20261203011000_owner_concurrency_cap_getter.sql`

Le replay local des 29 migrations a déjà réussi dans une base jetable CI. Cela ne constitue pas une sauvegarde/restauration de production et ne valide pas les effets sur les données réelles. Aucun `db push`, marquage manuel d'historique, ni application de migration n'est autorisé sur la base de production dans le cadre de cette PR.

Aucune branche Supabase de préproduction n'est actuellement présente. La création d'une branche hébergée peut entraîner des frais ; utiliser d'abord la stack Supabase locale jetable déjà prévue par CI ou obtenir un coût explicite avant toute création de ressource hébergée.

## Fonctions Edge et déploiement

Dernier inventaire distant en lecture seule :
- `owner-control-agent` v16 active ;
- `owner-agent-worker` absent ;
- `owner-architecture-inspector` absent.

La PR modifie le code GitHub, pas les fonctions distantes. Ne déployer aucune fonction avant validation du MFA, du contrat d'appels imbriqués, de la préproduction et d'une procédure de retour arrière.

## Décision de mise en service

**Déploiement production bloqué** jusqu'à validation documentée de l'activation MFA distante et de l'enrôlement OWNER, tests AAL1/AAL2 réels, test worker/inspecteur, sauvegarde/restauration vérifiée et plan de retour arrière. Ne pas activer `OWNER_AGENT_ENABLED` dans cette étape.
