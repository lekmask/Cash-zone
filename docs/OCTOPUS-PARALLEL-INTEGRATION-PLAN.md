# OCTOPUS — plan d'intégration multi-volets

Date de préparation : 10 décembre 2026  
Branche de travail autorisée : `feature/octopus-central-interface`

## Règles non négociables

- Zéro dépense : aucun service, modèle, stockage ou abonnement payant ne doit être ajouté.
- Aucun secret dans le dépôt, le navigateur, les journaux ou les prompts.
- Les agents restent inactifs par défaut. Toute exécution d'agent exige une permission OWNER distincte.
- Aucun merge, changement de `main`, déploiement, migration distante ou écriture sur le compte Blomp réel dans ce chantier.
- Les surfaces CASH ZONE et Espace Owner utilisent une identité OCTOPUS unique et une conversation partagée, avec séparation des permissions par surface.
- Les statuts « présent dans le code », « testé », « connecté à un service réel », « déployé » et « validé sur appareil » restent distincts.

## État de départ constaté dans la branche

- La passerelle `octopus-gateway` gère une conversation canonique, son historique, les messages OWNER, la disposition des widgets et les réponses via le routeur IA gratuit.
- La passerelle exige une session OWNER et une authentification AAL2 récente. Les écritures d'événements sont effectuées côté serveur.
- Le panneau OCTOPUS est utilisé comme interface conversationnelle et expose les widgets statut, mémoire et agents.
- La voix actuelle repose sur les API vocales du navigateur (reconnaissance et synthèse). Ce n'est pas un transport audio bidirectionnel temps réel.
- Le connecteur Memory Cloud existant utilise l'API S3-compatible de Blomp. Il ne constitue pas un client FTP/SFTP.
- Le dépôt ne fournit pas de preuve d'un compte Blomp configuré, d'un test FTP/SFTP, d'une écriture mémoire réelle ou d'une recette physique sur iPhone SE/iPhone 13.

## Vérification fournisseur — Blomp

La page officielle Blomp consultée le 10 décembre 2026 décrit les interfaces de stockage S3 et OpenStack Swift. Elle ne documente pas un endpoint FTP/SFTP natif pour le compte Blomp. OpenStack Swift est une API de stockage objet distincte : Swift n'est pas FTP/SFTP et ne vaut pas validation de la cible demandée. Elle cite SFTPGo parmi les logiciels de serveur de fichiers pouvant utiliser Blomp comme backend S3 : cela décrit une couche serveur intermédiaire, pas un service SFTP fourni directement par Blomp.

Conséquences :
- Ne pas coder ni afficher « Blomp FTP/SFTP connecté » sur la seule base du choix d'architecture.
- Garder le connecteur S3 actuel identifié comme legacy/présent, sans l'activer comme cible mémoire finale sans décision explicite.
- Une voie SFTPGo impliquerait d'héberger et sécuriser un serveur supplémentaire, de gérer son coût, ses mises à jour et ses secrets. Elle n'est donc pas automatiquement compatible avec la contrainte zéro euro.
- La compatibilité et les conditions du compte Blomp doivent être confirmées auprès du support avant toute implémentation de transport.
- En attendant, l'index Supabase et les contrats abstraits peuvent être préparés, mais aucune écriture mémoire distante ne doit être activée.

Source fournisseur : https://www.blomp.com/ — pages « Why Blomp? », « Use Blomp your way » et « Servers and self-hosting » (consultées le 10 décembre 2026).

## Volets à faire avancer en parallèle

### A. Mémoire Blomp FTP/SFTP

1. Conserver Blomp comme fournisseur et FTP/SFTP comme protocole cible demandé.
2. Séparer le contrat de stockage du transport : `put`, `get`, `list`, `delete`, `healthcheck`, avec résultats typés et erreurs fermées.
3. Avant de choisir une bibliothèque, confirmer le protocole réellement proposé par le compte/serveur Blomp (hôte, port, FTPS explicite/implicite ou SFTP SSH, clés/empreintes, limites et quotas). Ne jamais déduire FTP/SFTP d'une compatibilité S3.
4. Vérifier que l'environnement d'exécution retenu autorise les connexions TCP sortantes et la gestion sûre des clés. Les Edge Functions ne doivent pas être supposées compatibles avec un client SSH/FTP natif sans test de runtime.
5. Les identifiants doivent être saisis dans un écran OWNER sécurisé puis conservés dans un coffre serveur. Aucun secret n'est demandé dans le chat ni ajouté à Git.
6. Supabase ne conserve que l'index, les métadonnées, les ACL et l'audit. Les contenus mémoire sont chiffrés côté serveur avant transfert.
7. Construire des tests unitaires avec transport simulé : chiffrement/déchiffrement, intégrité, isolation OWNER, namespace, taille maximale, erreurs réseau et reprise.
8. Le test aller-retour sur un compte réel, la restauration et l'ouverture des écritures restent bloqués jusqu'à une autorisation OWNER dédiée.

**Critère de sortie :** preuve documentée du protocole Blomp, adaptateur serveur compatible avec le runtime choisi, tests simulés réussis, puis test réel isolé approuvé séparément.

### B. Voix locale et voix avancée

