# Complément — architecture inter-projets et synchronisation multi-appareils

Le projet comprend désormais deux backends Supabase distincts à documenter séparément :

- CASH ZONE : `gsybqmxspsuvtypmhtwr`, application utilisateur, profils, portefeuilles, missions, revenus, panel OWNER et agents CASH ZONE.
- CENTRAL BLUMP : `mudinaanjnmzsnqeqfvo`, système autonome de stockage/mémoire et agents Blump, avec schéma privé `blump_private`.

Les deux systèmes ne partagent ni base, ni identités privilégiées, ni secrets. Leur seule communication passe par une passerelle Supabase explicitement autorisée et journalisée. Une IA de liaison peut dialoguer avec le Contremaître CASH ZONE ; les agents CASH ZONE ne résident pas dans CENTRAL BLUMP.

Les deux téléphones doivent se connecter au même compte CASH ZONE, avec une session propre à chaque appareil. Les données métier résident sur le serveur. La synchronisation instantanée de chaque écran n'est pas déclarée opérationnelle avant une recette réelle A→B et B→A.

Le détail de l'architecture, des frontières de sécurité, des surfaces publiées et de la recette des deux appareils est maintenu dans [ARCHITECTURE-CASH-ZONE-CENTRAL-BLUMP.md](./ARCHITECTURE-CASH-ZONE-CENTRAL-BLUMP.md).

État relevé le 5 décembre 2026 : le projet Supabase CASH ZONE et le projet Supabase CENTRAL BLUMP sont tous deux `ACTIVE_HEALTHY`. La publication GitHub Pages de CASH ZONE est réussie. La configuration BotFather, la recette Telegram sur téléphone et la synchronisation réelle des deux appareils restent à confirmer. Le Worker Cloudflare existant demeure préservé.