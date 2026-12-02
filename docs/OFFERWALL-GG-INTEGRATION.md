# Offerwall.GG — intégration CASH ZONE

## Architecture
- Le mur hébergé Offerwall.GG s'affiche dans l'espace Missions après connexion, avec l'UUID Supabase Auth de l'utilisateur comme userId.
- La clé publique du placement est une variable frontend : VITE_OFFERWALL_PUBLIC_KEY.
- La clé privée reste dans Supabase Edge Function Secrets : OFFERWALL_GG_SECRET_KEY.
- Edge Function à déployer avec la vérification JWT Supabase désactivée (verify_jwt=false), car elle authentifie les notifications par HMAC Offerwall.GG.
- Callback serveur : https://gsybqmxspsuvtypmhtwr.supabase.co/functions/v1/offerwall-rewards.
- La fonction vérifie HMAC-SHA256 sur userId:transactionId:currencyAmount, compare en temps constant et ignore les tests test=1.
- Les callbacks sont idempotents par (transaction_id,status). Les reversals utilisent le même transaction ID.
- Le wallet FREE ne descend jamais sous zéro : une reprise non couverte est conservée comme dette, puis déduite des prochaines récompenses.

## Callback à configurer dans le placement
Méthode : POST (application/x-www-form-urlencoded).
URL : https://gsybqmxspsuvtypmhtwr.supabase.co/functions/v1/offerwall-rewards

Laisser Offerwall.GG envoyer ses champs natifs : userId, transactionId, currencyAmount, status, signature, test, timestamp, offerId, offerName, payoutUsd et currencyName.

## Variables
Frontend (clé publique uniquement) : VITE_OFFERWALL_PUBLIC_KEY.
Supabase Function Secret (clé privée, jamais dans Vite, GitHub ou le chat) : OFFERWALL_GG_SECRET_KEY.
SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont utilisés côté Edge Function.

## Vidéos
Offerwall.GG confirme ne pas proposer un produit séparé de publicité vidéo récompensée. Son mur peut contenir des tâches Watch ads (visites/publicités courtes) et des offres vidéo selon disponibilité. CASH ZONE utilise donc le même mur pour les offres et les tâches publicitaires/vidéo réellement proposées, sans inventer de récompense vidéo.

## Activation
1. Le placement doit être approuvé. Offerwall.GG indique que les domaines d'hébergement gratuits partagés comme github.io et vercel.app ne sont pas acceptés comme adresse de site : il faut un domaine propre ou une fiche App Store/Google Play.
2. Ajouter VITE_OFFERWALL_PUBLIC_KEY aux variables de build frontend.
3. Ajouter OFFERWALL_GG_SECRET_KEY directement dans Supabase Function Secrets.
4. Ajouter les domaines web et Telegram utilisés dans Allowed embedding domains.
5. Configurer l'URL de callback ci-dessus et lancer le test Offerwall.GG : réponse HTTP 200, aucun wallet modifié.
6. Valider une conversion réelle contrôlée, un doublon et un reversal avant ouverture au public.

Ne pas annoncer le partenaire comme actif avant approbation du placement et réussite des tests.
