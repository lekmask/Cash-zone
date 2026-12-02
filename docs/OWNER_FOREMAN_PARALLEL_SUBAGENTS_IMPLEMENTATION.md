# CASH ZONE — contremaître et sous-agents parallèles

Date : 2 décembre 2026

## Implémentation proposée sur cette branche

Le point d'entrée de l'assistant OWNER reste `owner-control-agent`, afin de préserver le contrat HTTP utilisé par l'interface existante (`POST` JSON `{ message }`, réponse JSON `{ text }`). L'authentification Supabase, la vérification du rôle OWNER, le contrôle CORS et le drapeau serveur `OWNER_AGENT_ENABLED` sont conservés.

### Hiérarchie active dans le code

1. **OWNER** : définit la demande et reste l'approbateur humain final.
2. **Contremaître** : distribue le travail, reçoit les rapports et produit la synthèse.
3. **Cinq responsables d'équipe** : GitHub/code, Supabase/données, Cloud/DevOps, sécurité/conformité, architecture/QA.
4. **Dix sous-agents spécialisés** : deux par équipe, exécutés en parallèle. Le responsable de chaque équipe consolide ensuite leurs résultats.
5. **Contremaître** : arbitre et rend une synthèse avec priorités, dépendances, conflits et critères d'acceptation.

Les agents n'ont ni outils de modification ni accès autonomes aux connecteurs. Les résultats d'agents sont considérés comme des données non fiables. Les secrets, données bancaires, soldes et opérations réelles sont exclus des prompts.

### Garde-fous ajoutés

- Accès réservé à un utilisateur authentifié dont le profil a le rôle exact `OWNER`.
- Activation uniquement si `OWNER_AGENT_ENABLED=true` côté serveur.
- Limite de demande : 2 à 5 000 caractères.
- Requêtes IA sans stockage demandé (`store: false`).
- Délai global limité à 105 secondes et erreurs fournisseur non détaillées au client.
- Les sous-agents défaillants sont signalés sans faire passer leur résultat pour une réussite.
- Aucun outil de shell, Git, SQL, cloud, déploiement ou écriture n'est exposé au modèle.

## Limites explicites — ce qui n'est pas encore construit

Cette version exécute une hiérarchie consultative à chaque requête. Elle ne constitue pas encore un système de travailleurs persistants :
- pas de file durable de tâches ni de reprise après interruption ;
- pas de verrous atomiques partagés entre plusieurs requêtes ;
- pas de mémoire commune persistante entre agents ;
- pas d'exécution de changements de code par les sous-agents ;
- pas de sandbox d'exécution isolée ni de validation automatique des modifications ;
- pas de sessions indépendantes pour les connecteurs GitHub, Supabase, Cloudflare ou Vercel.

La migration de file de tâches/verrous doit être réconciliée avec le schéma et l'historique Supabase avant toute application. Les RPC de réservation et libération de verrous devront utiliser des transactions, des leases expirables, des clés d'idempotence, une propriété de tâche et des tests de concurrence.

## Vérifications et actions de suivi

### CI / code
- Vérifier le contrat d'appel depuis `src/App.jsx` et la structure de réponse JSON.
- Exécuter le build Vite et les smoke tests existants.
- Ajouter une vérification Deno de la fonction Edge et des tests de concurrence/timeout avant déploiement.
- Confirmer les workflows GitHub sur le commit de cette branche.

### Supabase — constats de l'audit en lecture seule du 2 décembre 2026
- L'advisor sécurité a signalé 27 fonctions `SECURITY DEFINER` exécutables par `authenticated`. Une extraction SQL individuelle des grants et des corps de fonction est requise avant correction : certaines fonctions sont volontairement appelables par l'utilisateur et contiennent des contrôles OWNER ou d'identité.
- Six tables ont RLS activé sans politique : `ayet_reward_events`, `integration_admin_audit`, `integration_admin_operations`, `prediction_agent_usage`, `private_chat_usage`, `telegram_accounts`. Déterminer pour chacune si l'accès doit être exclusivement service-role/Edge Function ou si une politique minimale est nécessaire.
- L'advisor performance signale 24 clés étrangères sans index couvrant et 19 cas de politiques permissives multiples. Vérifier les index déjà présents, la charge et les politiques avant toute modification.
- La protection Supabase contre les mots de passe compromis est désactivée.
- Aucune migration ni modification de permissions n'a été appliquée pendant cet audit.

### Hébergement
- Le déploiement Vercel le plus récent consulté a échoué avec `git_info_fail` sur la branche `fix/telegram-verifyotp-payload-2026-12-02`. Le diagnostic doit porter sur l'intégration Git et les métadonnées de commit, pas sur un rollback aveugle.
- Le Worker Cloudflare `cash-zone` et les déploiements GitHub Pages sont des cibles distinctes. Ne basculer aucun domaine avant recette Web, iPhone et Telegram.

## Règles de livraison

- Cette branche est une proposition isolée.
- Ne pas déployer la fonction Edge automatiquement.
- Ne pas appliquer de migration à la base connectée.
- Ne pas fusionner sur `main` sans revue humaine.
- Ne pas modifier de soldes, comptes, rôles, secrets ou ressources IAM.
