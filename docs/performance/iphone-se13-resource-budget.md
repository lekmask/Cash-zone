# CASH ZONE — Profil de performance iPhone SE / iPhone 13

## Objectif
Réduire le travail JavaScript initial, les téléchargements inutiles et les mises à jour d'état lorsque l'onglet n'est pas visible. Les deux téléphones utilisent le même profil applicatif, mais les mesures et validations restent séparées.

## Modifications de ce lot
- Chargement différé de AI Command Center, Cash Zone Mail et OfferwallGG. Le code de ces écrans n'est téléchargé qu'à l'ouverture du module.
- Les mises à jour du compteur de démonstration Crypto sont suspendues lorsque la page passe en arrière-plan, puis reprises au retour au premier plan.
- Aucun changement des règles métier, des tables Supabase, des paiements, des retraits, des clés ou des permissions.
- Aucun accès direct aux réglages iOS, aucune fermeture forcée d'applications, aucun nettoyage de données locales.

## Mesures à effectuer séparément sur chaque téléphone
Noter pour chaque appareil : modèle exact affiché dans Réglages > Général > Informations, version iOS, version du navigateur, réseau, niveau de batterie et mode économie d'énergie.
1. Ouvrir l'URL de prévisualisation de la PR et effectuer un chargement à froid.
2. Relever le temps jusqu'à l'affichage interactif et les erreurs console/réseau.
3. Naviguer Accueil → Missions → Profil → Centre IA → retour Accueil ; vérifier que les modules différés se chargent uniquement à leur première ouverture.
4. Laisser CASH ZONE en arrière-plan 60 secondes ; vérifier qu'aucune boucle d'interface de démonstration ne continue à rafraîchir l'écran, puis revenir.
5. Répéter trois fois et noter les résultats individuellement pour SE et 13.

## Critères d'acceptation
- Build et tests automatisés verts.
- Aucun écran vide ou erreur lors de l'ouverture des trois modules différés.
- Aucune régression d'authentification, de navigation, de mission ou de sécurité OWNER.
- Mesures réelles distinctes pour iPhone SE et iPhone 13. Sans profilage sur appareils physiques, aucun gain de RAM, de CPU ou d'autonomie ne doit être annoncé.

## Hors périmètre
Une page web ne peut pas libérer la RAM système, modifier le gouverneur CPU, fermer d'autres applications ou changer les réglages iOS. Pour la mémoire système, iOS gère automatiquement la pression mémoire ; l'utilisateur peut fermer une application bloquée et redémarrer l'appareil si nécessaire, mais ce n'est pas un réglage d'optimisation automatisable par CASH ZONE.

## Déploiement
Branche de travail et prévisualisation uniquement. Pas de fusion ni publication en production sans revue OWNER et validation physique indépendante des deux appareils.
