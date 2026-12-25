# Arbre : défauts restants du graphe (todo.md, point 0) (feuilles validées 0/7)
Statuts : [ ] à faire, [~] en cours, [x] faite, [v] validée, [!] bloquée
Prochaine feuille prête : A1 à A4 (parallèles, fichiers disjoints)
Moniteur : sonnet/high

- A : corrections indépendantes
  - [~] A1 builder haiku/low : vulnérabilités npm (package.json, package-lock.json)
  - [~] A2 builder sonnet/low : mineurs du graphe (js/graph-*.js, css/, router-chapter-shortcuts.js)
  - [~] A3 builder sonnet/low : lien dans un bloc de code ignoré (scripts/generate-graph.js)
  - [~] A4 fixer sonnet/low : accents graves des titres, « Acceuil » (structure/, rendu des titres)
- B : défauts à reproduire dans un navigateur
  - [ ] B1 builder sonnet/medium : messages d'erreur traduits, ouverture du bloc en 4G lente ; dépend de : A2
  - [ ] B2 fixer sonnet/medium : focus à 390 px, touche média « suivant », entrée d'historique ; dépend de : A4
- [ ] C checker sonnet/medium : suite complète et critères ; dépend de : A, B

Reste à Louis : essai sur un vrai téléphone (un doigt, deux doigts, balayage horizontal sur le cadre).
