# OCTOPUS — dossier de conception et plan de réalisation

Date : 2026-12-10  
Statut : chantier dédié autorisé sur `feature/octopus-central-interface`. Première livraison documentaire ; aucune fonctionnalité runtime déclarée opérationnelle.

## 1. Décision OWNER

- Une identité Octopus et une mémoire logique uniques.
- Deux surfaces : intégration dans CASH ZONE / Espace OWNER et espace de travail indépendant.
- Les deux surfaces utilisent le même backend, le même registre de conversations et les mêmes règles d'accès.
- Voix hybride : moteur local/gratuit prioritaire ; moteur avancé uniquement si un fournisseur est explicitement autorisé et si son coût est nul ou couvert par une autorisation OWNER spécifique.
- Si aucun moteur vocal autorisé n'est disponible, Octopus reste utilisable en texte. Aucun essai payant, abonnement, upgrade ou consommation facturable implicite.
- Octopus est l'unique interface conversationnelle destinée à OWNER. Le Contremaître et les autres agents deviennent des services internes qui rendent leurs résultats à Octopus.
- Les agents ne peuvent ni contacter OWNER en direct, ni contourner Octopus, ni s'accorder des permissions.

## 2. Périmètre et limites

OCTOPUS est un chantier distinct des autres projets et réutilise le dépôt CASH ZONE uniquement pour l'intégration demandée. Il ne crée ni deuxième dépôt de production, ni deuxième base, ni nouvel environnement facturable.

Un agent externe ne peut pas lire automatiquement les conversations privées d'autres fils ChatGPT. Chaque source doit être connectée par un connecteur, une API, un export ou un adaptateur MCP/A2A autorisé. L'interface affichera clairement les sources réellement connectées et leurs permissions ; elle ne simulera jamais un accès inexistant.

## 3. Architecture cible

```text
OWNER
  |
  v
OCTOPUS — identité, conversation, voix, widgets, mémoire logique
  |                 |
  |                 +-- CASH ZONE / Espace OWNER
  |                 +-- Espace Owner autonome
  |
  +-- Session & Permission Gateway (refus par défaut)
  +-- Conversation Registry / Event Bus
  +-- Memory Router
  |     +-- Supabase : index, métadonnées, ACL, états
  |     +-- Blomp / Memory Cloud : contenus selon adaptateurs validés
  +-- Provider Router
  |     +-- fournisseurs IA autorisés et vérifiés individuellement
  |     +-- modèles locaux lorsqu'ils sont réellement disponibles
  +-- MCP / A2A Gateway
  +-- Agent Registry
        +-- Contremaître
        +-- Gouverneur / Orchestrateur de capacité (OBSERVE_ONLY au départ)
        +-- Directeur IA
        +-- Agent Outils
        +-- Auditeur sécurité
        +-- spécialistes métier
```

Chaque message inter-agent doit porter au minimum : `mission_id`, `task_id`, `conversation_id`, `agent_id`, `source`, `provenance`, `permission_scope`, `status`, `created_at` et une référence d'audit. Les résultats sont remontés dans la conversation Octopus ; pas de canal caché.

## 4. Identité et mémoire uniques

