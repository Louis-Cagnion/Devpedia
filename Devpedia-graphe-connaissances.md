# DFPédia — Graphe interactif des connaissances

## Objectif

Proposer une carte interactive inspirée du graphe d’Obsidian, pour rendre l’exploration des connaissances intuitive et ludique sans remplacer la navigation classique.

## 1. Structure du graphe

- [ ] Représenter chaque chapitre par un nœud.
- [ ] Distinguer les 13 catégories principales par des couleurs et des libellés.
- [ ] Relier les notions ayant un rapport pédagogique ou technique.
- [ ] Définir un format de relations entre chapitres et générer le graphe automatiquement à partir du contenu lorsque possible.

## 2. Interactions

- [ ] Permettre le zoom et le déplacement.
- [ ] Afficher le nom et une courte description au survol ou à la sélection.
- [ ] Permettre d’ouvrir le chapitre depuis son nœud.
- [ ] Mettre en évidence les connexions du nœud sélectionné.
- [ ] Ajouter une recherche et des filtres par catégorie.

## 3. Modes de visualisation

- [ ] **Graphe local** : afficher les notions liées au chapitre consulté (exemple : threads, mutex, processus, sémaphores, mémoire).
- [ ] **Graphe global** : explorer l’ensemble des chapitres et leurs connexions.
- [ ] Permettre de limiter la profondeur des relations pour éviter la surcharge visuelle.

## 4. Expérience utilisateur

- [ ] Conserver la sidebar et l’arborescence existantes.
- [ ] Rendre le graphe accessible depuis la navigation principale.
- [ ] Prévoir une navigation au clavier et une alternative textuelle.
- [ ] Adapter l’interface aux ordinateurs et mobiles.
- [ ] Respecter les thèmes existants.
- [ ] Vérifier les performances lorsque le nombre de chapitres augmente.

## 5. Étude technique

- [ ] Examiner l’architecture et le format de contenu actuels.
- [ ] Comparer D3.js, Cytoscape.js et Sigma.js selon leur compatibilité avec la stack, leurs performances et leur ergonomie.
- [ ] Choisir une solution après un prototype, sans imposer de bibliothèque à l’avance.

## 6. Ordre de réalisation

- [ ] Définir le modèle de relations et vérifier les liens invalides.
- [ ] Créer un prototype de graphe local.
- [ ] Intégrer le graphe global.
- [ ] Ajouter les interactions, la recherche et les filtres.
- [ ] Tester l’ergonomie, l’accessibilité et les performances.

## Critères de réussite

Le graphe doit faciliter la découverte de notions connexes sans rendre la recherche d’un chapitre plus difficile. Il reste facultatif, complémentaire à la sidebar et utilisable sans dépendre uniquement des couleurs.

Les choix techniques restent à valider après inspection du projet existant.
