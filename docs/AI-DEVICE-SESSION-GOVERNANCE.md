# Gouvernance des sessions appareils — CASH ZONE

## Objectif

Éviter les boucles audio, les doublons de tâches et les confusions entre les deux appareils utilisés par OWNER. Cette politique décrit des sessions indépendantes ; elle ne prétend pas qu'une session ChatGPT peut piloter ou contacter l'autre appareil.

## Identités logiques

- `se-primary` : session principale sur l'iPhone SE, utilisée directement par OWNER.
- `iphone13-secondary` : session secondaire sur l'iPhone 13, activée et pilotée manuellement par OWNER.

Ces identifiants sont des étiquettes de gouvernance, pas des identifiants matériels vérifiés ni des mécanismes d'authentification. L'identité réelle d'un appareil devra être établie par une inscription sécurisée côté serveur avant toute autorisation spécifique à l'appareil.

## Règles de communication

1. Aucun canal assistant-à-assistant n'est autorisé entre les deux sessions.
2. Aucun assistant ne doit déclencher spontanément une sortie vocale destinée à l'autre appareil.
3. La session secondaire reste sans Voice tant que OWNER ne décide pas explicitement le contraire dans son application.
4. Aucun microphone ne doit être utilisé pour capter ou retransmettre la sortie audio de l'autre session.
5. Une tâche ne passe d'un appareil à l'autre que si OWNER la transmet explicitement, ou si un futur relais backend authentifié est conçu, audité et autorisé.
6. Une réponse ou un silence d'une session ne vaut jamais approbation de l'autre session.

## Attribution et exécution des tâches

- Toute tâche partagée doit posséder un identifiant unique côté serveur.
- Le serveur doit vérifier l'utilisateur OWNER, les permissions et, pour les opérations sensibles, le niveau MFA/AAL2 requis.
- Les exécutions doivent utiliser des verrous ou leases à durée limitée, une clé d'idempotence et un état explicite : `queued`, `running`, `succeeded`, `failed`, `cancelled`.
- Un même travail ne doit pas être lancé deux fois parce que deux appareils affichent la même demande.
- Les sessions ne doivent pas partager de jetons d'accès, de secrets ou de stockage local.
- Les journaux doivent tracer l'origine déclarée de la demande, l'identifiant de tâche, l'agent responsable et le résultat, sans enregistrer de secrets.

## Limites opérationnelles actuelles

- Deux conversations ChatGPT distinctes ne se découvrent pas et ne se coordonnent pas automatiquement.
- L'application CASH ZONE ne doit afficher un appareil comme connecté, actif ou contrôlable qu'après une preuve backend vérifiable.
- En l'absence d'un service de relais authentifié et testé, l'iPhone 13 est un contexte de travail indépendant ; il n'est pas un worker distant.
- Les agents du manifeste en statut `CONFIGURED` ne doivent pas être présentés comme des runtimes actifs.
- Aucun mécanisme de coordination ne doit contourner les permissions OWNER, MFA/AAL2, les quotas ou les validations de production.

## Critères d'acceptation avant tout futur relais

- Enrôlement explicite de chaque appareil avec révocation possible.
- Authentification et autorisation côté serveur, sans secret dans le navigateur.
- Canal de tâches unidirectionnel et auditable, sans flux audio.
- Idempotence, leases, reprise après panne et prévention des doubles exécutions.
- Tests prouvant l'absence de capture audio et de déclenchement vocal inter-appareils.
- Affichage honnête des états : appareil enregistré, session présente, tâche reçue, tâche exécutée ; ne pas confondre ces états.
- Validation OWNER avant activation en production.

## Décision de sécurité par défaut

Tant que ces critères ne sont pas satisfaits, les deux sessions restent isolées. OWNER demeure l'unique intermédiaire humain pour transmettre une consigne d'une session à l'autre.