- Identifiant logique stable : `octopus_owner` (à lier à l'identifiant authentifié OWNER côté serveur, jamais à une valeur frontend faisant autorité).
- `conversation_id` stable entre les deux interfaces.
- Les préférences d'interface, widgets, résumés, index de conversations et pointeurs de mémoire sont synchronisés côté serveur.
- Les contenus de mémoire et pièces jointes suivent une politique de classification, rétention, chiffrement et restauration.
- Supabase ne conserve que les index/métadonnées nécessaires selon le schéma validé ; Blomp reste soumis aux adaptateurs et contrôles déjà approuvés.
- Les iPhone SE et iPhone 13 sont des terminaux d'interface/validation : aucun secret de fournisseur, identifiant FTP/SFTP ou accès privilégié Supabase ne leur est exposé.

## 5. Chat et widgets

Fonctions attendues :
- conversation persistante texte et multimodale ;
- reprise d'une conversation d'un espace à l'autre ;
- widgets déplaçables, redimensionnables, minimisables, épinglables, masquables et fermables ;
- catalogue avec recherche, catégories et favoris ;
- dispositions sauvegardées par utilisateur et synchronisées ;
- résumé et index transversal des conversations autorisées ;
- accessibilité clavier/tactile et mise en page iPhone-first ;
- états explicites : connecté, hors ligne, synchronisation en attente, erreur.

Aucun widget ne doit annoncer une action qu'il ne peut pas réellement exécuter. Les commandes sensibles demandent une confirmation OWNER et affichent leur résultat vérifié.

## 6. Voix hybride

Ordre de sélection :
1. détection des capacités locales disponibles (reconnaissance vocale et synthèse vocale natives du navigateur/appareil) ;
2. sélection du moteur local réellement configuré et testé ;
3. recours à un fournisseur avancé seulement si son endpoint, son modèle, ses droits, ses quotas et son coût ont été vérifiés et autorisés ;
4. retour au texte si aucun moteur autorisé n'est disponible.

La synthèse vocale du navigateur n'est pas assimilée à une conversation IA temps réel. La reconnaissance vocale, la synthèse, le streaming, l'interruption et la latence sont testés séparément. Pas de stockage audio par défaut ; toute conservation nécessite une politique et un consentement explicites.

## 7. Sécurité et gouvernance

- Authentification OWNER et contrôle d'autorisation côté serveur à chaque action.
- Moindre privilège, refus par défaut, séparation lecture/écriture.
- Agents inactifs par défaut ; aucun démarrage automatique ou élévation de privilèges.
- Actions de production, paiements/retraits, secrets, migrations, publication, activation d'agents et changements de permissions : approbation OWNER explicite.
- Aucun secret dans le frontend, les journaux, les prompts ou les messages inter-agents.
- Journal d'audit append-only côté serveur, avec identifiants de corrélation.
- Les téléphones ne sont pas des workers et ne disposent pas d'accès directs à la base ou au Memory Cloud.

## 8. Lots de réalisation et critères d'acceptation

### O1 — Noyau et contrat d'identité
Livrer le contrat d'identité, les interfaces de session, le registre de conversation et le modèle d'événements. Critères : identité serveur vérifiée, même conversation lisible dans les deux surfaces, refus d'accès inter-utilisateurs testé.

### O2 — Interface et widgets
Livrer le shell Octopus, chat, catalogue et disposition persistante. Critères : déplacement/redimensionnement/pinning/masquage/reprise réellement fonctionnels sur mobile et desktop.

### O3 — Voix
Livrer les adaptateurs locaux et le routeur de voix avancée. Critères : disponibilité mesurée, bascule explicite, retour texte, absence d'appel payant non autorisé, tests interruption et permissions micro.

### O4 — Mémoire partagée
Livrer le routeur mémoire et les adaptateurs de stockage. Critères : synchronisation, ACL, export/restauration, gestion des conflits et preuve de round-trip. Ne pas présumer que FTP/SFTP est déjà disponible chez Blomp.

### O5 — Écosystème IA et agents
Livrer le registre fournisseurs, les adaptateurs MCP/A2A et la remontée des rapports agents. Critères : chaque fournisseur/outillage est marqué non configuré, configuré, testé ou indisponible sur preuve ; les conversations ChatGPT externes ne sont pas supposées accessibles.

### O6 — Intégration et validation
Brancher les deux surfaces, puis effectuer les tests de sécurité, build, tests unitaires, tests d'intégration et recette iPhone SE/iPhone 13. Critères : rapport de preuve par appareil et par scénario.

## 9. Jalons et règles de livraison

- Branche de travail : `feature/octopus-central-interface`.
- Branche de base : `integration/cash-zone-finalisation`.
- Pas de commit sur `main), merge, déploiement, migration distante ou modification de données de production.
- Chaque lot est livré par petits commits isolés, avec tests et rapport.
- Aucun agent ni worker n'est activé pendant le développement sans décision OWNER distincte.
- Politique zéro euro : dépendances existantes et solutions locales/gratuites en priorité ; toute option facturable reste désactivée.

## 10. Tableau de preuve initial

| Élément | État au démarrage |
|---|---|
| Branche dédiée créée | Vérifié |
| Spécification OCTOPUS versionnée | En cours de livraison |
| Noyau Octopus runtime | Non développé |
| Identité partagée serveur | Non vérifiée |
| Chat commun entre deux surfaces | Non développé |
| Widgets persistants | Non vérifiés |
| Voix locale | Non testée |
| Voix avancée | Non configurée/vérifiée |
| Mémoire synchronisée | Non démontrée |
| Connexions fournisseurs IA | À auditer individuellement |
| MCP/A2A | À intégrer et tester |
| Recette iPhone SE / iPhone 13 | Non réalisée pour OCTOPUS |


## 11. Avancement d'implémentation — 2026-12-10

### Réalisé dans la branche dédiée
- Contrat d'événements et de prévalidation des actions côté client.
- Schéma SQL additif préparé pour une conversation canonique `octopus_owner` par compte utilisateur, avec événements append-only.
- RLS activée ; lecture limitée à la ligne du propriétaire authentifié ; écritures réservées au rôle serveur.
- Edge Function `octopus-gateway` : vérification du JWT, du rôle OWNER, d'une MFA AAL2 récente et du compte OWNER canonique ; création/récupération de conversation, lecture d'historique, ajout idempotent de messages OWNER et génération de réponses via le routeur partagé `generateFreeAI` avec contrôle de permission `models.select`.
- Les clients ne peuvent pas forger des événements assistant ou agent ; ceux-ci sont réservés à une future passerelle serveur distincte.
- Entrées OCTOPUS ajoutées à CASH ZONE et à Owner Studio ; les deux appellent la même conversation serveur.
- Interface responsive, saisie texte, contrôles vocaux locaux conditionnels et widgets d'état configurables. Ordre des widgets réorganisable par glisser-déposer ou contrôles tactiles, visibilité réglable et disposition enregistrée côté serveur pour les deux espaces et appareils.

### Tests exécutés localement
- 5 tests du contrat de messages et de prévalidation : réussis.
- 5 tests de validation des messages de la passerelle : réussis avant l'ajout du test de disposition ; le nouveau test de disposition est intégré à la CI mais pas encore exécuté.
- Ces tests portent sur les modules JavaScript copiés dans un environnement Node local ; ils ne constituent pas une compilation complète du dépôt ni un test Edge Function en environnement Supabase.
- 5 tests statiques supplémentaires de schéma/RLS/passerelle/routeur gratuit ont été ajoutés au dépôt et intégrés à la CI. Une première exécution a validé ces tests après correction de deux assertions obsolètes ; la vérification globale s'est ensuite arrêtée sur une collision de version de migration, corrigée depuis. Nouvelle exécution en attente.

### Non réalisé / non validé
- Migration SQL non appliquée ; schéma distant non modifié.
- Edge Function non déployée ; aucune invocation réelle.
- Build Vite complet et suite CI du dépôt non exécutés.
- Conversation partagée non démontrée entre deux appareils.
- Route de réponse IA raccordée au routeur gratuit partagé (Groq avec confirmation zéro dépense, OpenRouter `:free`, Cloudflare avec garde zéro dépense, ou Ollama avec tunnel autorisé) ; aucun fallback payant. Le fonctionnement réel reste non vérifié tant que la configuration fournisseur n'a pas été auditée et la fonction déployée.
- Mémoire longue durée Blomp/Supabase non raccordée à OCTOPUS.
- Voix locale dépendante du navigateur/appareil ; reconnaissance vocale non garantie sur iOS. Voix avancée non configurée.
- Réorganisation et visibilité des widgets préparées avec persistance serveur, mais pas encore validées en exécution. Redimensionnement, minimisation, épinglage, catalogue complet et personnalisation avancée restent à livrer.
- Registre de fournisseurs, MCP/A2A, rapports des agents, recherche transversale et résumés non encore raccordés.

### Ordre des prochains lots
1. Tests statiques SQL/RLS et vérification de compilation de la fonction.
2. Préparation des adaptateurs de réponse IA et de la mémoire, sans clé ni service payant.
3. Widgets persistants et catalogue.
4. Adaptateurs de voix locale/avancée avec garde zéro coût.
5. Intégration agents/MCP/A2A avec permissions et audit.
6. Build complet, CI, revue sécurité et recette sur iPhone SE et iPhone 13.

Aucune ligne de cette section ne signifie que la migration ou la fonction est déployée en production.
