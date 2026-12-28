# TODO : Devpedia

> Prochaine tâche : faire juger les images et le contenu à Louis, puis fusionner la branche `contenu/notes-professor` avec son accord ; ensuite l'audio (point 16).
> Consigne de Louis (25/12/2026) : terminer toute cette todo et la vider, chaque point supprimé une fois vérifié. Un seul agent à la fois.
> Contrôle visuel de l'alignement de tous les blocs de code alignés (4 langues).
> Gardés tant qu'ils restent impossibles ici : essai sur téléphone (point 0), nouveau site sur iPhone, Safari et Android, vérifications Drupal et PowerShell (à proposer sur la machine Windows).

**Règle générale pour tout contenu rédigé à partir de cette todo** : suivre le plan zéro-connaissance défini dans `plan-zero-connaissance.md` (niveau débutant absolu, aucun jargon/outil/plateforme nommé sans définition ni lien, tableaux/schémas/blocs de code privilégiés au texte narratif, un chapitre à la fois, sans attente de validation, ordre logique des sous-sections). Non répété tâche par tâche ci-dessous ; conformité trackée dans `audit-zero-connaissance.md`.

## Illustrations : une image propre à chaque page
Demande de Louis (27/12/2026) : une gravure par catégorie (12), sous-catégorie (50) et chapitre (491), aucune ne se ressemblant, chacune représentant les thèmes de sa page (l'image des pointeurs ne sert qu'aux pointeurs), comme `Devpedia-maquettes.png`. La section « Illustrations » de `plan_implementation_refonte.md` (9 images partagées, aucune par chapitre) est abandonnée.
- Style validé par Louis (27/12/2026), vignette à droite du titre. Chaque scène montre le schéma même de la notion (cases, flèches, liens), jamais une métaphore : la commode à tiroirs pour les pointeurs est refusée, les cases mémoire de la maquette sont le modèle (second essai à valider).
- Commande : `codex exec --skip-git-repo-check -s workspace-write -i <vignette de la maquette> -i assets/illustrations/poste-et-livres.webp - < consigne.txt`, charte du plan, environ 1 min par image.
- Série : `python3 scripts/generate-illustrations.py` (scènes de `scripts/illustrations/scenes.json`, reprenable, s'arrête au refus de quota ; vérifier par `pgrep -af generate-illustrations` avant d'en lancer une autre).
- Toutes les images (Louis, 27/12/2026) : relancer la série à chaque retour du quota Codex (l'heure est dans son journal ; environ 105 images par fenêtre), commiter les images et `structure/illustrations.json` à chaque arrêt et pousser. Louis les juge sur les pages une fois toutes ajoutées, sans validation intermédiaire.
- Chaque image : un schéma sans texte, jamais une métaphore, dont le sujet se devine d'après le titre.

## Vides dans les titres (après validation des images)
Demande de Louis (27/12/2026) : tester l'affichage de toutes les pages et réduire les grands vides laissés par des titres à gros corps et à mots longs. Il autorise à changer la taille de police des titres (titre de page et autres). À jouer avec les vignettes en place, aux largeurs de la charte et dans les 4 langues.

## 0. Graphe des connaissances : défauts restants
- `npm audit` : 3 vulnérabilités hautes sous `linkedom` (dépendance de développement), à revoir quand `linkedom` accepte `htmlparser2` 11.
- À essayer par Louis sur un vrai téléphone : un doigt, deux doigts et balayage horizontal sur le cadre ; touche « suivant » d'un casque pendant un chargement ; ouverture de « Notions liées » en 4G lente (gain non mesuré).
- Au menu mobile, ouvrir un chapitre, un sujet ou une catégorie au clavier doit aussi laisser le focus sur `body` (déduit du code, non joué).
- Adresse d'une catégorie inconnue : l'accueil s'affiche, l'adresse fautive reste dans la barre.
- `validateInternalLinks` (`scripts/generate-struct.js`) vérifie encore les liens écrits dans des blocs de code.
- « Devpédia » avec accent dans des fichiers de `content/`.

## Pré-mortem de la refonte (après la V1)
- Entre 1 099 et 1 100 px (zoom de 125 %, fenêtre de 1 374 px) : ni menu, ni colonne, ni lecteur ; `max-width: 1099px` (`css/responsive.css:1`, `css/sidebar.css:277, 331`) contre `min-width: 1100px`.
- Sprite bloqué : boutons du graphe et du menu vides à l'écran (`zoomButtons()` de `js/graph-list.js`, `createMenuButton()` de `js/nav.js`).
- Flèches précédent et suivant en caractères texte (`js/page-parts.js:119`), contraire à `DESIGN.md`.
- Clé `readerStop` sans appelant ; deux commentaires empilés (`css/responsive.css:49-50`) ; double ligne vide (`css/graph-page.css:3-4`) ; paramètre `open` de `createIndex` toujours faux (`js/graph-index.js:26`).
- Fil d'Ariane : un nom court comme « C » flotte dans sa boîte (`css/content.css:189-196, 309-312`).
- Avant de générer l'audio des pages de sujet et de catégorie : « Serveurs web » affiche son libellé à la place du titre du Markdown (date de vérification perdue) et le nom d'une catégorie reste dans un `<span>` ; le plan de lecture diffère alors de celui de `scripts/generate-audio.mjs`, qui refuserait l'audio (`js/page-section.js`, `rewriteTitle`).
- Hors refonte : audio jamais généré pour les pages de catégorie et « Serveurs web », refusé pour « Cybersécurité » ; avis « aucune voix » affiché même quand l'audio enregistré existe.
- Avec la génération d'audio (point 16) : lecture grisée sur les chapitres dont l'audio ne correspond plus au texte (25 en français, 24 en anglais, 39 en espagnol, 41 en portugais, plus 42 sans audio par langue ; comparaison du 27/12/2026, antérieur à la refonte).

- Page du graphe : à la vue d'ensemble, aucun point de « Réseau » n'est visible, seul son nom s'affiche (vu dans Chrome le 27/12/2026).

## 0.5 appliquer plan_refonte_graphique.md
- Ajouts potentiels, plus tard (éléments des maquettes absents du site) : « Derniers chapitres », « Parcours d'apprentissage », « Aide », « Préférences ».

## 16. Audio des chapitres en attente
Audio des chapitres C27 à C45 en 4 langues (aucun n'en a encore ; C31 : régénérer celui de `Langages/Domain-specific Languages (DSL)/sql`, texte ajouté).
- Chapitres ajoutés ou modifiés, à sonoriser en 4 langues (environ 3 minutes par chapitre et par langue sur cette machine) : `git diff --name-only --diff-filter=AMR a87fde64 -- content/`.
- 60 pages dont le rendu a changé avec la correction des barres obliques (25/12/2026) : vérifier que leur audio préenregistré correspond au texte.

## 1. Fond étoilé des pages chapitre invisible sur mobile (iOS 16.7.16)
Reste gris uni sur iPhone (Safari), y compris en navigation privée, alors qu'il s'affiche normalement sur desktop (`css/content.css`, `.page::before`). Deux hypothèses déjà invalidées par le retest de Louis (détail dans `journal-de-bord.md`) : `@supports` autour de `color-mix()`, puis son remplacement complet par `rgba()` + triplets RGB précalculés ; toujours gris dans les deux cas. Plus aucune fonction CSS exotique ne subsiste dans `.page::before` (uniquement `var()`, `rgba()`, `radial-gradient()`, `inset: 0`).
- Reste à Louis : sur la page d'un chapitre (iPhone), bouton "aA" de la barre d'adresse Safari → "Demander la version pour ordinateur", et dire si le fond s'affiche correctement dans ce mode. Si ça ne suffit pas à trancher, étape suivante : inspecteur Safari distant (Mac connecté à l'iPhone).

## 14. Vérification Drupal à faire quand une installation sera disponible
Louis n'a pas Drupal sur cette machine (01/11/2026) : les exemples Drupal de C36 à C45 ne sont contrôlés que par `php -l` et par la documentation officielle. Ne pas redemander tant que la machine ne change pas. À faire sur une machine avec Drupal 11 : exécuter chaque exemple (route d'entité C36, `#[QueueWorker]` C39, `invalidateTags` C40, `#[RestResource]` C44, `watchdog`/`dblog` C45) et comparer aux sorties annoncées. Sorties SQL Server de C31 à rejouer sur un vrai SQL Server, syntaxe nginx de C29 à passer dans `nginx -t`.

