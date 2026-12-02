# CASH ZONE — Administration sécurisée des intégrations

## Statut
Conception préparatoire sur une branche isolée. Aucun secret n'est lu, créé, modifié ou déployé. Aucun changement de production n'est effectué par ce document.

## Objectif
Fournir un agent d'administration des intégrations, distinct de l'agent OWNER conversationnel, réservé au compte OWNER vérifié en base (Jeny Wap). L'agent peut préparer une opération, mais un moteur serveur indépendant décide si elle est autorisée. L'IA ne reçoit jamais de pouvoir d'exécution libre.

## Règles non négociables
1. Autorisation côté serveur sur chaque requête : JWT Supabase valide, utilisateur authentifié, rôle `profiles.role = 'OWNER'`, et identité OWNER correspondant à l'identifiant immuable configuré côté serveur. Ne jamais se fier au nom affiché, à `user_metadata`, à un e-mail fourni par le client ou à l'interface.
2. Réauthentification récente pour toute opération sensible. Refuser les sessions trop anciennes et exiger une nouvelle authentification forte avant l'approbation.
3. Double étape : proposition puis approbation explicite. L'approbation affiche l'intégration, le nom exact du secret, l'action (créer/remplacer/révoquer), l'environnement et les conséquences. Confirmation liée à un identifiant d'opération à usage unique et à une empreinte de la proposition.
4. Expiration courte des propositions, usage unique, protection contre rejeu, idempotence, limitation de débit et verrouillage après échecs répétés.
5. Liste blanche stricte des intégrations et noms de secrets. Aucune commande libre, aucun nom d'environnement arbitraire, aucun shell, aucune URL cible fournie par le modèle.
6. Les valeurs secrètes ne sont jamais renvoyées, affichées, journalisées, incluses dans les prompts IA ou renvoyées au navigateur. Les lectures/listages de valeurs secrètes sont interdits. L'interface ne montre que le nom, l'état de configuration et la date de rotation si disponible.
7. Le jeton d'administration du fournisseur (ex. Supabase Management API) est conservé uniquement dans le gestionnaire de secrets serveur, avec le minimum de permissions. Il ne doit jamais être présent dans le frontend, Git, les logs ou la base applicative.
8. Journal d'audit append-only : demandeur, OWNER vérifié, action, intégration, nom de secret, environnement, résultat, horodatage, identifiant d'opération et motif. Jamais la valeur du secret ni son empreinte brute.
9. Refus par défaut si une vérification, un fournisseur ou le journal d'audit est indisponible. Aucun contournement de sécurité.
10. Les changements de production ne sont jamais automatiques : approbation humaine explicite et confirmation séparée avant toute action de production.

## Architecture cible
- Interface « Clés & accès » : état non sensible, préparation d'une demande, écran de confirmation détaillé.
- Agent IA d'administration : aide à diagnostiquer et prépare une proposition structurée ; aucune capacité réseau ou outil direct de modification des secrets.
- API serveur d'administration : authentifie, vérifie le rôle OWNER, valide la liste blanche, crée les propositions et consomme les approbations.
- Adaptateur fournisseur isolé : effectue uniquement les opérations autorisées via API officielle, sans endpoint de lecture des valeurs.
- Stockage des demandes et journal d'audit : accès strictement réservé aux fonctions serveur ; RLS activée ; aucune lecture client.
- Gestionnaire de secrets serveur : conserve les jetons d'administration et les secrets applicatifs.

## Cycle d'une opération
1. Jeny Wap demande une action (ex. rotation d'une clé OpenAI).
2. Le serveur vérifie la session et les droits, valide l'intégration et crée une proposition expirant rapidement.
3. L'écran présente les détails exacts et les impacts. Aucune valeur secrète n'est affichée.
4. Jeny Wap se réauthentifie si nécessaire, puis approuve explicitement cette proposition précise.
5. Le serveur vérifie à nouveau identité, rôle, fraîcheur de session, expiration, usage unique, empreinte et environnement.
6. L'adaptateur exécute uniquement l'action allowlistée ; le résultat est contrôlé sans jamais lire la valeur secrète.
7. Le serveur écrit le résultat dans le journal d'audit. En cas d'échec, il échoue de manière fermée et signale l'étape sans exposer de détails sensibles.

## Actions initialement autorisées (à valider avant implémentation)
- Vérifier la présence/configuration d'un secret sans révéler sa valeur.
- Créer ou remplacer un secret parmi une liste blanche prédéfinie.
- Révoquer un secret parmi une liste blanche prédéfinie.
- Consulter les métadonnées non sensibles des intégrations.
Toute extension (droits, domaines, paiements, migrations, déploiement, accès utilisateur) nécessite une revue distincte et une approbation explicite.

## Dépendances et limites connues
- Le fournisseur doit exposer une API officielle de gestion des secrets.
- Le jeton d'administration correspondant doit être ajouté directement dans le gestionnaire de secrets du fournisseur par un OWNER ; il ne doit jamais être collé dans le chat.
- Les outils connectés actuellement disponibles ne permettent pas de créer/lire/modifier les secrets Supabase Edge Functions. La fonction `owner-control-agent` existante est en lecture seule.
- L'agent d'administration ne doit pas être déclaré opérationnel tant que l'adaptateur, la vérification d'identité immuable, la réauthentification, les tests de sécurité et les secrets serveur ne sont pas configurés et validés.

## Tests obligatoires avant toute mise en production
- Un utilisateur non connecté, un utilisateur standard et un OWNER non autorisé sont refusés.
- Seul l'identifiant OWNER immuable autorisé peut proposer et approuver.
- Session ancienne, approbation expirée, approbation réutilisée, empreinte modifiée et rejeu sont refusés.
- Nom de secret, intégration, environnement ou action hors liste blanche sont refusés.
- Aucune valeur secrète n'apparaît dans les réponses, logs, erreurs, prompts ou tables applicatives.
- Indisponibilité du journal d'audit ou du fournisseur entraîne un refus fermé.
- Vérifier rotation, révocation, reprise après échec et idempotence sur un environnement de test.
- Revue de sécurité indépendante avant activation en production.

## Décision de déploiement
Cette branche est une proposition de conception. Ne pas fusionner ni déployer avant implémentation complète, tests, revue de sécurité et approbation explicite de Jeny Wap.
