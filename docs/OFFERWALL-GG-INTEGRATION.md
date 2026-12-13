# Offerwall.GG — intégration CASH ZONE

## État
Le code frontend, l'Edge Function et la migration sont présents dans `main`. Aucun identifiant partenaire ni secret n'est inclus. Le mur reste en attente : l'Edge Function n'est pas déployée, la migration n'est pas enregistrée en production et l'emplacement éditeur n'est pas approuvé/configuré. Ne pas appliquer la migration en production avant réconciliation de l'historique, sauvegarde restaurée en staging et tests.

## Configuration fournisseur
1. Créer un compte éditeur et un placement CASH ZONE.
2. Faire approuver le domaine par Offerwall.GG. Ne pas présumer que `github.io` ou `workers.dev` sera accepté : obtenir une confirmation écrite du fournisseur. Le fichier `offerwall.txt` dans le dépôt ne prouve pas l'approbation du placement.
3. Configurer la devise de récompense en points non monétaires (par exemple `FREE`), jamais EUR. Ne pas rendre ces points convertibles en cash dans cette intégration.
4. Callback GET ou POST form-urlencoded : `https://gsybqmxspsuvtypmhtwr.supabase.co/functions/v1/offerwall-gg-rewards`. Macros requises : `userId`, `transactionId`, `currencyAmount`, `status`, `test`, `signature`. Macros facultatives : `offerId`, `offerName`, `goalId`, `currencyName`.
5. Ajouter `OFFERWALL_GG_SECRET_KEY` dans Supabase → Edge Functions → Secrets, ou depuis l'espace OWNER → Clés & accès après authentification MFA AAL2 récente. Jamais dans Vite/GitHub/frontend.
6. Ajouter la clé publique du placement comme variable GitHub Actions `VITE_OFFERWALL_GG_PUBLIC_KEY` (ou variable de build équivalente). Elle identifie le placement mais n'authentifie pas les callbacks.
7. Ajouter l'origine exacte approuvée aux domaines autorisés du placement. Tester le bouton de test du fournisseur (`test=1`) : réponse 200/OK, aucun crédit.
8. Déployer la migration et l'Edge Function uniquement après staging, puis tester avec un compte interne et rapprocher la conversion dans le tableau de bord fournisseur.

## Blocage sécurité temporaire — callbacks live

L'inspection de l'Edge Function a confirmé que le HMAC documenté porte uniquement sur `userId:transactionId:currencyAmount`. Les champs `status` et `test` ne sont pas inclus dans cette signature. Un callback de test signé pourrait donc être modifié de `test=1` vers `test=0`, ou son statut pourrait être changé, sans invalider le HMAC.

En attendant une vérification indépendante via une API partenaire authentifiée qui confirme au minimum le statut réel, le mode test/live et l'identifiant de transaction, le code de la branche corrective répond désormais :
- `test=1` : `OK`, sans crédit ;
- `test=0` : `LIVE_CALLBACK_AUTHENTICATION_UNAVAILABLE` (503), sans appel RPC et sans écriture de récompense ;
- autre valeur : rejet.

Cette protection est volontairement fail-closed : les récompenses live Offerwall.GG sont temporairement indisponibles. Ne pas réactiver les crédits avant preuve d'un endpoint de confirmation fournisseur authentifié et tests d'altération des champs non signés.

## Sécurité et comptabilité
- Connexion obligatoire ; le navigateur reçoit une référence UUID opaque émise côté serveur, pas le UUID auth de l'utilisateur.
- HMAC-SHA256 vérifié sur la chaîne exacte `userId:transactionId:currencyAmount`, comparaison à temps constant.
- Les callbacks de test ne créditent jamais.
- Idempotence sur `(transaction_id,event_status)` : conversion et reversal partagent le même ID mais restent deux événements.
- Les reversals débitent les points FREE disponibles. Le reliquat est enregistré et récupéré sur les futures récompenses FREE ; le solde ne devient jamais négatif.
- Les allocations de récupération sont suivies afin qu'un reversal ultérieur d'une récompense ayant apuré une dette rétablisse correctement cette dette.
- Pas de crédit EUR/REWARD/POKER, pas de retrait, pas de paiement déclenché. Les revenus `payoutUsd` ne sont pas signés par le callback et ne servent pas à calculer les commissions OWNER/parrainage.

