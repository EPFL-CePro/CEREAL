---
name: sync-main
description: Met la branche courante à jour avec origin/main par rebase, sans commit de merge. À utiliser pour « git pull origin main proprement » ou quand main a avancé.
---
1. `git fetch origin`, puis lire les commits entrants et repérer les fichiers modifiés des deux côtés. Si main n'a pas avancé, le dire et s'arrêter.
2. Créer `backup/<branche>-<date-heure>` sur HEAD. Elle ne contient pas les changements non commités : les signaler.
3. `git pull --rebase --autostash origin main`.
4. Conflit : lire le commit de main et celui de la branche, garder l'intention des deux. Si elles se contredisent sur une règle métier, demander.
5. Adapter la branche à ce qui a changé sur main (fichiers déplacés, fonctions renommées), même sans conflit Git. Laisser ces adaptations non commitées.
6. Si le lockfile a changé : `pnpm install --frozen-lockfile` dans le conteneur. Si `schema.prisma` a changé : `make db-sync`.
7. Lancer les vérifications du CLAUDE.md et contrôler que les changements non commités sont revenus.

Terminé quand `origin/main` est inclus, sans commit de merge ajouté, et que les vérifications passent.
Résumer : ce qui arrive de main, les conflits et leur résolution, les adaptations à commiter, le nom du backup. Si la branche était déjà poussée, donner la commande `git push --force-with-lease` sans la lancer.