## 10. Vérifications à faire sur une machine qui a PowerShell
PowerShell est absent de la machine Linux : les blocs du chapitre `Langages/PowerShell/alias-et-raccourcis-de-commandes.md` ne sont pas exécutés. À jouer avec `pwsh -NoProfile` : (1) `function la { Get-ChildItem -Force @args }` puis `la -Recurse` (les paramètres nommés passent par `@args`) ; (2) `$PSDefaultParameterValues["Get-ChildItem:Force"] = $true` puis `Get-ChildItem` (les éléments cachés apparaissent) ; (3) `Set-Alias -Name gs -Value "git status"` puis `gs` (l'erreur dit que le terme n'est pas reconnu) ; (4) `function gl { git log --oneline @args }` puis `gl` (l'alias par défaut `gl` répond, pas la fonction) ; (5) `. .\raccourcis.ps1` contre `.\raccourcis.ps1` (l'alias survit seulement avec le point) ; corriger le chapitre aux 4 langues si un résultat diffère.

## 16. Notions de la session /professor inception (02/11/2026)
- `wp-cli` lancé en `root` refuse de s'exécuter sans `--allow-root` (message « YIKES! », vérifié le 02/11/2026) ; commande à citer dans le chapitre WordPress s'il existe, sinon à noter ici.

