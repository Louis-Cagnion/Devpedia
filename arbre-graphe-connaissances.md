# Arbre : graphe interactif des connaissances (tâches validées 20/21)

Statuts : [ ] à faire, [~] en cours, [x] faite, [v] validée, [!] bloquée
Prochaine tâche prête : E4, après la validation du rendu final par Louis
Moniteur : Sonnet 5.6, effort high (choix de Louis), réévalué à A3 : convient
Plan validé par Louis le 25/12/2026.

**But** : découvrir les notions voisines d'un chapitre, sans toucher à la sidebar ni à la recherche. Le graphe reste facultatif.

**Exécution** : une session Sonnet 5.6, effort high, tient le rôle de moniteur. Elle confie chaque tâche à un agent, vérifie, commite. Elle ne code pas elle-même.

**Lancement** : `/model sonnet`, effort high, puis `/best-practice exécute arbre-graphe-connaissances.md à la prochaine tâche prête`.

**Louis intervient deux fois** : choix de la bibliothèque et de l'apparence (après B3), rendu final avant publication (après E3).

## Décisions prises (ne pas les rouvrir)

- Relations tirées des liens des chapitres français, sans saisie manuelle.
- Graphe local en bas du chapitre, replié par défaut, voisins directs, deuxième niveau sur demande.
- Graphe global sur une page dédiée `?view=graph`, positions calculées d'avance.
- Bibliothèque choisie sur les mesures du prototype ; D3 n'est qu'une hypothèse.
- Tests versionnés dans `tests/` : exception de Devpedia à la règle générale « Livrable propre », qui les ignore. Ils ne sont pas publiés, le déploiement ne copiant que les dossiers du site.
- Les 490 titres ne s'affichent jamais ensemble : noms des 12 catégories en vue d'ensemble ; titres des chapitres les plus reliés d'abord en zoomant ; à la sélection, le chapitre et ses voisins ressortent, le reste s'efface.

- Pause après B3, choix de Louis (25/12/2026) : bibliothèque D3 (canvas) ; vue locale en étoile ; apparence des prototypes validée.
- Louis a validé la vue en nuages le 25/12/2026, après l'avoir vue dans Chrome ; la publication reste à valider après E3.

## Contexte commun (à nommer dans chaque brief)

- Dépôt : `/home/sung-jinwoo/Bureau/code/Web/Devpedia`. Site statique, modules ES, aucune dépendance côté navigateur, aucun build. Dépôt public.
- Branche `graphe-connaissances`, créée depuis `main` à jour. Chaque push sur `main` publie le site : aucune fusion avant l'accord final de Louis.
- Valeurs de référence mesurées sur `9fb4d52d` : 12 catégories hors accueil, 50 sujets, 490 chapitres, 1 910 paires reliées dont 166 dans les deux sens et 802 entre catégories, 8 chapitres isolés, 41 voisins au plus (`infrastructure-devops/infrastructure/api-et-http`). Si `content/` a changé depuis, les mesurer de nouveau avant A1.
- 20 noms de page existent dans plusieurs sujets : un chapitre s'identifie toujours par `catégorie/sujet/page`, jamais par `page` seul. Sans sujet : `catégorie//page`.
- Liens : motif `INTERNAL_LINK_PATTERN` de `scripts/generate-struct.js`, anciennes adresses résolues par `resolveLegacyCategory`. Les liens vers une page de catégorie ou de sujet (536) sont ignorés.
- Pièges de `js/router.js` :
  - les flèches gauche/droite et le balayage changent de chapitre partout, sauf dans `SWIPE_IGNORED_SELECTOR` ;
  - `parseNavParams` renvoie `null` sans `c`, donc `?view=graph` ouvrirait l'accueil au chargement et au retour arrière (`resumePendingNavigation`, `popstate`) ;
  - `clearCurrentPage` retrouve la page par la classe `<pageId>Div`.