1. Garder la voix navigateur comme mode local de secours, avec détection des capacités et gestion des permissions micro.
2. Définir un contrat indépendant du fournisseur : capture audio, état de session, transcription, réponse, lecture audio, annulation et bascule vers texte.
3. Ne pas présenter Web Speech API comme conversation vocale temps réel.
4. Piste locale étudiée : le projet open source Hugging Face `speech-to-speech` (licence Apache 2.0) fournit une chaîne VAD/STT/LLM/TTS locale et un serveur compatible WebRTC/WebSocket, sans API cloud obligatoire. Sa configuration recommandée demande toutefois environ 16 Go de mémoire unifiée sur Mac Apple Silicon ou 24 Go de VRAM sur une machine NVIDIA ; sur CPU, les réponses sont annoncées comme lentes. Ce n'est donc pas déployable directement sur les iPhone SE/iPhone 13 et ce n'est pas retenu tant qu'une machine hôte gratuite et disponible n'est pas confirmée.
5. N'ajouter ce transport avancé qu'après validation de la machine hôte, des performances, de la sécurité réseau et de l'absence de coût récurrent. Aucun serveur public, tunnel payant ou TURN payant ne doit être ajouté.
6. Ajouter des tests de machine d'état et de permissions avec APIs audio simulées ; le microphone et les haut-parleurs réels nécessitent une recette sur appareil.

**Critère de sortie :** flux audio bidirectionnel effectivement implémenté et testé, latence/erreurs mesurées, mode texte/local de secours fonctionnel. Tant que ce critère n'est pas atteint, l'interface doit afficher clairement « voix navigateur ».

### C. Identité et synchronisation des deux espaces

1. Conserver `octopus_owner` comme identité canonique et les surfaces `cash_zone` / `owner_workspace`.
2. Garder l'historique, les événements, les rapports et la disposition des widgets sous contrôle serveur OWNER.
3. Vérifier que les deux points d'entrée montent le même composant et utilisent la même session Supabase, sans créer une conversation secondaire.
4. Le panneau interroge la passerelle propriétaire toutes les 4 secondes pour rafraîchir l'historique sur l'autre surface/appareil, sans accès direct du navigateur aux tables.
5. L'API d'historique renvoie les 200 événements les plus récents, présentés dans l'ordre chronologique.
6. Tester les conflits de messages, l'idempotence, l'ordre temporel et le rafraîchissement entre deux clients simulés.
7. Effectuer ensuite une recette réelle sur iPhone SE et iPhone 13 ; aucun résultat de simulation ne vaut validation physique.

### D. Agents, MCP et A2A

1. Préparer un registre déclaratif : identifiant, capacités, propriétaire, scopes, état, version, endpoints autorisés et politique de timeout.
2. Chaque outil MCP/A2A doit être explicitement autorisé par le serveur et limité à un scope ; aucun outil arbitraire transmis par le navigateur.
3. Ajouter journalisation sans secrets, identifiant de corrélation, idempotence, quotas et arrêt d'urgence.
4. Les agents restent en mode `OBSERVE_ONLY` / inactif. La découverte d'un outil ne vaut jamais permission de l'exécuter.
5. Toute activation, action externe ou écriture requiert une autorisation OWNER distincte et vérifiable.


## Implémentations ajoutées dans cette branche

- `src/octopus/voice-capabilities.js` détecte les API vocales réellement présentes et résout le mode demandé vers voix navigateur ou texte. Le mode avancé reste indisponible tant qu'un vrai transport n'est pas configuré.
- `src/OctopusPanel.jsx` utilise ce résolveur et affiche le mode effectivement disponible au lieu de laisser croire qu'une conversation audio temps réel existe.
- `src/octopus/agent-registry.js` valide les manifests déclaratifs MCP/A2A, limite les capacités et scopes à une liste autorisée, rejette les champs inconnus et force l'état initial à INACTIVE. Ce registre ne lance aucun agent.
- `supabase/functions/_shared/storage-adapter.ts` distingue désormais S3, Swift, SFTP et FTPS dans le contrat de transport. Cette déclaration ne fournit pas un adaptateur réseau concret et n'active aucun protocole.
- Les suites `test:octopus-capabilities` sont ajoutées au script de contrôle complet et au workflow qualité GitHub.

Ces éléments sont du code préparatoire et des tests automatisables. Leur réussite doit être confirmée par un run CI terminé sur le dernier commit.

## Blocages externes qui ne peuvent pas être levés par du code seul

- Confirmation des paramètres FTP/SFTP réellement disponibles sur le compte Blomp.
- Saisie sécurisée des identifiants et autorisation d'un test aller-retour réel.
- Disponibilité d'un transport audio avancé gratuit compatible avec le runtime et les appareils.
- Tests physiques et autorisations micro sur les deux iPhone.

## Prochaines validations techniques sur la branche

- Tests unitaires simulés des contrats de mémoire et de voix.
- Contrôles de sécurité OWNER/AAL2, scopes et absence de fallback payant.
- Build et CI GitHub sur le commit de la branche.
- Contrôle final du diff pour garantir qu'aucune configuration de production, aucun secret et aucun agent n'ont été activés.

Ce document est un plan technique et un état de preuve. Il ne constitue ni une connexion Blomp, ni un déploiement, ni une activation de voix temps réel, ni une validation sur téléphone.
