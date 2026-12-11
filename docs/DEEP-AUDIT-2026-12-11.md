# CASH ZONE — audit approfondi de la préparation

Date : 2026-12-11. Lecture GitHub uniquement + documentation de préparation. Aucun code applicatif, aucune migration, aucun secret, aucune production modifiés.

## Vérification des branches et PR
- Branche de réconciliation comparée à main : 167 commits ahead, 16 behind. Divergence confirmée; pas de merge automatique.
- PR #379 : draft, non mergeable. HEAD 28dca158fcf789d0bb56345e8ea0234be37cc46f. Le workflow qualité et le scan secrets réussissent sur le SHA consulté; job Publish to GitHub Pages skipped. Le corps de PR documente que deux migrations d'orchestration et une Edge Function sont absentes du projet Supabase audité; cette affirmation doit être réactualisée par un audit distant en lecture seule avant décision.
- PR #418 : draft, mergeable selon GitHub. HEAD a10336528a6d5c4f25f1cf4499b586608e5ed1dd. Sur ce HEAD, Verify and build, build, smoke UX/wallet et Offerwall.GG réussissent; scan secrets réussi; Publish to GitHub Pages skipped. Le corps de PR cite aussi un SHA de validation antérieur (87ada673...), donc son texte de validation est obsolète et doit être corrigé avant revue.
- Le preview Cloudflare mentionné dans la PR est relié aux variables publiques Supabase de production : ne pas effectuer de parcours interactif ni d'écriture sur ce preview.

## Décisions sûres
- Garder #379 et #418 indépendantes : contrôle AAL2 frais / provenance appareil d'un côté, double-bot Telegram de l'autre.
- Rejouer une CI complète après tout rebase ou résolution de conflit.
- Vérifier les secrets bot dans le gestionnaire approprié sans jamais les lire/afficher; aucun secret n'a été changé.
- Faire une recette uniquement en staging avec comptes synthétiques, et tests iOS/Android séparés.
- Comparer les migrations locales et l'historique distant en lecture seule; tester tout SQL sur une base jetable.
- Les paiements, retraits, wallet, commissions, casino et bonus OWNER ne sont pas déclarés opérationnels par ces contrôles CI.

## Statut de preuve
La CI prouve des tests automatisés sur les SHA indiqués, pas une recette utilisateur complète, pas un déploiement, pas une validation physique iPhone SE/iPhone 13, et pas une opération financière réelle.
