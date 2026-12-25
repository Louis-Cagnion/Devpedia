# Arbre : défauts restants du graphe (todo.md, point 0) (feuilles validées 4/7)
Statuts : [ ] à faire, [~] en cours, [x] faite, [v] validée, [!] bloquée
Prochaine feuille prête : B1
Moniteur : sonnet/high

- A : corrections indépendantes
  - [v] A1 : 4 à 3 vulnérabilités, le reste attend linkedom
  - [v] A2 : 6 défauts mineurs du graphe corrigés
  - [v] A3 : liens dans le code ignorés ; graph.json inchangé
  - [v] A4 : accents graves retirés des libellés, « Accueil »
- B : défauts à reproduire dans un navigateur
  - [ ] B1 builder sonnet/medium : messages d'erreur traduits, ouverture du bloc en 4G lente ; dépend de : A2
  - [ ] B2 fixer sonnet/medium : focus à 390 px, touche média « suivant », entrée d'historique ; dépend de : A4
- [ ] C checker sonnet/medium : suite complète et critères ; dépend de : A, B

Reste à Louis : essai sur un vrai téléphone (un doigt, deux doigts, balayage horizontal sur le cadre).

## Faits pour la suite
- A3 : les trois regex de code sont recopiées de `js/parser.js` ; après A4, les exporter depuis le parser et les importer (à joindre à B2).
- A3 : `validateInternalLinks` (`scripts/generate-struct.js:253`) vérifie encore les liens écrits dans du code.
- A2 : `descriptionKey` n'est plus qu'un ré-export de `chapterKey` ; B1 remplace ses usages et le retire.
- `css/responsive.css` et `js/nav.js` sont en CRLF : ne pas les réécrire en mode texte.
