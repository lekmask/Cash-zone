# Politique permanente de coût nul — CASH ZONE

**Décision produit et technique : CASH ZONE ne doit engager aucune dépense supplémentaire.**

Cette règle s'applique à tous les chantiers, environnements, déploiements, outils, intégrations, agents IA, bases de données, stockage, domaines, monitoring et services tiers.

## Règles obligatoires

1. **Budget supplémentaire autorisé : 0 €** — aucun achat, abonnement, essai payant, crédit IA, option payante, dépassement facturé ou engagement récurrent.
2. Ne jamais créer un projet, une branche de base de données, une instance, un Worker payant ou une ressource susceptible de déclencher une facturation sans preuve qu'elle est gratuite et sans limite de facturation cachée.
3. Ne jamais accepter automatiquement une montée en gamme, un dépassement de quota, une consommation à l'usage ou une période d'essai qui devient payante.
4. Utiliser en priorité les services et ressources gratuits déjà disponibles, leurs quotas gratuits, les outils open source, les tests locaux et les environnements éphémères gratuits.
5. Pour chaque dépendance externe, vérifier le plan, les quotas, les restrictions, la durée de gratuité, le risque de pause/suppression et les conditions de facturation avant intégration.
6. Prévoir des limites strictes de consommation : quotas, plafonds de requêtes, taille de fichiers, durée d'exécution, nombre de tâches simultanées et arrêt automatique en cas de dépassement.
7. Si une fonction ne peut pas être livrée de manière fiable et sûre à coût nul, la garder désactivée/en attente ou proposer une alternative gratuite. Ne pas contourner les limites des fournisseurs.
8. Ne pas dégrader la sécurité, la confidentialité, l'intégrité des données, la conformité ou la fiabilité pour respecter le budget nul.
9. Toute dépense éventuelle nécessiterait une nouvelle décision explicite de l'OWNER ; aucune autorisation implicite ne peut être déduite d'une demande de développement ou de déploiement.

## Alternatives à privilégier

- **Tests et préproduction :** tests unitaires, pgTAP et migrations sur Supabase local avec CLI/Docker si l'environnement disponible le permet ; sinon tests statiques et CI GitHub gratuits. Pas de branche Supabase payante.
- **Base de données et API :** conserver le projet Supabase existant dans les limites de son plan gratuit ; optimiser les requêtes et le stockage. Ne pas créer un second projet pour contourner les quotas.
- **Hébergement :** conserver les déploiements gratuits déjà configurés (Cloudflare Workers/Pages et GitHub Pages selon leurs quotas et conditions). Aucun hébergement payant de secours.
- **IA :** architecture fournisseur-agnostique, modèles locaux/open source lorsque les ressources le permettent, règles déterministes et file d'attente. Aucun appel à une API facturée sans quota gratuit vérifié et plafond dur à 0 € de dépassement.
- **Observabilité :** journaux et métriques natifs des offres gratuites, échantillonnage et rétention minimale ; pas de nouvel outil payant.
- **Dépendances :** privilégier les bibliothèques open source maintenues, réduire le nombre de services externes et documenter les limites des offres gratuites.

## Déploiement et exploitation

- Les changements doivent d'abord passer par les tests gratuits disponibles et une revue de sécurité.
- Un déploiement automatique n'est autorisé que s'il reste dans les quotas gratuits existants et ne peut déclencher de facturation.
- Aucun déploiement de migration ou de fonction backend ne doit être fait sans vérifier la compatibilité avec la production et disposer d'une stratégie de retour arrière.
- En cas d'incertitude sur le coût, **STOP** : ne pas créer la ressource et demander une vérification avant toute action.

## Conséquence pour les fonctions CASH ZONE

Les fonctions de paiement, retraits, cadeaux, publicité partenaire, poker et autres intégrations nécessitant des frais de fournisseur ou des obligations réglementaires restent en mode non activé tant qu'une solution conforme et réellement gratuite n'est pas démontrée. Les quotas gratuits ne doivent jamais être présentés comme une garantie de disponibilité illimitée.

Cette politique prévaut sur toute demande antérieure d'accélération, d'autonomie, de déploiement ou d'augmentation de capacité qui pourrait entraîner des frais.
