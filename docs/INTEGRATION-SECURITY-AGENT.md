# Agent de gestion des intégrations CASH ZONE

## Rôle

Le second agent est distinct de l'agent OWNER. Il sert à centraliser l'inventaire, le diagnostic et l'accompagnement de configuration des clés et accès nécessaires aux fournisseurs externes.

- Agent OWNER : assistant privé métier de Jeny Wap.
- Agent intégrations : gardien technique des connexions, clés et permissions des fournisseurs.

## Architecture de sécurité

1. Toutes les clés secrètes restent dans les gestionnaires de secrets des fournisseurs (Supabase Edge Function Secrets, Cloudflare Secrets, GitHub Actions Secrets).
2. Le navigateur React ne reçoit jamais de clé secrète. Les variables `VITE_*` sont publiques par définition.
3. L'agent vérifie uniquement la présence des variables autorisées et renvoie leur état configuré/non configuré. Il ne renvoie jamais leur valeur.
4. L'accès à l'agent est protégé par une session Supabase valide et le rôle serveur `profiles.role = OWNER`.
5. L'agent ne détient pas de jeton maître Supabase, Cloudflare, GitHub ou Telegram permettant de modifier les comptes fournisseurs.
6. La rotation, création, révocation d'une clé ou modification de permissions reste exécutée dans le coffre du fournisseur, après validation humaine.
7. Les actions de production, paiements, retraits, rôles et soldes sont hors périmètre.

## Fournisseurs recensés

- Supabase : URL, clé publishable pour client, service role uniquement côté serveur si réellement nécessaire.
- OpenAI : API key et nom du modèle, côté serveur uniquement.
- Telegram : token du bot, côté serveur uniquement.
- Ayet Studios : clé de signature partenaire, côté serveur uniquement.
- Cloudflare : secrets et variables de build, configurés dans Cloudflare.
- GitHub Actions : secrets de déploiement, configurés dans les paramètres Actions du dépôt.
- Paiements, e-mail, analytics et autres partenaires : à ajouter à l'inventaire seulement lorsque le fournisseur et le besoin sont confirmés.

## Déploiement contrôlé

- Fonction Edge : `integration-control-agent`.
- JWT requis : `verify_jwt = true`.
- Ajouter `INTEGRATION_AGENT_ALLOWED_ORIGINS` dans les secrets Supabase avec les origines exactes des interfaces Web/Telegram effectivement utilisées, séparées par des virgules.
- Réutiliser les variables serveur `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEYS`, `OPENAI_API_KEY`, `OPENAI_MODEL`.
- Tester l'inventaire avec le compte OWNER.
- Déployer d'abord en environnement de test. Ne pas déployer en production avant revue des origines, secrets et parcours de l'interface.

## Limites de cette première version

Cette version est un agent IA d'audit et d'accompagnement en lecture seule. Elle n'est pas un coffre-fort qui stocke les clés et ne peut pas modifier les comptes fournisseurs. Cette séparation est intentionnelle : donner à une fonction applicative un jeton administrateur universel créerait un point de compromission majeur.