## 25. Notion de la session /professor ft_linux (09/11/2026) : comparer les résultats d'une suite de tests à des journaux de référence (GCC 15.2.0, section 8.29 du livre LFS)
- `Tests/lire-les-resultats-d-une-suite-de-tests.md`, hypothèse à vérifier avant de l'écrire comme un fait : des tests de vectorisation (instructions SIMD du processeur) peuvent différer d'une machine à l'autre parce que le processeur virtuel d'une VM n'annonce pas les mêmes jeux d'instructions ; vérifiable avec `grep -o -w -m1 -E "sse4_1|sse4_2" /proc/cpuinfo` dans la VM. Non testé le 09/11/2026.

## 48. Notions de la séance contamination de `h42n42` (session `/professor` du 15/12/2026)
- `Infrastructure & DevOps/Docker/` (ajout) : avec `docker-compose` 1.29.2 (avec tiret), un second `up --build` peut échouer sur `KeyError: 'ContainerConfig'` et laisser l'ancien conteneur tourner : `docker-compose down` avant, ou `docker compose` (version 2). Vérifié le 15/12/2026 : le CSS et le compteur servis étaient périmés jusqu'à `down` puis `up --build` ; la cause exacte du jour n'est pas établie.

## 58. Notions de la séance Al-Kashi en C (session `/professor` du 27/12/2026)

- `content/Langages/C/` (chapitre sur les fonctions, à repérer) : pas de valeur par défaut d'argument en C (permise en C++), contournements (seconde fonction qui appelle la première, macro à arguments variables).
- `content/Langages/C/headers.md` : en-tête privé d'une bibliothèque, rangé avec les sources et non inclus par l'en-tête public ; `#include "…"` cherche d'abord dans le dossier du fichier ; limite face à `static` (le symbole reste dans l'archive).
- Même dossier (chapitre sur les chaînes, à repérer) : deux littéraux voisins collés à la compilation, `+` ne concatène pas des chaînes.
- Page sur les angles (`content/Fondamentaux/`, à repérer ; `matrices-et-camera.md` n'en donne qu'une phrase) : radian comme longueur d'arc sur un cercle de rayon 1, demi-tour et quart de tour, `M_PI` et `M_PI_2`, `cos` attend des radians.