- `buildReadingPlan(pageDiv)` lit tout le contenu de la page : le graphe local s'ajoute après cet appel, hors de `.pageBody`.
- `fetchFileToTextOrJson` ne vérifie pas le statut HTTP : le chargement du graphe doit le faire.
- Textes de l'interface : `structure/ui-strings.json`, tables `fr`, `en`, `es`, `br`, lus par `t(clé)`. Noms des catégories : `tEntityLabel`.
- Couleurs et polices : variables de `css/base.css`. Limite mobile : 1 099 px.
- Conventions : docstrings en anglais comme le code voisin, 95 caractères par ligne au plus, aucun tiret cadratin.
- Tests : `node --test tests/*.test.js` (Node 22 n'accepte pas le dossier seul). Serveur : `timeout 900 python3 -m http.server <port>`. Ports : 8100 pour l'agent, 8200 pour le moniteur.
- Chrome d'un agent : `google-chrome --headless=new --mute-audio`, profil dans le scratchpad, piloté par le WebSocket natif de Node 22.

## Contrat des données (A1 et A2)

- `structure/graph.json` : `{ "nodes": [...], "edges": [...] }`.
  - Nœud : `{ "c", "s", "p", "x", "y" }`, `s` à `null` sans sujet, dans l'ordre de `struct.json`.
  - Relation : `[i, j, sens]`, indices dans `nodes`, `i < j`, triées ; `sens` vaut 2 si les deux chapitres se citent, sinon 1.
- `structure/graph-desc-<fr|en|es|br>.json` : `{ "c/s/p": "texte" }`, premier paragraphe du chapitre sans balisage Markdown, coupé à un mot entier, 160 caractères au plus, « … » compris.
- Aucun titre dans ces fichiers : ils viennent de `struct*.json`.
- Deux générations successives donnent des fichiers identiques octet pour octet.

## Tâches

Une à la fois, dans l'ordre. Le niveau indiqué est un pressenti, à réévaluer au lancement. Chaque agent ne modifie que les fichiers nommés.

### 0. Préparation (moniteur)

- [v] **P0** : créer la branche ; copier ce plan dans `arbre-graphe-connaissances.md` (statuts, compteur, prochaine tâche, faits pour la suite) ; ajouter `/proto-graphe/` au `.gitignore` ; noter l'exception des tests dans la mémoire du projet ; commit et push de la branche.

### A. Données

- [v] **A1, tester, sonnet/medium** (fait par : sonnet/low) : `tests/generate-graph.test.js`.
  - Couvre le contrat, les valeurs de référence, un lien ancien, un lien vers soi-même, un lien vers une page de sujet, un chapitre isolé et un lien cassé (erreur qui nomme le fichier et le lien), sur un petit dossier de contenu fabriqué.
  - Un test compare les fichiers du dépôt à une génération fraîche, pour signaler un graphe périmé.
  - Réussi si : les tests échouent parce que `scripts/generate-graph.js` n'existe pas encore.
- [v] **A2, builder, sonnet/medium** (fait par : sonnet/low) : `scripts/generate-graph.js`, `scripts/dev.sh`, `package.json`, `package-lock.json`, les cinq fichiers JSON générés. `scripts/generate-struct.js` : exports seulement.
  - Positions calculées avec `d3-force`, dépendance de développement, chapitres regroupés par catégorie. Ce choix n'engage pas la bibliothèque du navigateur.
  - `dev.sh` : si `d3-force` n'est pas installé, message clair et démarrage avec les fichiers existants.
  - Réussi si : tests A1 au vert sans les modifier ; `git diff structure/struct.json` vide.
- [v] **A3, checker, sonnet/medium** (fait par : sonnet/low) : rejoue les tests, génère deux fois et compare les empreintes, contrôle à la main 5 chapitres et les 8 isolés.

### B. Prototype (`proto-graphe/`, ignoré par Git)

- [v] **B1, builder, sonnet/high** : trois pages au comportement identique, avec D3, Cytoscape.js et Sigma.js (avec Graphology), sur `graph.json`.
  - Vue globale et vue locale, zoom, déplacement, sélection, titres selon la règle de lisibilité.
  - Paramètre `?n=2000` : jeu simulé de 2 000 chapitres, même nombre moyen de relations.
  - Charger `frontend-design` et `impeccable`, lire `frontend.md` et `interface.md`. Ne pas lancer le lanceur d'`impeccable`, qui télécharge un exécutable.
- [v] **B2, builder, sonnet/medium** : `proto-graphe/mesure.mjs`, qui relève pour chaque page, à 490 puis 2 000 chapitres, processeur ralenti 4 fois, écran de 390 px, 5 passages, médiane :
  - poids JavaScript compressé (gzip) ;
  - temps jusqu'au premier graphe affiché ;
  - images par seconde pendant 3 secondes de zoom, puis de déplacement.
- [v] **B2b, builder, sonnet/low** : dans `proto-graphe/`, variante de la vue locale en étoile (`?view=local&layout=star`), à comparer aux positions globales à la pause.
- [v] **B3 (moniteur)** : jouer la mesure seule, machine au repos ; ouvrir les trois pages dans Chrome ; vérifier souris, clavier et lisibilité.
  - Seuils à 490 chapitres : 100 Ko au plus, moins d'une seconde, 30 images par seconde au moins. Une bibliothèque qui en manque un est écartée.
  - Entre les autres : la plus légère, si clavier et lisibilité se valent. Aucune ne passe : le dire à Louis avec les chiffres, sans assouplir un seuil.
  - Chiffres notés dans l'arbre.
- **Pause : Louis valide la bibliothèque et l'apparence, pages ouvertes dans Chrome.**

### C. Graphe local

- [v] **C1, tester, sonnet/medium** (fait par : sonnet/low) : `tests/graph-data.test.js`, pour les fonctions pures de `js/graph-data.js` :
  - `neighbors(graph, id, depth)` : chapitres à un ou deux liens, sans le chapitre lui-même ;
  - `filterGraph(graph, categoryIds)` : garde les nœuds de ces catégories et les relations entre eux ;
  - `searchNodes(nodes, texte)` : insensible aux accents et à la casse ;
  - `starLayout(first, second, box)` de `js/graph-star.js` (vue en étoile choisie par Louis, reprise de `proto-graphe/core/star.js`).
- [v] **C2, builder, sonnet/medium** (fait par : sonnet/low) : `js/graph-data.js` et la bibliothèque retenue, avec sa licence, dans `js/vendor/`. Chargement une seule fois, statut HTTP vérifié, nouvel essai possible après un échec ; `js/graph-star.js`. Réussi si : tests C1 au vert.
- [v] **C3, builder, sonnet/high** : `js/graph-view.js` (dessin, commun aux deux graphes), `js/graph-local.js`, `css/graph.css`, `index.html`, `js/router.js`, `structure/ui-strings.json`.
  - Bloc repliable « Notions liées » en bas des chapitres seulement. Rien n'est téléchargé tant qu'il est replié.
  - Liste de liens équivalente, toujours présente sous le graphe déplié.
  - Bouton pour le deuxième niveau ; au-delà de 60 chapitres, seuls les plus reliés sont dessinés, un texte dit combien manquent et la liste reste complète.
- [v] **C4 (moniteur)** : contrôle dans Chrome sur `api-et-http` (41 voisins), `boucles` de PHP (isolé) et un chapitre médian, à 390 et 1 280 px.
- [v] **C5, tester, sonnet/low** : `tests/graph-view.test.js`, pour les fonctions pures ajoutées par C3 (plafond des 60, teintes par catégorie, placement des titres sans chevauchement, cadrage).

### D. Graphe global

- [v] **D1, builder, sonnet/high** : `js/graph-page.js`, `js/nav-url.js`, `js/router.js`, `js/nav.js`, `js/sidebar.js`, `css/graph.css`, `css/navbar.css`, `css/responsive.css`, `structure/ui-strings.json`, et les `js/graph-*.js` du dessin commun.
  - `?view=graph` fonctionne au chargement direct, au rechargement, avec Retour et Suivant, et après un changement de langue.
  - Accès par la barre de navigation et par le menu mobile.
- [v] **D2, builder, sonnet/high** (fait par : sonnet/medium) : mêmes fichiers `graph-*` et `ui-strings.json`. Recherche, filtres par catégorie, profondeur autour du chapitre sélectionné, description, bouton « Ouvrir le chapitre », liste de liens équivalente.
- [v] **C6, tester puis builder, sonnet/medium** (après D2, avant D3) : vue locale en nuages, demande de Louis du 25/12/2026, qui remplace l'étoile : les voisins d'une même catégorie forment un nuage nommé, comme sur la carte globale, les nuages répartis autour du chapitre central à la taille de leur effectif ; traits des voisins vers le centre seulement (deuxième niveau : vers le premier). `js/graph-star.js` et ses tests retirés.
- [v] **D3 (moniteur)** : contrôle dans Chrome, dans les quatre langues.

### E. Vérification et clôture

- [v] **E1, analyst, opus/high** : relecture indépendante du diff complet avec `main`, sans rien modifier. Niveau supérieur au moniteur, car une erreur de navigation toucherait tout le site. Constats classés critique, important ou mineur ; conclusion VALIDÉ ou À CORRIGER.
- [v] **E2, fixer, sonnet/medium** (fait par : sonnet/low, 5 constats) : un agent par constat critique ou important, l'un après l'autre. Les mineurs vont dans `todo.md`.
- [v] **E3, checker, sonnet/high** (fait par : sonnet/medium) : joue chaque ligne de « Restrictions et secours » et tous les tests ; verdict et preuve par ligne.
- **Pause : Louis valide le rendu final dans Chrome.**
- [ ] **E4 (moniteur)** : README (en anglais, comme l'existant : données, interface, tests) ; retrait du point 0 de `todo.md` et de `Devpedia-graphe-connaissances.md` ; récit dans `journal-de-bord.md` ; suppression de l'arbre et de `proto-graphe/` ; fusion dans `main`, push, puis contrôle du site en ligne.

## Restrictions et secours (chaque ligne se joue)

- Flèches et balayage dans le graphe : le chapitre ne change pas. Hors du graphe : ils fonctionnent comme avant.
- Lecture audio : même texte lu qu'avant ; aucun audio régénéré.
- Molette et souris : pointeur dans le cadre d'un graphe (local comme global), la molette zoome et la page ne défile pas, glisser déplace ; hors du cadre, la page défile (demande de Louis du 25/12/2026). Au toucher sur un chapitre, un doigt fait défiler la page.
- Graphe global à 320, 390 et 1 280 px : aucun titre affiché n'en chevauche un autre ; « pointeurs », « sql » et « api » se trouvent par la recherche.
- Catégories reconnaissables sans la couleur : nom visible et filtre nommé ; contraste d'au moins 3:1 pour les nœuds, 4,5:1 pour les textes.
- Clavier seul : tout le parcours, focus visible ; la liste donne accès aux mêmes chapitres que le graphe.
- Mouvement réduit activé : aucune animation. De 320 à 2 560 px : aucun défilement horizontal.
- Chapitre isolé ou filtre sans résultat : un texte l'explique, jamais un cadre vide.
- `graph.json` ou bibliothèque bloqués : message et bouton de nouvel essai, le chapitre reste lisible.
- Page d'un chapitre, graphe replié : zéro requête liée au graphe.
- 2 000 chapitres simulés : la page répond ; chiffres notés, sans seuil bloquant.
- Console sans erreur sur tout le parcours.

## Consignes au moniteur

- Avant chaque lancement : relire les fichiers nommés, écrire le brief selon `arborescence-taches.md`, y citer mot pour mot les critères et les restrictions concernées.
- `model` et `effort` toujours passés au lancement ; description de la forme `sonnet/medium A1 tests du graphe`.
- Après chaque rapport : relire le diff, jouer les tests de la tâche, mettre l'arbre à jour, un commit, push de la branche.
- Un échec : corriger le brief s'il est en cause, sinon même niveau avec retours précis, puis effort supérieur, puis Opus.
- S'arrêter et demander à Louis seulement si : une décision ci-dessus devient intenable, aucune bibliothèque ne passe, ou un fichier non prévu doit changer de comportement.

## Hors périmètre

- Relations saisies à la main, thème clair (le site n'a que le thème sombre), refonte de la navigation, ajout de liens aux 8 chapitres isolés (à noter dans `todo.md`), autres points de la todo.

## Faits pour la suite

- P0 : branche `graphe-connaissances` créée depuis `9fb4d52d`, `content/` inchangé : les valeurs de référence sont valables.
- A1 : `scripts/generate-graph.js` exporte `buildGraph(contentDir)` (`{nodes, edges}`, erreur qui nomme le fichier et le lien), `buildDescriptions(frContentDir, langContentDir)` (clés tirées de la structure française, texte lu au même chemin relatif) et `generateGraphFiles({rootDir, outDir})` (`outDir` existant, cinq fichiers).
- A1 : `buildStruct` puis `validateInternalLinks`, déjà exportés, suffisent pour l'ordre des nœuds et l'erreur de lien cassé.
- A1 : une description courte reste entière, sans « … » ; une description coupée fait plus de 140 et au plus 160 caractères.
- A1 : 50 sujets dans `struct.json`, 49 parmi les nœuds (`langages/xml` n'a aucun chapitre).
- A2, à dire dans le brief : « premier paragraphe » n'est pas « premier bloc » (citation, titre, tableau, code à sauter) ; garder les `_` du code en ligne (`__init__`) en retirant le Markdown.
- A2 : positions centrées sur (0, 0), environ ±750 ; réglages dans `LAYOUT`.
- A2 : une description coupée peut descendre à 138 caractères (dernier mot long) ; quelques-unes finissent par « : » (paragraphe qui introduit une liste ou du code).
- A2 : les descriptions contiennent du texte comme `<canvas>` : à insérer avec `textContent`, jamais `innerHTML` (C3, D2).
- A3 : `api-et-http` a 41 voisins dont 39 entrants seuls : le graphe local prend les voisins sans tenir compte du sens. Une description entière peut n'avoir que 28 caractères (D2).
- B1 : poids gzip des bibliothèques : D3 18 347 o, Sigma 115 921 o, Cytoscape 144 460 o. Seul D3 tient sous 100 Ko (à confirmer par B3).
- B1 : `proto-graphe/core/` (modèle, caméra, titres, styles, gestes, vue) peut servir de base à C3 ; le conteneur d'une bibliothèque est un enfant de l'élément qui écoute molette et toucher. `npm test` et `npm run build` dans `proto-graphe/`.
- B1 : la vue locale aux positions globales écrase les voisins en petits amas (d'où B2b). Sigma 4.1.4 date du 22/12/2026.
- B2 : `node proto-graphe/mesure.mjs --port 8200` (430 s, rendu matériel par `--enable-gpu`) ; `--headed --passes 3` lève le plafond de 60 images par seconde. La page doit garder le canvas `.graph-overlay`.
- B2 : Cytoscape ne fait que 6,7 images par seconde au zoom, peut-être à cause de `proto-graphe/adapters/cytoscape.js` qui réécrit chaque point (non profilé) ; sans effet sur le choix, son poids l'écartant.
- C1 : exports attendus `neighbors`, `filterGraph`, `searchNodes` (`js/graph-data.js`) et `starLayout` (`js/graph-star.js`) ; `proto-graphe/core/star.js` passe déjà les tests de `starLayout`.
- C3 : `createGraphView` (`js/graph-view.js`, `cooperative: false` pour la page dédiée ; y ajouter noms d'amas, seuil de titres au zoom et limite de densité, cf. `proto-graphe/core/view.js`) ; `categoryTones` (`js/graph-scene.js`), `chapterList` et `fillCard` (`js/graph-list.js`) réutilisables. Un lien interne ajouté dans la page porte la classe `contentLink` ; `.page p`, `h3` et `a` de `content.css` s'y appliquent.
- C3, à traiter en E2 : commentaire du balayage de 8 lignes (`js/router-chapter-shortcuts.js`, plafond 3) ; ouverture du graphe en 1,6 s en 4G lente (39 ms en local), lancer données et bibliothèque dès le clic gagnerait deux allers-retours.
- D1 : `scene.nodes[i]` porte `title`, `category`, `subject`, `href`, `degree`, `c`, `index` ; `view.select(i)` ne déplace pas la caméra (`aim` le fait) ; filtrer = `view.show(mapScene(graph, gardés))`. `js/router.js` est à 750 lignes pile. La hauteur fixe de `.page.graphPage` est à revoir avec la liste.
- D1, à régler en D2 : le zoom par boutons ou clavier vise le milieu vide de la couronne, après quelques crans aucun titre à l'écran.
- D1, à traiter en E2 : après avoir quitté un chapitre pour le graphe, le plan de lecture reste chargé (boutons média, `js/reader.js`) ; page haute de 66 px de trop à 844 x 390 ; 1,6 s au premier affichage en 4G lente.
- D1, pour E1 : au déploiement, un visiteur avec d'anciens modules en cache peut avoir une page blanche (module importé sans le nouvel export), jusqu'à expiration du cache (GitHub Pages : 10 minutes) ; reproduit en local, vidage du cache = corrigé.
- D2 : `scene.near(i)` renvoie `{first, second}` ; la molette se règle dans `bindGestures` pour les deux graphes, `cooperative` ne concerne plus que le toucher.
- D2, à juger en E1 : la fiche compte tous les liens même avec des catégories décochées ; recherche et filtres ne sont pas dans l'adresse (perdus au rechargement et au changement de langue).
- C6 : vue locale en nuages (`js/graph-cluster.js`) ; à 390 px, 5 voisins nommés sur 41 (1 à 320 px). À juger en E1 : au deuxième niveau, nuages de même teinte peu séparés ; titre de groupe de la liste coupé entre deux colonnes à 2 560 px (`.relatedGroup h4`) ; Entrée ne choisit aucun point en vue locale.
- E1 : À CORRIGER, 5 importants : (1) deux navigations rapprochées affichent deux pages (`js/router.js`, existe déjà sur `main` ; numéro de rendu comparé avant de dessiner, sortir `activateExternalLink` pour tenir sous 750 lignes) ; (2) sur la page du graphe, une touche média relit le chapitre quitté (`clearReadingPlan()` à exporter de `js/reader.js`) ; (3) page blanche au déploiement avec un cache mêlé (`.github/workflows/pages.yml` : `?v=<sha>` et carte d'imports ; `js/i18n.js`) ; (4) `scripts/dev.sh` ne démarre plus tant qu'un chapitre n'est pas traduit ; (5) « Chapitres liés : 41 » contre « 7 » avec des catégories décochées (dire « dont 7 affichés »). Correctifs essayés : scratchpad `e1/stage`.
- E2 : les 5 sont corrigés. Reste, au premier déploiement seulement, un visiteur dont le cache garde l'ancien `index.html` (10 minutes au plus). E4 : noter dans le README la réécriture des adresses au déploiement et la régénération du graphe.
- C2 : `loadGraph()` (`js/graph-data.js`), `starLayout` (`js/graph-star.js`, attend `c` et `degree` par chapitre : `degree` à calculer), `js/vendor/d3.bundle.js` exporte `select`, `zoom`, `zoomIdentity`, `zoomTransform`. `graph.json` n'a pas de titres.
- B2b : vue en étoile par `&layout=star` (`proto-graphe/core/star.js`) ; à 390 px, 15 voisins nommés sur 41 contre 8 avec les positions de la carte, cadre plus haut et titres en 11 px.
- B3, mesure officielle du 25/12/2026 (rendu Radeon 680M, processeur ralenti 4 fois, 390 px, médiane de 5 ; une autre session travaillait sur la machine), à 490 chapitres : D3 18,3 Ko, 164 ms, 58 images par seconde au zoom et au déplacement ; Sigma 115,9 Ko, 455 ms, 51 et 59 ; Cytoscape 144,5 Ko, 1 004 ms, 6 et 49. À 2 000 : D3 254 ms, 56 et 58 ; Sigma 922 ms, 25 et 59 ; Cytoscape 2 890 ms, 2 et 5. Seul D3 passe les trois seuils.
