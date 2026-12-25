# Arbre : défauts restants du graphe (todo.md, point 0) (feuilles validées 1/7)
Statuts : [ ] à faire, [~] en cours, [x] faite, [v] validée, [!] bloquée
Prochaine feuille prête : A1 à A4 (parallèles, fichiers disjoints)
Moniteur : sonnet/high

- A : corrections indépendantes
  - [~] A1 builder haiku/low : vulnérabilités npm (package.json, package-lock.json)
  - [~] A2 builder sonnet/low : mineurs du graphe (js/graph-*.js, css/, router-chapter-shortcuts.js)
  - [v] A3 : liens dans le code ignorés ; graph.json inchangé
  - [~] A4 fixer sonnet/low : accents graves des titres, « Acceuil » (structure/, rendu des titres)
- B : défauts à reproduire dans un navigateur
  - [ ] B1 builder sonnet/medium : messages d'erreur traduits, ouverture du bloc en 4G lente ; dépend de : A2
  - [ ] B2 fixer sonnet/medium : focus à 390 px, touche média « suivant », entrée d'historique ; dépend de : A4
- [ ] C checker sonnet/medium : suite complète et critères ; dépend de : A, B

Reste à Louis : essai sur un vrai téléphone (un doigt, deux doigts, balayage horizontal sur le cadre).

## Faits pour la suite
- A3 : les trois regex de code sont recopiées de `js/parser.js` ; après A4, les exporter depuis le parser et les importer (à joindre à B2).
- A3 : `validateInternalLinks` (`scripts/generate-struct.js:253`) vérifie encore les liens écrits dans du code.
