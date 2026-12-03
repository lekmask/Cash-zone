# CASH ZONE — Release gates Memory Cloud

Date: 3 décembre 2026  
Référence initiale : `main` au commit `15db550de98f9bbcc9aaa3cdc0f212cf0ad960c8`

## État vérifié

- L'interface Memory Cloud et la source de l'Edge Function ont été ajoutées à `main`.
- Le projet Supabase de production est actif, mais son inventaire connecté contient **26 migrations** et **6 Edge Functions**.
- Au contrôle du 3 décembre 2026, `memory-cloud` n'était pas présente dans l'inventaire des fonctions actives et la migration `20261203030000_memory_cloud_storage.sql` n'était pas présente dans l'historique distant.
- Aucun secret Blomp n'a été configuré ou lu par cette revue.
- Aucun fichier utilisateur n'a été transféré et aucun stockage existant n'a été migré.
- L'offre gratuite, ses quotas, les limites de transfert, la conservation, la suspension et les éventuels dépassements Blomp ne sont pas établis. La politique permanente de coût nul s'applique.

## Mesures de protection dans cette PR

- `VITE_MEMORY_CLOUD_ENABLED` vaut `false` par défaut. L'entrée OWNER et la route restent masquées tant que la validation n'est pas terminée.
- Le module Memory Cloud est chargé à la demande ; il ne fait pas partie du chargement initial standard.
- L'Edge Function exige un JWT validé, le rôle OWNER et le niveau MFA AAL2.
- CORS n'autorise que les origines CASH ZONE connues ou une liste additionnelle explicitement configurée côté serveur.
- Les clés d'objet sont limitées à un espace autorisé et contrôlées contre les chemins invalides.
- Les transferts sont désactivés côté serveur par défaut (`MEMORY_CLOUD_UPLOADS_ENABLED` absent ou `false`). La limite de 4 Mio dans l’interface et la validation après transfert ne constituent pas une garantie de taille maximale imposée par l’URL S3 présignée ; aucun upload ne doit être activé avant test d’une politique de taille réellement appliquée par le fournisseur.
- La confirmation d'upload vérifie l'objet réel via `HeadObject` et compare la taille avant d'écrire les métadonnées.
- Les écritures d'audit ne sont plus ignorées silencieusement.
- Le workflow qualité type-check et teste désormais le code de sécurité Memory Cloud.

## Conditions obligatoires avant activation

1. Vérifier par écrit que le compte et l'usage Blomp sont durablement à 0 €, sans essai converti en offre payante ni dépassement facturable. Si ce point n'est pas démontré, ne pas utiliser Blomp.
2. Confirmer le contrat S3 exact, la configuration CORS du bucket, les permissions minimales et la prise en charge de `HeadObject`.
3. Obtenir une stratégie testée de sauvegarde, restauration, versionnement et suppression récupérable. Une suppression définitive doit être explicitement confirmée et auditée.
4. Définir les quotas globaux et par OWNER, la rétention, les limites de fichiers et les alertes d'arrêt. Le plafond de 4 Mio est une protection provisoire, pas une preuve de gratuité.
5. Activer MFA AAL2 sur le compte OWNER et vérifier les refus AAL1, USER et non authentifié.
6. Rejouer la migration sur Supabase local jetable, vérifier RLS, privilèges, index, contraintes et tests multi-utilisateurs.
7. Vérifier les origines autorisées depuis chaque hébergement réellement retenu.
8. Comparer les sources locales à la fonction déployée, déployer en fenêtre contrôlée puis effectuer les tests de bout en bout avec fichiers synthétiques non sensibles.
9. Vérifier la restauration d'un objet et la cohérence entre objet S3, métadonnées et journal d'audit.
10. Ne définir `MEMORY_CLOUD_UPLOADS_ENABLED=true` qu'après test d'une limite de taille imposée par le fournisseur et réussite de toutes les étapes. N'activer `VITE_MEMORY_CLOUD_ENABLED=true` qu'après confirmation du coût nul et validation du parcours complet.

## Interdictions pendant la phase actuelle

- Ne pas appliquer la migration à Supabase production.
- Ne pas déployer l'Edge Function ni configurer des clés Blomp.
- Ne pas transférer des archives, conversations, données personnelles ou secrets.
- Ne pas présenter Memory Cloud comme le stockage déjà utilisé par toutes les IA : les autres flux ne sont pas encore raccordés.
- Ne pas fusionner un connecteur Blomp Swift concurrent avec l'architecture S3 sans décision et tests de compatibilité.
- Ne pas augmenter la limite d'upload sans nouvelle revue coût/sécurité.

## Chargement différé du manager OWNER

Le manager OWNER est également chargé dynamiquement uniquement sur sa route. Le parcours utilisateur principal ne télécharge donc pas ce module au démarrage.
