---
name: etape
description: Réalise une seule étape d'un plan validé, puis s'arrête. À utiliser pour « étape N », « c'est commité, étape N » ou « passe à la suite » pendant un plan.
---
1. Retrouver le plan (conversation, sinon mémoire) et l'étape demandée, ou la suivante. Vérifier avec `git status` et `git log` que la précédente est commitée ; sinon, le signaler avant de coder.
2. Relire le code concerné : il a pu changer depuis le plan. Si l'étape ne tient plus, proposer la correction et attendre.
3. Coder cette étape seulement, avec ses tests. Noter le reste sans le faire.
4. Lancer les vérifications du CLAUDE.md.
5. Mettre à jour l'avancement du plan en mémoire.

Terminer par : ce qui a changé et pourquoi, ce qu'il faut tester à la main, un nom de commit au format `[type] Description`, l'étape suivante en une ligne. Puis s'arrêter.
