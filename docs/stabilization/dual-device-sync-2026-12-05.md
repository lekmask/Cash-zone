# CASH ZONE — protocole de synchronisation iPhone SE / iPhone 13

Date de préparation : 2026-12-05  
Statut : protocole préparé dans une branche isolée; application physique et validation des appareils en attente.  
Issue de suivi : https://github.com/lekmask/Cash-zone/issues/268

## Objectif et règles de sécurité

Les deux téléphones doivent contrôler la même version publiée de CASH ZONE et le même compte de test autorisé, sans effacer de données locales ni modifier les données de production.

- Geler les nouvelles fonctionnalités pendant la stabilisation.
- Ne pas supprimer l'application, les données Safari, les cookies, le stockage local, les sessions ou les clés.
- Ne pas se déconnecter tant que les identifiants et le moyen de récupération ne sont pas confirmés.
- Ne pas lancer de retrait, crédit, débit, achat, mission rémunérée ou action OWNER modifiant les soldes en production.
- Ne pas appliquer de migration Supabase ni redéployer de fonction Edge dans cette phase.
- Utiliser des comptes de test et des parcours en lecture seule pour les vérifications sensibles.
- Si une étape diffère entre les deux appareils, arrêter le test concerné et consigner le résultat; ne pas tenter une réparation destructive.

## Référence commune

- Dépôt : https://github.com/lekmask/Cash-zone
- Branche de préparation : `stabilization/dual-device-sync-2026-12-05`
- Issue : #268
- Projet Supabase : `cash-zone` / `gsybqmxspsuvtypmhtwr`
- Environnement : production existante; aucun changement de données autorisé par ce protocole.

Le commit exact de l'application affichée sur chaque appareil doit être relevé depuis le site ou les informations de build si elles sont exposées. Ne pas supposer que le simple fait d'ouvrir la même URL prouve que les deux appareils utilisent les mêmes assets en cache.

## Procédure identique sur chaque téléphone

À effectuer séparément sur iPhone SE puis iPhone 13 :

1. Noter le modèle, la version iOS, le navigateur et l'heure locale du test.
2. Ouvrir l'URL CASH ZONE déjà utilisée; ne pas installer une version non publiée.
3. Vérifier le chargement, l'écran de connexion et la navigation générale.
4. Si une session existe déjà, vérifier qu'elle reste valide. Ne pas effacer les données du navigateur pour forcer un test.
5. Vérifier les éléments cliquables sans exécuter d'action qui écrit en production : ouverture/fermeture de panneaux, navigation, liens, affichage des pages.
6. Vérifier les informations de profil et de portefeuille en lecture seule; ne pas créer de transaction.
7. Vérifier que les vues de synchronisation/realtime se mettent à jour après un changement non financier autorisé. Si aucun changement de test non destructif n'est disponible, marquer ce test « non exécuté ».
8. Vérifier l'ouverture dans le contexte Telegram Mini App seulement si Telegram est déjà configuré; ne pas relier/délier de compte réel pendant ce contrôle.
9. Pour OWNER/AAL2, vérifier uniquement l'accès autorisé du compte OWNER prévu; ne pas modifier la configuration, les rôles ou les soldes.
10. Capturer les erreurs visibles et relever le résultat de chaque test.

## Matrice de résultats

| Contrôle | iPhone SE | iPhone 13 |
|---|---|---|
| URL / version ou commit affiché | En attente | En attente |
| Connexion et session | En attente | En attente |
| Navigation et affichage | En attente | En attente |
| Boutons et actions sans écriture | En attente | En attente |
| Profil / portefeuille en lecture seule | En attente | En attente |
| Synchronisation / realtime | En attente | En attente |
| Telegram Mini App | En attente | En attente |
| OWNER / AAL2 (si autorisé) | En attente | En attente |
| Erreurs console / interface | En attente | En attente |

## Règles de comparaison entre appareils

- Les deux appareils doivent ouvrir la même URL et afficher la même version/identifiant de build, si disponible.
- Les deux appareils doivent être testés sur le même compte de test lorsque le parcours le permet.
- Ne pas partager les codes MFA, mots de passe, cookies, tokens ou captures contenant des secrets.
- Un résultat « fonctionne sur SE » ne valide pas le 13, et inversement.
- Une synchronisation n'est validée que si un changement de test autorisé est observé sur l'autre appareil, sans écriture financière ni perte de session.

## Critères de sortie

- Les lignes de la matrice sont renseignées séparément pour les deux téléphones.
- Toute anomalie est reliée à une reproduction claire et à une capture expurgée de secrets.
- Les tests non réalisables sont explicitement marqués « bloqués » ou « non exécutés », jamais « réussis ».
- La validation des appareils ne vaut pas validation globale de sécurité, des migrations ou des fonctions Edge.
- Aucun déploiement n'est autorisé par ce document. La publication reste soumise aux critères de l'issue #268 et à l'accord global explicite.

## Rapport à transmettre

Pour chaque appareil, transmettre : modèle, version iOS, navigateur, URL utilisée (sans paramètres privés), identifiant de build visible, heure du test, statut de chaque ligne et description des erreurs. Ne jamais transmettre de mot de passe, jeton, cookie, clé API ou code MFA.
