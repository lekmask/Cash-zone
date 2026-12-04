# Configuration requise — MFA SMS OWNER

La branche `feature/owner-sms-mfa` remplace le parcours d'inscription TOTP par un parcours téléphone Supabase MFA :
1. le propriétaire saisit son numéro au format international E.164 (ex. `+33612345678`) ;
2. Supabase Auth inscrit le facteur téléphone ;
3. l'appel `mfa.challenge()` déclenche l'envoi du code ;
4. `mfa.verify()` valide le facteur ;
5. l'interface vérifie `currentLevel === "aal2"` avant de déclarer la session renforcée.

## Blocage de configuration constaté dans le dépôt

Dans `supabase/config.jsonc`, les valeurs versionnées sont actuellement :
- `auth.sms.enabled = false`
- `auth.mfa.phone.enroll_enabled = false`
- `auth.mfa.phone.verify_enabled = false`

Ces valeurs locales ne prouvent pas à elles seules la configuration distante du projet hébergé. L'état distant du fournisseur SMS n'a pas pu être lu avec les outils disponibles.

## À faire dans Supabase avant le premier SMS

1. Dans Authentication → Providers / Phone, activer le fournisseur téléphone.
2. Configurer un fournisseur SMS pris en charge (par exemple Twilio) et ses identifiants dans les réglages sécurisés Supabase, jamais dans GitHub, le navigateur ou le chat.
3. Dans Authentication → Multi-Factor Authentication, autoriser l'enrôlement et la vérification MFA par téléphone.
4. Vérifier les limites d'envoi, le modèle SMS et les coûts applicables.
5. Tester avec un numéro de test non-OWNER avant l'enrôlement du compte OWNER.

## Garde-fous

- Ne pas activer les réglages de production ni déployer avant que le fournisseur SMS soit configuré et testé.
- Ne pas supprimer un éventuel facteur TOTP déjà vérifié.
- Le numéro Telegram n'est pas transmis automatiquement par Telegram Mini Apps ; le propriétaire le saisit lui-même dans l'écran sécurisé.
- Le serveur et les fonctions OWNER continuent d'exiger le JWT Supabase validé, le rôle OWNER et le niveau `aal2`.
- Aucun rôle, compte, solde, historique ou secret n'est modifié par ce changement.
