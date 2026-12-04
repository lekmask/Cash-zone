# CASH ZONE — Passkeys et simplification de l'accès OWNER

## État vérifié le 4 décembre 2026

- Frontend: `@supabase/supabase-js` déclaré en `^2.120.0`; le lockfile résout `2.120.0`.
- Client Supabase: `src/supabase.js`, session persistée dans le navigateur.
- Les écrans de gestion OWNER dans `src/App.jsx` utilisent actuellement TOTP et vérifient le niveau `aal2`.
- `supabase/functions/owner-control-agent/index.ts` valide le JWT avec `getUser(token)`, puis exige le rôle OWNER et `hasAal2(token)`.
- `integration-control-agent` exige actuellement `aal2` et une authentification récente (5 minutes).
- La migration `20261204130000_shared_owner_account_members.sql` protège aussi plusieurs accès SQL/RLS avec `is_owner_aal2()`.

Aucun compte, facteur MFA, rôle, solde, historique, secret ou paramètre de production n'est modifié par ce document.

## Objectif UX

1. Proposer une passkey WebAuthn (Face ID / Touch ID / code de l'appareil) pour la connexion quotidienne.
2. Conserver l'e-mail et le mot de passe comme récupération.
3. Permettre plusieurs passkeys et leur révocation depuis le profil.
4. Réduire les demandes de vérification répétées sur un appareil, sans faire d'un indicateur local ou d'un cookie une preuve d'identité.
5. Conserver les contrôles OWNER serveur et SQL jusqu'à ce qu'une nouvelle preuve cryptographique, vérifiée côté serveur et couverte par des tests, remplace explicitement AAL2.

## Limite importante

La documentation Supabase décrit `signInWithPasskey()` et `registerPasskey()` comme des cérémonies WebAuthn complètes. Elle qualifie toutefois les Passkeys d'expérimentales. Les docs consultées ne garantissent pas qu'une session créée par passkey seule porte `aal2` ni qu'elle remplace un facteur MFA Supabase pour les RPC et politiques SQL actuelles.

**Décision de sécurité :** ne jamais remplacer `hasAal2()`, `is_owner_aal2()` ou les contrôles équivalents par `aal1`, un booléen `trustedDevice`, un état React, localStorage ou une simple réauthentification par mot de passe.

## Déploiement par étapes

### Étape 0 — Pré-requis (aucun changement de production)
- Vérifier le réglage Authentication → Passkeys du projet Supabase.
- Configurer le WebAuthn RP ID et les origines exactes autorisées.
- Confirmer les origines de la Mini App Telegram et de l'hébergement web; les passkeys exigent un contexte WebAuthn valide (HTTPS et RP ID cohérent).
- Vérifier la compatibilité dans le navigateur iOS réellement utilisé et dans le navigateur intégré Telegram. Prévoir un repli vers le navigateur système si WebAuthn n'est pas disponible dans la WebView.

### Étape 1 — Passkey en connexion facultative (code ajouté dans la branche)
- `src/supabase.js` active explicitement `auth.experimental.passkey`.
- Le formulaire de connexion propose « Se connecter avec Face ID / passkey »; e-mail/mot de passe et lien e-mail restent disponibles.
- Le profil permet d'enregistrer, lister et révoquer les passkeys du compte connecté.
- Le code ne configure pas le Dashboard Supabase et ne change aucun paramètre de production. Les passkeys ne fonctionneront qu'après activation et configuration du RP ID/origines sur le projet.
- Le SDK indique que cette API est expérimentale; la compatibilité iOS Safari et Telegram WebView doit encore être validée sur appareils réels.
- Gérer annulation, appareil incompatible, challenge expiré, passkey absente et récupération.
- Aucun changement des contrôles AAL2 OWNER à cette étape.

### Étape 2 — Vérifications et tests
- Tests sur iPhone Safari, iOS WebView/Telegram, navigateur desktop et Android.
- Tests avec comptes USER et OWNER distincts.
- Vérifier que l'authentification passkey seule ne donne pas accès aux opérations OWNER si le JWT n'a pas le niveau exigé.
- Vérifier qu'un utilisateur ne peut pas enregistrer une passkey sur le compte d'un autre utilisateur.
- Tester révocation, perte d'appareil, expiration de session, challenge rejoué, origine/RP ID incorrects et limitation de débit.

### Étape 3 — Réduction du TOTP (séparée, non automatique)
- Étudier une méthode step-up reconnue par Supabase et par les politiques SQL, ou une architecture de preuve ponctuelle signée, à durée courte, à usage unique, liée à l'utilisateur, l'action et l'appareil.
- Toute nouvelle preuve doit être vérifiée par le serveur et utilisable par les fonctions et RPC sensibles; elle doit avoir anti-rejeu, révocation, expiration, journalisation et tests négatifs.
- Ne pas supprimer les facteurs TOTP existants avant qu'une nouvelle méthode ait été testée sur les deux comptes OWNER et que tous les chemins sensibles aient été migrés.
- Ne pas modifier les rôles ou la migration partagée OWNER pendant cette étape.

## « Appareil de confiance »

Un appareil reconnu peut mémoriser une préférence d'interface ou éviter des écrans d'explication. Il ne constitue pas à lui seul une authentification forte. La confiance de sécurité doit reposer sur la passkey (clé privée non exportée ou protégée par l'authentificateur), une session valide et les contrôles serveur. La révocation doit être possible.

## Critères d'acceptation

- Connexion passkey facultative intégrée dans le code; fonctionnement réel à confirmer après configuration Supabase et tests sur appareils.
- Aucun secret, clé privée ou jeton d'accès dans le code source, logs ou stockage applicatif non sécurisé.
- Les comptes Lek et Jenny restent deux identités Auth distinctes; aucun portefeuille, solde ou historique n'est fusionné.
- Les contrôles OWNER restent refusés aux utilisateurs non OWNER et aux sessions ne remplissant pas le niveau d'assurance requis.
- Tests positifs et négatifs automatisés; build et contrôles CI verts.
- PR revue avant fusion; aucun déploiement Supabase ou changement de production sans autorisation et fenêtre de déploiement distinctes.

## Références officielles

- https://supabase.com/docs/guides/auth/passkeys
- https://supabase.com/docs/reference/javascript/auth-registerpasskey
- https://supabase.com/docs/reference/javascript/auth-signinwithpasskey
