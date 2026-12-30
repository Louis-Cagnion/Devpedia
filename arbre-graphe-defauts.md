# Arbre : défauts restants du graphe (todo.md, point 0) (feuilles validées 7/7)
Statuts : [ ] à faire, [~] en cours, [x] faite, [v] validée, [!] bloquée
Prochaine feuille prête : 4.1 (images demandées à Codex) ; 1.6 attend les traductions
Moniteur : sonnet/high

- A : corrections indépendantes
  - [v] A1 : 4 à 3 vulnérabilités, le reste attend linkedom
  - [v] A2 : 6 défauts mineurs du graphe corrigés
  - [v] A3 : liens dans le code ignorés ; graph.json inchangé
  - [v] A4 : accents graves retirés des libellés, « Accueil »
- B : défauts à reproduire dans un navigateur
  - [v] B1 : erreurs en 4 langues, chargement parallèle
  - [v] B2 : focus, touche média, historique, regex
- [v] C : validé, 111 tests

Reste à Louis : essai sur un vrai téléphone (un doigt, deux doigts, balayage horizontal sur le cadre).

# Arbre : refonte graphique (point 0.5)
- [v] P1 : plan_implementation_refonte.md, validé le 25/12/2026
- [x] 0.1 : planche prête, choix de Louis attendus
- [v] F1 : barre oblique affichée dans le code en ligne
- [v] 0.1b : choix arrêtés (section 13 du plan)
- [v] 0.2 builder sonnet/medium : captures de référence, 100 images
- [v] 0.3 tester sonnet/medium : filet de tests, 26 cas vus échouer sur violation, 1 trou réparé
- [v] 1.1 builder sonnet/medium : palette et polices hébergées
- [~] 1.6 : sources redressées dans les 4 langues, rendu à relire ; contrôle visuel de l'alignement de TOUS les blocs de code alignés (schémas, colonnes de commentaires, tableaux en texte), 4 langues (environ 6 100 blocs, dont 550 schémas)  ; à faire une fois TOUTES les traductions du contenu finies (demande de Louis, 26/12/2026)
- [v] 1.2 builder sonnet/medium : table des couleurs, icônes et groupes
- [v] 1.3 builder sonnet/medium : sprite d'icônes, dessins validés par Louis le 26/12/2026
- [v] 1.4 builder sonnet/medium : liseré et texture de fond
- [v] 1.5 builder sonnet/medium, haiku/medium : descriptions en 4 langues
- [v] 2.1 builder sonnet/low : `js/page-parts.js`, LF, 100 captures identiques
- Décision de Louis (26/12/2026) : « les 2 » (description sous chaque « Notion liée » en 3.7, numéros de ligne en 3.6) ; « quand le nouveau front est utilisable tu peux le push sur main » : après les étapes 2 et 3 et le contrôle complet (5.2), sans attendre les illustrations
- [v] 2.2 builder opus/medium : grille de page, 220 tests, aucun débordement
- [v] 2.3 builder sonnet/medium : barre haute, recherche et langue à gauche, 242 tests
- [v] 2.4 builder sonnet/high : menu, arbre, repère et tiroir, 274 tests
- [v] 2.5 builder sonnet/low : fil d'Ariane et précédent/suivant en liens, 287 tests
- [v] 2.6 builder sonnet/medium : sommaire suivi et repliable, lecteur sur une rangée, 310 tests
- [v] 3.1 builder sonnet/medium : composant d'index (`js/page-index.js`), 335 tests
- [v] 3.2 builder sonnet/medium : accueil, audio régénéré en 4 langues, 355 tests
- [v] 3.3 et 3.4 builder sonnet/medium : pages de catégorie et de sujet, 367 tests
- [v] 3.5 builder opus/medium : prose des chapitres et tableaux, 384 tests
- [v] 3.6 et 3.8 builder sonnet/medium : copie et numéros de ligne, échec de chargement, 411 tests
- [x] 3.7 session sonnet/high : page du graphe et descriptions des « Notions liées », 416 tests (relecture indépendante en 5.2)
- [v] 5.1 builder sonnet/medium : livre ouvert (logo et icônes), glyphes remplacés par le sprite, README, DESIGN.md, 429 tests
- [x] 5.2 checker opus/high : contrôle complet, à corriger (10 écarts importants, 5 mineurs, aucun critique)
- [v] 5.2a builder sonnet/medium : finitions (icône collée aux titres de catégorie, segment doré des `<hr>`, filet gris au-dessus du lecteur, losanges et dégradé, bandeau vide des tableaux)
- [v] 5.2b builder sonnet/medium : comportements (titre d'onglet, balayage depuis un champ, audio de la page DSL, liste du graphe au retour)
- [x] 5.2c builder sonnet/high : saut de page et LCP sur téléphone bridé (police de 429 Ko)
- [x] 5.2d checker sonnet/high : écarts 2 à 10 corrigés, 461 tests ; LCP publié de 2,54 à 2,64 s (accueil, chapitre), à corriger
- [x] 5.2f builder sonnet/low : modules d'entrée préchargés au site versionné, 462 tests, LCP médian de 1,95 à 2,30 s (une passe sujet à 2,74 s sur 18, machine chargée)
- [x] 5.2g moniteur sonnet/high : gestes conformes (curseur, saisie et collage refusés, sélection, Ctrl+K, copie, flèche sur le bouton de copie, Tab, graphe au clavier et à la souris)
- [>] 5.2e pré-mortem : écarts mineurs 11 à 15 (`todo.md`)
- [v] 5.3 moniteur et Louis : six retours appliqués, 471 tests, validé par Louis, fusionné et publié le 27/12/2026 (iPhone, Safari et Android non essayés)
- [ ] 4.1 et 4.2 : illustrations avec Codex (forfait gratuit), fidèles aux maquettes

## Faits pour la suite
- 5.2d : mesurer LCP et CLS sur une copie versionnée comme par `pages.yml` (la copie brute cache environ 0,3 s) ; `version-assets.js` ne versionne pas un `<link rel="preload" as="fetch">` ; repli de police mesuré ici : Noto Serif (Georgia absente) ; Chrome sans fenêtre n'a aucune voix (remplacer `speechSynthesis.getVoices`).
- 1.4 : 2.2 pose `.ornateFrame` sur `<main>` seul, avec un `padding` d'au moins `--frame-corner` et sans raccourci `border` ensuite ; une image CSS hors `assets/ornaments/` n'est pas versionnée (`ADDRESSES_IN_CSS`) ; `.rule-strong` sur `<hr>` et le rendu Firefox restent à voir.
- 5.2f : mesurer les seuils sur une copie versionnée ; scripts du scratchpad de session, à réécrire après un redémarrage.
- 5.2d doit aussi vérifier 5.2c : captures avant et après à 390 et 1586 px (`scripts/shots.mjs`, `diff.py` du scratchpad, sinon à refaire), lecture audio dans un navigateur (début, continuer, bouton grisé), site versionné comme par `pages.yml`, `subset-fonts.py` non relancé depuis sa dernière retouche.
- 1.3 : `createIcon` (`js/icons.js`) ne pose aucune couleur (`color`, et `--icon-accent` depuis `accent`) ; une icône d'interface hors table s'ajoute au sprite et à `KNOWN` ; `.icon` sans règle CSS (alignement à poser) ; sprite en échec : carré vide de 1em, chaque appelant garde un texte ou un `aria-label` (à rejouer en 5.2).
- 1.2 : 1.3 fournit au sprite les noms de `js/category-identity.js` (16 symboles `lang-*` et `tech-*` à redessiner, plus une icône générique) ; 3.1 : clés `catégorie/sujet`, pas de `groups` sous 4 sujets, « Autres sujets » à écrire ; 1.5 : les `id` de `groupLabels` sont ceux de `groups`.
- Python `#ffd43b` et JavaScript `#f7df1e` sont presque identiques sur la page Langages (couleurs du plan).
- 1.1 : absents de JetBrains Mono (police système) : `ᵀᵈᵏⁿ⁻ﬁ✔✖ℹ`, devanagari, CJK, émojis ; la romaine pèse 429 Ko (LCP à mesurer en 5.2, sous-ensemble si besoin) ; jetons lus par le graphe en `#rrggbb` (test).
- 5.2 : page du graphe, au retour d'un chapitre la liste des résultats se rouvre sur le graphe ; contraste des liens et menus au toucher à juger.
- 0.3 : empreinte « avant » hors dépôt, à régénérer avec `node tests/reading-plan-fingerprint.js write` sur le commit a84e6dcd ; le test du curseur ne voit ni `user-select`, ni `inert`, ni un calque : essai en navigateur requis ; `links` et `caret` dépendent de `.pageBody`, `anchors` de `.rightSidebar .pageOutlineList`.
- 0.2 : captures identiques à l'octet entre deux passages (comparer avec `cmp`), environ 1 min 50, réseau requis tant que les polices viennent de Google ; références « avant » à régénérer au commit de la 0.2.
- A3 : les trois regex de code sont recopiées de `js/parser.js` ; après A4, les exporter depuis le parser et les importer (à joindre à B2).
- A3 : `validateInternalLinks` (`scripts/generate-struct.js:253`) vérifie encore les liens écrits dans du code.
- A2 : `descriptionKey` n'est plus qu'un ré-export de `chapterKey` ; B1 remplace ses usages et le retire.
- 2.1 : fil d'Ariane et précédent/suivant sont dans `js/page-parts.js`, sans import de `router.js` (actions en paramètres) ; ce sont des `<button>`, 2.5 les passe en liens. `.returnButton` est aussi la classe des boutons du lecteur.
- 2.3 : hauteur du liseré et des colonnes suit `--navbar-height` (à mettre à 0 si la barre haute disparaît sur ordinateur).
- 2.4 : la barre gauche est `.sidebarHead` puis `.sidebarScroll` (qui défile) ; `.menuDiv` précède `.pageGrid` dans le DOM (cibler `.leftSidebar .sidebarTree `.current`) ; le bouton menu n'a ni nom ni `aria-expanded` ; fenêtre de moins de 512 px de haut : logo et recherche hors écran au chargement d'un chapitre.
- 2.4 : colonnes en `sticky`, garder leur `scroll-padding-block` ; entrée active du menu hors écran au premier chargement (défaut antérieur, refaire défiler après `document.fonts.ready`).
- 5.2 : entre 1 099 et 1 100 px (zoom fractionnaire, DPR 1,25), le bouton menu s'affiche sans ouvrir le tiroir (antérieur à 2.4) ; au tiroir, les liens du sommaire font 28 px (2.6).
- 2.5 : un lien d'interface passe par `createNavLink` (le gestionnaire des liens de contenu ignore un clic déjà traité) ; sur un nœud linkedom, `assert.ok(x === null)`, un `assert.equal` qui échoue ne rend pas la main.
- 2.6 : `js/reader.js` à 737 lignes (plafond 750, à scinder avant 3.5) ; une interface placée dans `.pageBody` s'exclut de `tests/caret.test.js` ; tout défilement animé passe par `scrollBehavior()` (`js/motion.js`).
- 3.1 : à juger au branchement : icône au-dessus du texte à 4 colonnes (seuil `13em`), maquette à côté ; index hors de `.pageBody` ; en français, les tables de textes se lisent par `t("categorySummaries")[id]`, pas par `tEntityLabel`.
- 3.2 : `#` devient `h2` au parseur, chaque gabarit pose son `h1` avant le plan de lecture (paramètre `decorate`) ; bloc d'interface neuf : `IGNORED_SELECTOR` (`js/reader.js`).
- 3.3 : pages de sujet : l'audio lit le titre `#` du Markdown, le `h1` affiche `subjectLabels` ; saut de `h1` à `h3` à régler en 3.5.
- 3.6 : `.hljs-regexp` et `.hljs-template-tag` à 3,4 de contraste sur `#020f13` ; `pre` garde `line-height: normal` (schémas), les numéros de ligne aussi ; une cellule de tableau ne passe jamais en `grid` ni `flex`, aucun texte ajouté dans un tableau (audio).
- 5.2 : 494 tableaux sans nom de colonne par langue montrent un bandeau d'en-tête vide : à masquer (`:has`).
- 5.2 : sur iOS 16.7, `content: attr(data-line) / ""` n'est peut-être pas compris : numéros alors lus par le lecteur d'écran (à essayer sur iPhone).
- 2.5 : `.pageMain` est un conteneur (`@container`) ; reprendre les règles « Reflow » de `css/layout.css` ; tout libellé neuf en flex ou grille : `overflow-wrap: anywhere`, à mesurer dans les 4 langues.
- 2.6 : `behavior: "smooth"` en dur (`js/sidebar.js:171`, `js/reader.js:554, 566, 672`), à couper sous mouvement réduit.
- 3.5 : retirer `max-width: 900px` de `.page`, texte limité à 68 caractères.
- Captures « avant » : exporter `HEAD` hors dépôt et y lier `audio/`, sinon les boutons de lecture sont grisés.
