# CASH ZONE — sécurité et gestion des clés

## Règle absolue

Aucune clé privée, aucun token de bot, aucune clé de paiement et aucune clé de fournisseur ne doit être placé dans le code React/Vite, dans une variable `VITE_*`, dans un fichier versionné, dans une capture d’écran ou dans un message.

Les variables `VITE_*` sont intégrées au JavaScript livré au navigateur : elles sont publiques par conception.

## Coffre de secrets retenu

Supabase Edge Function Secrets est le coffre de référence pour les secrets utilisés par les fonctions serveur CASH ZONE. Les fonctions les lisent uniquement avec `Deno.env.get(...)`. Les valeurs ne doivent jamais être renvoyées dans une réponse HTTP ou un log.

Les clés publiques Supabase (publishable) peuvent être présentes dans le client. Les clés `service_role`, `sb_secret_*`, les clés OpenAI, les tokens Telegram et les secrets des partenaires restent exclusivement côté serveur.

## Inventaire des noms de variables

| Variable | Emplacement | Sensibilité |
|---|---|---|
| `VITE_SUPABASE_URL` | Frontend | Publique |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Frontend | Publique (publishable uniquement) |
| `OPENAI_API_KEY` | Supabase Edge Function Secrets | Privée |
| `OPENAI_MODEL` | Supabase Edge Function Secrets | Configuration non secrète |
| `OWNER_AGENT_ENABLED` | Supabase Edge Function Secrets | Configuration non secrète |
| `TELEGRAM_BOT_TOKEN` | Supabase Edge Function Secrets | Privée |
| `SUPABASE_SERVICE_ROLE_KEY` / clé secrète Supabase | Supabase Edge Function Secrets uniquement si nécessaire | Très privée |
| `OWNER_AGENT_ALLOWED_ORIGINS` / `CASH_ZONE_ALLOWED_ORIGINS` | Supabase Edge Function Secrets | Liste d'origines, non secrète |

Ne crée pas toutes ces variables à l'aveugle : seules les fonctions qui en ont réellement besoin doivent les recevoir. Le nom exact attendu par le code doit être respecté.

## Procédure de création et rotation

1. Créer ou renouveler la clé chez son fournisseur (OpenAI, Telegram ou partenaire).
2. Ouvrir Supabase Dashboard → projet CASH ZONE → Edge Functions → Secrets.
3. Enregistrer la variable sous le nom exact attendu par la fonction.
4. Ne jamais coller la valeur dans GitHub, dans Vercel côté client, dans le code ou dans le chat.
5. Tester la fonction avec un compte autorisé.
6. Après validation, révoquer l'ancienne clé chez le fournisseur.
7. Si une clé a été exposée, la considérer compromise et la révoquer immédiatement.

Les secrets Supabase ne sont pas lisibles en clair depuis l'application. L'interface OWNER ne doit afficher que le nom, le statut de configuration (présent/absent), la date de dernière rotation si elle est gérée séparément, et jamais la valeur.

## Environnements

- Développement, prévisualisation et production doivent utiliser des clés distinctes.
- Ne pas réutiliser une clé de test en production.
- Ne pas copier un fichier `.env` dans Git.
- Conserver `.env.example` avec des noms et des valeurs fictives uniquement.
- Toute clé potentiellement exposée dans l'historique Git doit être révoquée : supprimer le fichier dans un commit ultérieur ne suffit pas.

## Contrôles de sécurité

- Analyse automatique des commits avec Gitleaks (workflow GitHub Actions).
- Vérifier que les clés privées ne figurent jamais dans le bundle Vite.
- Conserver JWT et vérification serveur des rôles pour les fonctions privées.
- Ne pas désactiver RLS pour contourner une erreur.
- Toute fonction SQL SECURITY DEFINER doit avoir des droits EXECUTE strictement limités selon son usage réel.
- Ne pas exposer les détails internes ni les valeurs des secrets dans les erreurs et les logs.
- Les politiques RLS qui utilisent `auth.uid()` doivent privilégier `(select auth.uid())` pour éviter de réévaluer cette fonction pour chaque ligne.

## Gouvernance OWNER

À la date de cet audit, le contrôle de la base de production confirme un seul profil avec le rôle `OWNER`. L'attribution actuelle est Jeny Wap. Les changements de rôle doivent rester des actions administratives explicites et contrôlées ; aucune migration ne doit coder en dur l'identifiant d'un utilisateur ni modifier les rôles existants.

## État de cet audit

- La migration `021_profiles_access_hardening.sql` restreint les mises à jour de profil au seul champ `display_name` pour l'utilisateur connecté.
- La migration `022_rls_policy_initplan_optimization.sql` optimise les expressions RLS sans changer les rôles, commandes ou conditions d'accès.
- La protection des mots de passe compromis est encore signalée comme désactivée dans Supabase Auth ; elle doit être activée dans les paramètres Auth du projet.
- Les avertissements SECURITY DEFINER doivent être traités fonction par fonction : certaines RPC sont nécessaires aux parcours utilisateur ou OWNER et leurs contrôles internes doivent être testés avant toute révocation de droits.
- Les recommandations d'index de clés étrangères et de politiques permissives multiples nécessitent une revue d'impact avant changement.

Ce document décrit la politique cible. Il ne prouve pas qu'une clé est déjà enregistrée, valide ou correctement renouvelée. Vérifier la configuration dans Supabase et exécuter un test réel après chaque changement.


## État actuel (6 décembre 2026)

- Les migrations d'accès aux profils et d'optimisation RLS présentes dans l'ancienne branche sont déjà représentées dans `main` par les versions `20261202035748_021_profiles_access_hardening.sql` et `20261202040208_022_rls_policy_initplan_optimization.sql` ; elles ne sont pas recopiées ici.
- Les scripts `supabase-push.sh` et `supabase-deploy.sh` actuels imposent des contrôles de réconciliation, un dry-run par défaut, une vérification des sources et une confirmation explicite. Cette documentation ne les remplace pas.
- Gitleaks complète les contrôles de frontières de secrets déjà exécutés par la CI ; il ne remplace ni la rotation d'un secret exposé ni l'audit des journaux.
- Aucun secret n'est lu, créé, modifié ou ajouté par cette PR.
