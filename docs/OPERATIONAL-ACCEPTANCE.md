# CASH ZONE — Contrat de recette opérationnelle

Version: 1.0  
Dépôt: `lekmask/Cash-zone`  
Objectif: ne déclarer une fonctionnalité « opérationnelle » qu'après validation de son parcours complet, pas seulement après compilation ou affichage.

## Règles de vérité produit

- Une action affichée comme disponible doit aboutir à un résultat serveur vérifiable.
- Une action non configurée doit être masquée ou clairement marquée « en préparation », avec sa dépendance et sans bouton trompeur.
- Les points FREE, jetons POKER de démonstration et points REWARD restent séparés. Aucune simulation n'est présentée comme de l'argent.
- Une demande de retrait ou l'approbation OWNER n'est jamais présentée comme un paiement effectué.
- Aucun prestataire OAuth, publicitaire, paiement, cadeau ou poker n'est affiché comme actif avant vérification de sa configuration et un test réel contrôlé.
- Les opérations financières et les autorisations sont exécutées côté serveur, protégées par RLS, idempotence et journal d'audit.
- Aucune migration de production n'est appliquée avant comparaison avec l'historique distant, test sur une base jetable, sauvegarde vérifiable et validation.

## Parcours à tester avant ouverture publique

| Domaine | Parcours complet exigé | Preuve de réussite |
|---|---|---|
| Application / responsive | chargement direct, rechargement, navigation, retour, clavier, tactile, iPhone, Android, desktop | smoke tests + recette visuelle sur appareils |
| Auth e-mail | inscription, confirmation, connexion, session persistante, déconnexion, mot de passe oublié | session Supabase et e-mails vérifiés |
| OAuth Google / Apple | affichage uniquement si configuré, redirection et retour | connexion réelle de chaque fournisseur |
| Telegram | Mini App, validation initData, liaison compte, referral, expiration et rejeu | tests HMAC + test Telegram réel |
| Profil | lecture, modification, avatar si activé, sécurité | persistance après reconnexion |
| Missions | liste, conditions, soumission, anti-doublon, validation/refus, crédit | transactions et audit serveur |
| Vidéos | contenu éditorial gratuit distinct des publicités rémunérées | liens fonctionnels; aucune récompense fictive |
| Portefeuilles | lecture, historique, conversion 2:1, concurrence, erreurs, idempotence | soldes et grand livre cohérents |
| Roue | configuration 100%, fenêtre quotidienne, tirage serveur, anti-rejeu | résultat et crédit atomiques |
| Parrainage | code, inscription attribuée, anti-auto-parrainage, calcul après revenu encaissé | rapport d'attribution rapproché |
| Publicités / offerwall | consentement, postback signé, unicité, plafonds, annulation fraude | compte partenaire approuvé + postbacks de test |
| Cartes cadeaux | deux catalogues distincts, stock, commande, déduction, fulfillment, annulation | fournisseur et commandes de test |
| Retraits | éligibilité, minimums, destination, KYC, décision, paiement, rapprochement, litige | prestataire autorisé et preuve de règlement |
| Jeux / poker | jeu gratuit réel fourni par prestataire ou explicitement démo; restrictions géographiques | contrat, test sandbox, conformité |
| OWNER | rôle serveur, MFA, journaux, membres, missions, commandes, retraits, paramètres | test avec compte OWNER réel et compte USER |
| Agents IA | permissions, file persistante, bail de tâche, reprise, limites coût/concurrence, approbation | exécution de tâches de bout en bout avec audit |
| Pronostics | sources, date, facteurs, probabilités, résultat réel et mesure de précision | API autorisée, historique et calcul qualité |
| Mail / support | envoi, réception, statut, anti-spam, confidentialité | fournisseur mail configuré + test aller-retour |
| Publication | build reproductible, secrets présents côté serveur, routage SPA, HTTPS, rollback | déploiement vérifié + smoke tests production |
| Applications natives | Capacitor, identifiants, permissions, liens profonds, politique store | builds signés et validation App Store / Play |

## État connu au 3 décembre 2026

### Déjà présent dans le dépôt
- Application React/Vite, navigation principale en cinq destinations et menu Plus.
- Sessions Supabase, profils, portefeuilles et historique.
- Missions, roue, parrainage, catalogues cadeaux et espace OWNER.
- Modules IA OWNER, mail, offerwall et pronostics avec dépendances externes.
- Garde-fous de conformité pour poker réel et paiements.
- Error boundary, états de chargement, styles responsive, focus clavier et réduction des animations.

### Confirmé incomplet ou dépendant d'un tiers
- Publicités rémunérées / paiement au clic: aucun partenaire approuvé et testé.
- Paiements et retraits réels: aucun prestataire de règlement confirmé.
- Cartes cadeaux: fulfillment fournisseur à connecter.
- Poker: fournisseur non sélectionné/configuré; argent réel désactivé.
- Google / Apple: OAuth ne doit être visible que lorsque les fournisseurs sont activés dans le déploiement.
- Agent OWNER autonome: l'assistant actuel est en lecture seule; la file persistante doit être reliée à un runner sécurisé.
- Applications natives: non publiées.
- Synchronisation complète des migrations et versions de toutes les fonctions Supabase: revue nécessaire avant activation des modules dépendants.

## Conditions de clôture

Une fonction n'est « terminée » que si :
1. son interface est compréhensible et accessible ;
2. chaque bouton/formulaire a un effet défini, un état occupé et un retour succès/erreur ;
3. les permissions sont contrôlées côté serveur ;
4. les données persistent et restent cohérentes après reconnexion ;
5. les erreurs réseau, doubles clics, rejeux et concurrence sont testés ;
6. les tests automatisés passent ;
7. le parcours est vérifié sur l'environnement cible ;
8. la documentation indique les limites et dépendances réelles.

Le projet global n'est prêt que lorsque toutes les fonctions requises sont soit opérationnelles et testées, soit explicitement exclues du lancement avec un statut clair. Une interface affichée ou un build réussi ne constituent pas une recette.
