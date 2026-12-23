---
name: reformule
description: Réécrit un brouillon de demande en prompt précis et vérifiable, ancré dans le code de CEREAL, puis attend la validation avant d'agir.
argument-hint: "[brouillon de la demande]"
disable-model-invocation: true
---

# Reformuler une demande

Brouillon de l'utilisateur :

$ARGUMENTS

Transforme ce brouillon en un prompt qu'une session neuve, sans cette conversation, pourrait exécuter sans deviner. Pendant cette étape, lis le code mais ne modifie rien.

## 1. Chercher les faits soi-même

Tout ce qui se lit dans le repo ne doit pas devenir une question :

- la route citée (`/deferred-session`) → sa page dans `cereal-app/src/app`, puis sa feature dans `cereal-app/src/areas` ;
- ce qui existe déjà et ressemble à la demande (composant, action, export, mail) et qu'il faut réutiliser ;
- les rôles concernés, les tables Prisma touchées, les tests existants ;
- pour un bug : le chemin de code qui produit le symptôme. S'arrêter au repérage, ne pas corriger.

Garde la recherche proportionnée : quelques fichiers pour une petite demande.

## 2. Écrire le prompt

N'utilise que les rubriques utiles ; une petite demande tient en cinq lignes.

- **Objectif** : le résultat voulu et pour qui, en une ou deux phrases. Le pourquoi s'il est connu.
- **Contexte** : fichiers et comportements actuels, avec leurs chemins.
- **Comportement attendu** : règles concrètes, y compris cas vide, erreur et droits d'accès. Pour un bug : observé, attendu, comment le reproduire.
- **Hors périmètre** : ce qui ne doit pas changer.
- **Terminé quand** : critères observables. Sépare ce que Claude vérifie (tests, types, lint) de ce que l'utilisateur teste à la main dans l'application.
- **Livrable** : réponse, propositions, plan ou implémentation, selon ce que dit le brouillon. S'il ne le dit pas : plan par étapes commitables pour une feature, implémentation directe pour un petit changement.

Règles :

- Garde toutes les décisions du brouillon, avec leurs valeurs exactes (colonnes, libellés, formats, dates).
- N'invente aucune exigence. Une hypothèse raisonnable est marquée `(hypothèse)`.
- Remplace les formules vagues par un critère : « proprement », « pas d'overkill », « responsive », « sans conclusion hâtive » deviennent ce qu'elles signifient ici (réutiliser tel composant, aucune nouvelle dépendance, utilisable à 375 px, cause prouvée avant la correction).
- Si le brouillon contient plusieurs demandes indépendantes, propose un prompt par demande.
- Si le brouillon est déjà clair, dis-le et ne le rallonge pas.

## 3. Répondre

Dans cet ordre :

1. Le prompt réécrit, dans un bloc de code Markdown, en français.
2. **Ce que j'ai précisé** : trois points au maximum, seulement ce qui change le résultat.
3. **À trancher** : uniquement les décisions métier que le code ne donne pas, numérotées, chacune avec une recommandation, pour que « ok » suffise à tout accepter. Omets la rubrique s'il n'y en a pas.

Puis arrête-toi. À « ok », exécute le prompt réécrit avec tes recommandations. Si l'utilisateur corrige un point, applique la correction et exécute sans repasser par une reformulation complète.