## Conformité avant activation
- Les conditions éditeur indiquent que l'éditeur paie lui-même ses utilisateurs et assume sa responsabilité envers eux ; la société opératrice indiquée est établie aux Seychelles. Lire les contrats, politique de confidentialité, règles de trafic, modalités de paiement et transferts hors EEE.
- Faire valider le modèle par un conseil compétent en droit français : statut des récompenses et cartes cadeaux, fiscalité de l'activité, conditions utilisateurs et obligations d'information. Les recettes issues d'activités exercées via des plateformes en ligne peuvent être imposables et déclarables en France ; la catégorie exacte dépend du modèle réel.
- Mettre à jour la politique de confidentialité et le registre RGPD : finalités, base légale, données transmises, destinataires, conservation, transferts internationaux et droits.
- Le mur n'est chargé qu'après action explicite de l'utilisateur. Si le fournisseur ou ses annonceurs utilisent des traceurs soumis au consentement, obtenir le consentement préalable conforme CNIL avant activation.
- Garder poker réel, retraits en espèces et conversion vers une valeur monétaire désactivés tant que leur conformité spécifique n'est pas validée.

## Alternative déjà préparée dans CASH ZONE : ayeT-Studios

**Point de vigilance comptable AYET :** la fonction actuelle accepte les identifiants de reversal préfixés `r-` documentés par AYET et débite le solde FREE disponible, sans rendre le solde négatif. En revanche, si le solde est insuffisant, le reliquat du chargeback n'est pas enregistré pour récupération ultérieure. Garder les reversal callbacks désactivés jusqu'à une migration corrective et des tests de bout en bout.
Le dépôt contient déjà l'Edge Function `ayet-rewards`, son HMAC et son traitement SQL. ayeT-Studios propose un Web Offerwall pour les placements Website et une documentation de callbacks signés. C'est une solution de repli à comparer si Offerwall.GG refuse le domaine gratuit actuel.

Limites à connaître avant de basculer :
- La documentation ayeT précise que le Web Offerwall est surtout conçu pour le navigateur mobile/desktop et qu'il est moins adapté aux WebViews ; elle recommande de sortir vers le navigateur mobile pour un usage in-app.
- ayeT-Studios est une GmbH allemande et sa politique de confidentialité indique un traitement possible de données EEE sur AWS aux États-Unis ; les mécanismes de transfert et l'accord de traitement doivent donc être examinés.
- L'existence du code et de la fonction ne prouve pas que le compte éditeur, les adslots, les identifiants et les callbacks sont configurés ou approuvés.
- Ne pas activer les deux fournisseurs simultanément sur un même parcours avant d'avoir défini la source de vérité et testé les doublons.

Références ayeT :
- https://docs.ayetstudios.com/v/product-docs/offerwall/web-integrations/web-offerwall
- https://docs.ayetstudios.com/v/product-docs/callbacks-and-testing/callbacks/offerwall-callbacks
- https://www.ayetstudios.com/PrivacyPolicy
- https://www.ayetstudios.com/publisher-terms

## Références
- https://offerwall.gg/developers/quickstart
- https://offerwall.gg/developers/postbacks
- https://offerwall.gg/developers
- https://offerwall.gg/legal/publisher-terms
- https://www.cnil.fr/fr/cookies-et-autres-traceurs/que-dit-la-loi
- https://www.cnil.fr/fr/la-prospection-b-to-c-quelles-regles-pour-transmettre-des-donnees-des-partenaires
