# CEREAL
Gestion des examens de l'EPFL. L'app est dans `cereal-app/`, montée sur `/app` dans le conteneur `cereal-app`.
 
## Vérifier
`node_modules` et `.next` n'existent que dans le conteneur. Avec `docker exec`, les chemins partent de `cereal-app/` (`src/...`).
 
```bash
# Pendant le travail (conteneur démarré) : un fichier ou un dossier de tests
docker exec cereal-app node_modules/.bin/vitest run src/areas/deferred-exams
 
# Avant de rendre un travail : typecheck, lint et tous les tests, comme la CI
make test
 
# Formater, uniquement les fichiers modifiés
docker exec cereal-app node_modules/.bin/prettier --write src/chemin/fichier.ts
```
 
- Erreurs `tsc` seulement dans `.next/` : lancer `docker exec cereal-app node_modules/.bin/next typegen`, puis relancer. Si elles persistent, ce sont des types périmés seulement si la route a été supprimée ou déplacée (`docker restart cereal-app`) ; sinon, corriger le code.
 
## Conventions
- Avant de créer ou déplacer un fichier, lire « Project structure » dans `README.md`. ESLint vérifie `app → areas → lib`, mais pas encore les règles entre areas et entre features. Les imports de `AdminSettings.tsx` et `deferred-exams/shared/database.ts` qui les enfreignent sont temporaires : ne pas les imiter.
- Chaque fonction exportée d'un fichier `"use server"` commence par `await requirePermission(Permission.X)`. `await requireUser()` seulement si tout utilisateur connecté peut accéder à ces données ; si elles appartiennent à quelqu'un, vérifier aussi que c'est lui.
- Une lecture utilisée seulement par des pages ou des routes API va dans `server/queries.ts` (`import "server-only"`), pas dans un fichier `"use server"`. Les fichiers existants ne sont pas tous migrés.
- `sent_email` est un journal : ne jamais supprimer ses lignes, même lors d'un « Clear data ».
 
## Base de données
- Après avoir modifié `schema.prisma`, demander à l'utilisateur de lancer `make migration name=...` dans son terminal : `prisma migrate dev` refuse les shells non interactifs. Pour du SQL écrit à la main : `make migration-draft name=...` d'abord.
- Après un pull qui modifie `schema.prisma` : `make db-sync`, sinon le client Prisma est périmé.
- `make db-reset` efface la base de dev : jamais sans demande explicite.
- Les triggers de `crep` et `crep_file` listent les colonnes à journaliser dans `crep_log`. Ajouter, renommer ou supprimer une colonne de ces tables demande de mettre à jour les triggers dans la migration.
 
## Pièges
- Convertir les `Decimal` de Prisma avant de les passer à un Client Component (exemple : `toSaeDecision`).
- Avant d'utiliser une API Next.js, chercher le sujet dans la doc de la version installée : `docker exec cereal-app grep -i "<sujet>" node_modules/next/dist/docs/llms.txt`, puis lire la page avec `docker exec cereal-app cat node_modules/next/dist/docs/<page>`.
- Nouvelle variable d'environnement : l'ajouter à `.env.example`.
- Un push sur `main` ne publie une image Docker que si `version` a changé dans `cereal-app/package.json`.
- Les skills Prisma donnent des exemples PostgreSQL : ici c'est MySQL. Pour les migrations, suivre « Base de données » plutôt que leurs commandes.
