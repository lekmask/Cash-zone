# CASH ZONE — Plan de remplacement MFA par passkeys

## État constaté

- Le client utilise `@supabase/supabase-js ^2.120.0`.
- Le client Supabase est créé dans `src/supabase.js`.
- Le profil contient un panneau TOTP dans `src/App.jsx`.
- Les opérations sensibles `integration-control-agent` exigent un JWT AAL2, une authentification de moins de cinq minutes et le rôle OWNER vérifié côté serveur.
- `owner-control-agent` et les RPC/RLS OWNER s'appuient également sur AAL2.
- Les facteurs TOTP existants ne doivent pas être supprimés avant une migration vérifiée.

## Pourquoi ne pas activer les passkeys directement en production

Supabase documente les passkeys WebAuthn comme une fonctionnalité expérimentale et exige une configuration serveur explicite : passkeys activées, RP ID, nom affiché et origines HTTPS autorisées.

Les origines actuellement connues du projet sont notamment `lekmask.github.io` et `cash-zone.krs93bangbang.workers.dev`. Le RP ID doit être un domaine contrôlé et valide au regard de WebAuthn. Les domaines d'hébergement mutualisés/suffixes publics ne doivent pas être présumés utilisables comme RP ID. Aucun domaine personnalisé stable et contrôlé n'a été confirmé dans les fichiers consultés. Il serait donc dangereux de publier une inscription passkey qui ne pourrait pas fonctionner durablement.

**Prérequis bloquant :** choisir et configurer un domaine personnalisé stable, puis vérifier les origines de la Mini App Telegram et de l'application web. Ne jamais changer le RP ID après l'inscription des premières clés, car cela invaliderait les passkeys existantes.

## Architecture cible

1. **Connexion courante :** passkey WebAuthn (Face ID / Touch ID / gestionnaire de clés compatible), avec connexion e-mail/mot de passe comme récupération.
2. **Enrôlement :** utilisateur déjà authentifié, adresse confirmée, passkey enregistrée via l'API Supabase Auth; proposer au moins une seconde clé de secours.
3. **Appareil reconnu :** ne jamais faire confiance à un booléen localStorage, cookie non signé, User-Agent ou empreinte navigateur. Toute reconnaissance persistante doit reposer sur un identifiant de credential vérifié côté serveur, révocable, journalisé et soumis à une politique d'expiration.
4. **Opérations OWNER :** conserver les contrôles de rôle, d'identité et d'autorisation côté serveur. Une passkey de connexion ne doit pas être assimilée automatiquement à AAL2. Vérifier les claims JWT `aal`, `amr`, `auth_time` et le comportement exact du fournisseur avant toute modification des gardes AAL2.
5. **Repli :** mot de passe + procédure de récupération vérifiée; aucune clé secrète ni code temporaire dans le chat.
6. **Migration MFA :** conserver les facteurs TOTP existants jusqu'à ce qu'une nouvelle méthode ait été enrôlée et testée sur les comptes OWNER concernés, que les fonctions Edge, RPC, RLS et politiques aient été migrées et que les scénarios d'accès soient réussis.

## Plan d'exécution sans risque

### Phase A — Préparation
- Confirmer un domaine personnalisé stable et ses origines HTTPS.
- Vérifier la configuration Passkeys dans Supabase Auth et la version réelle du SDK.
- Ajouter une interface d'enrôlement/gestion passkey derrière un feature flag désactivé par défaut.
- Garder le TOTP disponible comme secours pendant la transition.

### Phase B — Tests isolés
- Tester inscription, annulation, connexion, révocation, changement d'appareil et récupération.
- Vérifier les claims JWT émis après authentification passkey; ne pas supposer qu'ils satisfont AAL2.
- Tester les comptes OWNER et non-OWNER, les deux identités distinctes, les sessions expirées et les tentatives de rejeu.
- Vérifier que les refus côté serveur restent effectifs lorsque l'interface est contournée.

### Phase C — Migration contrôlée
- Déployer d'abord la compatibilité serveur et les tests, sans supprimer les facteurs.
- Basculer les contrôles sensibles uniquement si le fournisseur fournit une preuve d'authentification suffisamment forte et vérifiable côté serveur.
- Maintenir une voie de récupération indépendante.
- Ne retirer le TOTP qu'après validation de chaque compte OWNER et confirmation qu'aucune fonction, RPC ou politique ne dépend encore d'AAL2 TOTP.

## Critères d'acceptation obligatoires

- Aucune modification de rôles, comptes, portefeuilles, soldes, transactions ou données métier.
- Aucun secret Supabase/service-role dans le navigateur ou le dépôt.
- Aucun accès OWNER obtenu par un indicateur client.
- Les tests non-OWNER et sans authentification échouent côté serveur.
- Les tests OWNER réussissent uniquement avec la preuve d'authentification attendue.
- Retour arrière documenté et testable.
- Aucun déploiement de production automatique depuis cette préparation.

## Décision de sécurité

À ce stade, le dépôt ne doit pas retirer l'AAL2 ni supprimer les facteurs MFA. Le prérequis domaine/RP ID et la preuve de niveau d'assurance des passkeys ne sont pas établis. Cette note prépare le remplacement sans affaiblir les contrôles existants.


## État de référence actuel — 6 décembre 2026

- Aucun domaine HTTPS personnalisé/RP ID stable n'est confirmé dans la configuration du projet ; ne pas activer WebAuthn/Passkeys tant que l'origine de confiance n'est pas fixée.
- Les contrôles OWNER AAL2 existants restent obligatoires. Une passkey ne doit jamais être traitée comme AAL2 sans preuve dans les claims JWT et validation côté serveur.
- TOTP/mot de passe et les procédures de récupération existantes ne doivent pas être supprimés pendant une migration.
- Aucun facteur n'est activé, désactivé ou réinitialisé par ce document. Toute future implémentation doit rester feature-gated et tester les parcours de récupération, de révocation et les appareils multiples avant activation.
