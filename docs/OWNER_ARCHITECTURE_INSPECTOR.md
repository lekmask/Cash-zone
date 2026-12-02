# Architecte-Inspecteur OWNER — gouvernance continue

## Architecture

Le nouvel agent est une Supabase Edge Function server-side : `owner-architecture-inspector`.
Il n'est pas exécuté dans React, le navigateur, Telegram Mini App ou l'application mobile. Les clés OpenAI et Supabase service-role restent côté serveur.

Chaque requête du contremaître appelle d'abord l'inspecteur. Le worker inspecte avant de réserver une tâche. Le Manager inspecte avant toute création, annulation ou remise en file. Si l'inspection échoue, ces opérations sont bloquées plutôt que de travailler sur une vue périmée ou inconnue de la base.

## Périmètre inspecté

Le RPC server-only `owner_architecture_inspect` lit les métadonnées des schémas non système :
- tables, colonnes, types, nullabilité, colonnes générées/identity, RLS activé/forcé et estimations de lignes ;
- contraintes PK, FK, UNIQUE et CHECK ;
- index et définitions ;
- politiques RLS, rôles, commandes, USING et WITH CHECK ;
- fonctions SECURITY DEFINER, signatures, ACL et capacité effective d'exécution par `authenticated` / `anon` ;
- clés étrangères sans index de préfixe correspondant ;
- politiques permissives/restrictives et tables RLS sans politique, à examiner selon leur rôle (serveur-only possible) ;
- files, tables de tâches, jobs et opérations, états/priorités agrégés, baux actifs/expirés et verrous de ressources ;
- SHA/branche/événement CI transmis par l'intégration.

Aucune ligne métier, aucun solde, transaction, retrait, donnée d'identité ou secret n'est lu par ce RPC. Les instantanés sont des métadonnées et sont conservés dans `owner_architecture_snapshots`.

## Registre dynamique des métiers

Source de vérité : `supabase/functions/_shared/owner-agent-domains.json`.

Chaque entrée définit un métier, son équipe et ses instructions. À chaque inspection :
1. le manifeste est validé côté SQL ;
2. les métiers présents sont créés ou mis à jour dans `owner_agent_specialists` ;
3. un métier absent du manifeste passe à `ARCHIVED` ;
4. aucun métier ni historique n'est supprimé.

Un nouveau métier doit être ajouté au manifeste dans la même PR que son code, avec un périmètre et des critères de qualité. Il devient alors disponible au contremaître après synchronisation. Les six métiers de gouvernance (base, sécurité/RLS, files, GitHub/code, CI et documentation) sont invoqués à chaque demande OWNER ; les autres agents sont activés selon le sujet. Le nombre d'agents invoqués est borné.

## Déclencheurs

- Chat OWNER : inspection complète avant les équipes.
- Traitement d'une tâche de file : le worker marque la source `queue_worker` et le contremaître inspecte avant l'analyse.
- Création, annulation et remise en file depuis le Manager : inspection immédiate.
- Bouton « Inspecter toute la base » : inspection manuelle.
- CI GitHub : appel server-to-server facultatif sur chaque push/PR/dispatch, activé après configuration des secrets dédiés.

## Connexion CI

Configurer dans GitHub Actions (après déploiement contrôlé de la fonction) :
- `OWNER_INSPECTOR_URL` : URL complète de la fonction Edge `owner-architecture-inspector`.
- `OWNER_INSPECTOR_INGEST_KEY` : secret aléatoire dédié, différent de toutes les clés Supabase/OpenAI.

Configurer la même valeur `OWNER_INSPECTOR_INGEST_KEY` dans les secrets de la fonction Edge. Le webhook CI n'accepte qu'une clé dédiée, n'exécute aucune écriture métier et ne peut pas appeler les RPC de tâches. Il est désactivé tant que ces secrets ne sont pas fournis.

Les métadonnées CI transmises sont limitées au workflow, run, branche, PR, acteur, message de commit et chemins modifiés. L'inspecteur lit aussi le commit GitHub indiqué (ou le dernier commit main) et récupère les statistiques de fichiers ainsi que les patches Markdown uniquement ; les patches de documentation sont tronqués et les motifs de secrets connus sont masqués. Un jeton serveur optionnel `GITHUB_READ_TOKEN` augmente la limite API et permet les dépôts privés. Ne jamais transmettre de secrets, logs contenant des secrets ou fichiers d'environnement.

## Non-conflit et sécurité

- Le registre et les instantanés sont privés au service-role ; aucun accès direct anon/authenticated.
- Le RPC exige service_role et un profil OWNER valide.
- Les agents IA sont consultatifs/read-only. Aucun outil shell, écriture GitHub, modification SQL, IAM ou déploiement n'est accordé à l'IA.
- Les migrations et modifications proposées passent par une branche/PR, CI, revue et approbation OWNER.
- Les baux et verrous atomiques de la PR #67 restent le mécanisme de sérialisation des ressources ; cette PR n'applique pas cette migration.
- Les opérations financières, soldes, retraits, paiements et poker réel sont hors périmètre d'écriture.

## État de livraison

Cette PR ajoute le code, la migration, les tests SQL et le manifeste. La migration n'est pas appliquée au projet Supabase connecté, la fonction n'est pas déployée et les secrets CI dédiés ne sont pas configurés par cette PR. Les déclencheurs ne deviennent effectifs qu'après cette activation contrôlée.

Test SQL : `supabase/tests/owner_architecture_inspector.sql`. Il doit être exécuté sur une base locale/staging jetable après application de la migration.
