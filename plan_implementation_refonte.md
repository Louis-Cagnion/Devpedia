# Plan d'implémentation de la refonte graphique

Devpedia passe d'une interface spatiale à une bibliothèque numérique gravée, sans réécriture : le routeur, le parseur, le lecteur audio et le graphe restent, leur habillage et leur mise en page changent. La V1 tient en 27 tâches et 2 illustrations ; elle peut même sortir sans image si Codex n'est pas disponible.

Demande d'origine : `plan_refonte_graphique.md` (sa section 20 prime). Rien n'est modifié tant que Louis n'a pas validé ce plan ; ses décisions sont en [section 13](#13-décisions-qui-restent-à-louis).

## Sommaire

1. [État des lieux](#1-état-des-lieux)
2. [Conserver, modifier, supprimer](#2-conserver-modifier-supprimer)
3. [Composants communs](#3-composants-communs)
4. [Couleurs, typographie, icônes, illustrations](#4-couleurs-typographie-icônes-illustrations)
5. [Les cinq gabarits](#5-les-cinq-gabarits)
6. [Responsive](#6-responsive)
7. [Quatre langues](#7-quatre-langues)
8. [Fichiers concernés](#8-fichiers-concernés)
9. [Étapes et tâches](#9-étapes-et-tâches)
10. [Dépendances, V1 et reste](#10-dépendances-v1-et-reste)
11. [Risques](#11-risques)
12. [Tests, comparaison visuelle, restrictions et secours](#12-tests-comparaison-visuelle-restrictions-et-secours)
13. [Décisions qui restent à Louis](#13-décisions-qui-restent-à-louis)
14. [Couverture de la demande](#14-couverture-de-la-demande)

## 1. État des lieux

Relevé le 25/12/2026 sur le code et sur des captures à 1 586 x 1 002 et 500 x 844 (Chrome sans fenêtre).

| Sujet | Constat |
|---|---|
| Architecture | Modules ES natifs, sans build. `js/router.js` construit chaque page et l'ajoute à `<body>` ; `js/nav.js` crée barre, barres latérales et menu mobile au démarrage |
| Données | 12 catégories, 50 sujets, 490 chapitres dans les 4 langues ; 4 catégories sans sujet (Tests, Réseau, UI-UX, Blockchain) ; 1 sujet sans chapitre (XML) |
| Style | 10 feuilles CSS, 20 Ko compressés ; jetons dans `css/base.css` (palette Nord), mais des `rgba(0, 0, 0, …)` et dégradés répétés dans `content.css`, `charts.css`, `sidebar.css` |
| Fond | Étoiles et halos en dégradés sur `body::before`, invisibles sur l'iPhone de Louis (iOS 16.7.16, point 1 de `todo.md`) |
| Polices | Inter, JetBrains Mono et Orbitron, chargées depuis Google Fonts |
| Responsive | Une seule bascule à 1 100 px : barres latérales fixes de 320 px au-dessus, menu déroulant en dessous. Sur téléphone, le texte d'un chapitre commence à 380 px du haut |
| Langues | `t()` et `tEntityLabel()` lisent `structure/ui-strings.json` ; 4 sujets n'ont aucun nom traduit (`xml`, `kubernetes`, `serveurs-web`, `modeles-de-decision-structuree`) |
| Parseur | Maison (`js/parser.js`) ; titre de page en `h2`, sections en `h3` et plus ; aucun `h1` hors du graphe |
| Curseur | `.pageBody` est `contenteditable`, toute modification bloquée par `beforeinput` ; les flèches ne changent de chapitre que hors de cette zone |
| Audio | Le plan de lecture est tiré du DOM du chapitre ; l'audio préenregistré n'est accepté que si ce plan garde le même nombre et le même ordre d'entrées |
| Recherche | Titres seulement, 8 résultats, sans raccourci clavier ni flèches dans la liste |
| Graphe | Canevas D3 vendorisé ; 12 couleurs sur la page globale, mais 3 couleurs seulement dans le bloc local |
| Navigation | Presque tout est en `<button>` : pas d'ouverture dans un nouvel onglet. Le titre de l'onglet reste « Devpedia » partout |
| Tests | `node --test tests/*.test.js` : 98 tests verts ; aucun ne couvre la mise en page |

### Maquettes et interface actuelle

| Point | Maquettes | Actuel | Suite donnée |
|---|---|---|---|
| Navigation | Menu à gauche seulement | Rangée de catégories en haut et arbre à gauche, en double | La rangée du haut disparaît |
| Page de catégorie | Groupes, icônes, descriptions courtes | Titre « Description », boutons identiques | Gabarit refait, vrai titre |
| Précédent, suivant | En bas | En haut et en bas, plus « Retour » | D8 |
| Graphe | Une barre d'outils, plein cadre | Panneau latéral, liste ouverte, profondeur toujours visible | Affichage progressif |
| Nombres | 490 chapitres, 12 catégories, 168 dans Langages | Identiques aux données réelles | Calculés, jamais écrits |

### Contradictions entre maquettes, réglées par les règles écrites

| Contradiction | Règle retenue |
|---|---|
| Séparateurs ivoire dans les images, dorés dans le texte | Dorés (section 6 de la demande) |
| Titre « Langages » ivoire, demandé dans la couleur de la catégorie | Couleur de la catégorie (section 10 de la demande) |
| Logo de la barre latérale tantôt tout ivoire, tantôt bicolore | Bicolore partout |
| Recherche et langue dans le liseré (maquette 2), absentes des maquettes 3 et 4 | D2 |
| « Sur cette page » liste les chapitres (maquette 3) ou les titres (maquette 4) | D4 |
| Chapitres inventés, « Java », tirets cadratins, « chaptire » | Ignorés |

## 2. Conserver, modifier, supprimer

| Conserver tel quel | Modifier | Supprimer |
|---|---|---|
| Adresses `?c=&s=&p=`, `?view=graph`, redirections des anciens liens | Jetons de `css/base.css` : mêmes noms, nouvelles valeurs, quelques ajouts | Fond étoilé, halos, `body::before` |
| Règles du parseur, ancres de titres, graphiques | Niveaux de titres : page en `h1`, sections à partir de `h2` | Panneaux en parallélogramme, losanges, dégradés chaud-froid |
| Curseur dans le texte, `beforeinput` bloqué | Barres latérales : largeur, contenu, icônes | Police Orbitron et appels à Google Fonts |
| Plan de lecture, moteur audio, vitesse, avance automatique | Commandes audio : icônes SVG à la place des émojis | Rangée de catégories du haut, « Voir plus » et leur code |
| Flèches, balayage, touches média | Navigation en vrais liens `<a>` (modèle : `createGraphLink`) | Thème `css/vendor/hljs-theme.css`, remplacé |
| Dessin, caméra, gestes et données du graphe | Couleurs du graphe lues dans la table commune | Numéros 01 à 12 devant les catégories |

## 3. Composants communs

| Composant | Où | Rôle et contrainte |
|---|---|---|
| Liseré | `css/ornaments.css`, `assets/ornaments/frame.svg` | `border` dorée de 2 px plus `border-image` découpée en neuf : trait et quatre coins viennent d'un seul fichier, donc toujours identiques. Aucun élément ajouté, aucun clic intercepté, coins réduits par une seule variable. Essai fait dans Chrome : rendu correct sur cadre large, haut et petit |
| Séparateurs | `css/ornaments.css` | `.rule` (filet doré), `.rule-strong` (filet et segment épais au début), réglés par jetons |
| Identité | `js/category-identity.js` | Seule table des couleurs, icônes et groupes ; forme en section 4 |
| Icônes | `assets/icons/sprite.svg`, `js/icons.js` | `createIcon(nom)` : `<svg aria-hidden="true"><use>`, couleur par `currentColor` ; icône générique si le nom manque |
| En-tête illustré | `js/page-parts.js`, `css/ornaments.css` | Fil d'Ariane, icône, compteur, image facultative ; sans image, le texte prend toute la largeur |
| Index | `js/page-index.js`, `css/index-list.css` | Deux formes : grille (accueil, catégorie) et liste numérotée (chapitres) |
| Liens de navigation | `js/page-parts.js` | `createNavLink(cible)` : vrai `href`, clic simple géré par le routeur, clic molette et Ctrl+clic au navigateur |
| Précédent, suivant | `js/page-parts.js` | Un seul constructeur pour les gabarits |
| Repère vertical | `css/sidebar.css` | Points reliés ; point actif plein, `aria-current="page"`, « Chapitre 8 sur 31 » |
| Bloc de code | `css/code.css`, `js/code-copy.js` | Cadre, coloration, bouton « Copier le code » hors du texte lu et du curseur |
| État d'échec | `js/page-parts.js` | Message, cause et bouton « Réessayer » à la place du contenu |

## 4. Couleurs, typographie, icônes, illustrations

### Palette

Valeurs relevées sur les maquettes puis ajustées ; contrastes calculés sur le fond `#04181d`.

| Jeton | Valeur | Rôle | Contraste |
|---|---|---|---|
| `--bg` | `#04181d` | Fond de page, texture par-dessus | |
| `--bg-deep` | `#020f13` | Blocs de code, cadre du graphe | |
| `--bg-elevated` | `#0a252b` | Menus, fiches | |
| `--text` | `#f3ead7` | Texte ivoire | 15,2 |
| `--text-muted` | `#c3bba9` | Texte secondaire | 9,5 |
| `--accent` | `#7cc7b2` | Interactions, « pedia », focus | 9,3 |
| `--accent-fill` | `#17544c` | Entrée de menu active, texte ivoire dessus | 7,3 |
| `--border` | `#6f8f8a` | Contour de champ et de bouton | 5,2 |
| `--gold` | `#f0b866` | Liseré, ornements | 10,2 |
| `--gold-line` | `#b98d4f` | Filets de séparation | 6,1 |
| `--gold-strong` | `#f2b705` | Segments épais | 10,0 |
| `--code-inline-bg`, `--code-inline` | `#12353c`, `#8fdcc8` | Code dans le texte | 8,3 entre eux |

- Les noms actuels restent : une première tâche recolore tout le site sans toucher aux composants. `--accent-warm` devient un doré, `--radius` descend à 6 px.
- Contrainte : `--bg-deep`, `--text`, `--text-muted`, `--accent` et `--accent-warm` restent écrits en `#rrggbb`, car le canevas du graphe les lit et les mélange canal par canal.
- Coloration du code : 10 teintes sur `#020f13`, toutes au-dessus de 7 pour 1 (mots-clés `#7fd6ff`, types `#5fd3c4`, chaînes `#e8b483`, nombres `#f2c84b`, commentaires `#93a39d`).

### Catégories

Couleurs exactes affichées aujourd'hui par la page du graphe. Elles y sont recalculées selon la position des nuages : les figer dans la table évite qu'un nouveau chapitre change la couleur d'une catégorie.

| Catégorie | Couleur | Contraste | Icône |
|---|---|---|---|
| Fondamentaux | `#fcae9c` | 10,1 | `graduation-cap` |
| Langages | `#009c12` | 5,0 | `code-xml` |
| Qualité, performance et outils | `#36f6fc` | 13,7 | `settings` |
| Données | `#cc48a8` | 4,4 | `database` |
| Tests | `#36d872` | 9,7 | `square-check` |
| Infrastructure & DevOps | `#de4212` | 4,2 | `cloud` |
| Réseau | `#84b4fc` | 8,6 | `network` |
| Sécurité | `#f0de00` | 13,1 | `shield` |
| IA | `#1290a2` | 4,8 | `brain` |
| UI-UX | `#f68afc` | 8,6 | `monitor` |
| Blockchain | `#ba9606` | 6,5 | `box` |
| Gestion de projet et organisation | `#7866f0` | 4,3 | `layers` |

Règle : ces couleurs vont aux icônes, points, traits et grands titres (3 pour 1 suffit). Un petit texte reste ivoire, car trois d'entre elles sont sous 4,5 pour 1.

### Sujets

Couleur habituelle de la technologie, éclaircie si besoin ; sinon une des 9 teintes de repère, jamais deux fois dans la même page. Contraste minimal relevé : 5,5.

| Catégorie | Repères (sujet : couleur, icône) |
|---|---|
| Fondamentaux | Bases : `#5bb8e8`, `hard-drive` ; Algorithmes : `#e3a93c`, `workflow` ; Mathématiques : `#a99bf0`, `sigma` ; Graphisme : `#6cc46a`, `axis-3d` |
| Langages | C : `#35c3d6` ; C++ : `#a07fe0` ; PHP : `#a9a4e6` ; Python : `#ffd43b` et `#5a9fd4` ; JavaScript : `#f7df1e` ; HTML : `#f06a3c` ; CSS : `#4aa3e0` ; Bash : `#8fb573` ; Zsh : `#ef5b6b` ; PowerShell : `#6fa8ff` ; OCaml : `#ee6a1a` ; DSL : `#5fcf9a` ; XML : `#e79bd0` ; symboles redessinés au trait comme sur la maquette 2 |
| Qualité | Qualité et architecture : `#5fcfae`, `blocks` ; Performance : `#e3a93c`, `gauge` ; Git : `#f05c3e`, symbole Git |
| Données | Bases de données : `#5bb8e8`, `table-2` ; Data Science : `#e3a93c`, `chart-scatter` ; Représentation : `#5fcfae`, `binary` ; Documents : `#c9b48a`, `file-search` |
| Infrastructure | Infrastructure : `#e88bc0`, `arrow-left-right` ; Docker : `#3fa0f0` ; Kubernetes : `#7a9cf5` ; CI-CD : `#e3a93c`, `infinity` ; Administration : `#c9b48a`, `server-cog` ; Automatisation : `#d4cf4a`, `workflow` ; Grande échelle : `#f08a6c`, `scaling` ; Systèmes d'exploitation : `#5fcfae`, `cpu` ; Serveurs web : `#6cc46a`, `globe` |
| Sécurité | Cybersécurité : `#f08a6c`, `bug` ; Fondamentaux : `#5bb8e8`, `fingerprint` ; Sessions : `#e3a93c`, `ticket` ; Délégation : `#a99bf0`, `key-round` ; Renforcer : `#6cc46a`, `smartphone` ; Offensive : `#e88bc0`, `crosshair` |
| IA | Deep learning : `#5fcfae`, `brain-circuit` ; NLP et LLM : `#5bb8e8`, `message-square-text` ; Applications : `#6cc46a`, `bot` ; Configuration : `#c9b48a`, `sliders-horizontal` ; Vision : `#e3a93c`, `scan-eye` ; Voix : `#e88bc0`, `audio-lines` ; Production : `#a99bf0`, `scale` ; Jeux : `#f08a6c`, `gamepad-2` ; Décision : `#d4cf4a`, `split` |
| Gestion | Organisation : `#e3a93c`, `users` ; Gestion de projet : `#5bb8e8`, `square-kanban` |

Source des icônes : Lucide (licence ISC), seuls les tracés utiles copiés dans le sprite avec la licence ; noms à confirmer à l'import. Les symboles de technologies sont redessinés au trait. Aucune bibliothèque chargée.

### Groupes des pages de catégorie

- Donnée : `js/category-identity.js`, module JavaScript comme `js/legacy-category-redirects.js`, donc sans requête de plus et lisible par les tests. Noms affichés : table `groupLabels` de `structure/ui-strings.json`, dans les 4 langues.
- L'arborescence, `struct*.json`, les adresses et l'ordre précédent-suivant ne changent pas. Dans un groupe, les sujets suivent l'ordre du site.
- À partir de 4 sujets seulement : en dessous, un groupe d'un seul élément n'éclaire rien.
- Un sujet absent de la table s'affiche dans « Autres sujets » avec l'icône générique, et un test échoue en le nommant.

```js
export const CATEGORIES = {
    "langages": {
        color: "#009c12",
        icon: "code-xml",
        groups: [
            { id: "generalistes", subjects: ["c", "cpp", "php", "python"] },
            { id: "web", subjects: ["javascript", "html", "css"] },
        ],
    },
};
export const SUBJECTS = {
    "langages/c": { color: "#35c3d6", icon: "lang-c" },
};
```

| Catégorie | Groupe (`id`) | Sujets | FR | EN | ES | BR |
|---|---|---|---|---|---|---|
| Fondamentaux | `premiers-pas` | `bases-de-l-informatique` | Premiers pas | First steps | Primeros pasos | Primeiros passos |
| Fondamentaux | `calcul-et-image` | `algorithmes`, `mathematiques`, `graphisme` | Algorithmes, calcul et image | Algorithms, maths and graphics | Algoritmos, cálculo e imagen | Algoritmos, cálculo e imagem |
| Langages | `generalistes` | `c`, `cpp`, `php`, `python` | Langages généralistes | General-purpose languages | Lenguajes de uso general | Linguagens de uso geral |
| Langages | `web` | `javascript`, `html`, `css` | Développement web | Web development | Desarrollo web | Desenvolvimento web |
| Langages | `ligne-de-commande` | `bash`, `zsh`, `powershell` | Ligne de commande | Command line | Línea de comandos | Linha de comando |
| Langages | `autres` | `ocaml`, `domain-specific-languages-dsl`, `xml` | Autres langages | Other languages | Otros lenguajes | Outras linguagens |
| Données | `representer-et-stocker` | `bases-de-donnees`, `representation-des-donnees` | Représenter et stocker | Represent and store | Representar y almacenar | Representar e armazenar |
| Données | `analyser-et-extraire` | `data-science`, `traitement-de-documents` | Analyser et extraire | Analyse and extract | Analizar y extraer | Analisar e extrair |
| Infrastructure & DevOps | `systemes-et-serveurs` | `administration-systeme`, `systemes-d-exploitation`, `serveurs-web` | Systèmes et serveurs | Systems and servers | Sistemas y servidores | Sistemas e servidores |
| Infrastructure & DevOps | `conteneurs-et-livraison` | `docker`, `kubernetes`, `ci-cd` | Conteneurs et livraison | Containers and delivery | Contenedores y entrega | Contêineres e entrega |
| Infrastructure & DevOps | `services-et-echelle` | `infrastructure`, `automatisation`, `conception-a-grande-echelle` | Services, automatisation et échelle | Services, automation and scale | Servicios, automatización y escala | Serviços, automação e escala |
| Sécurité | `protection-et-attaque` | `cybersecurite`, `securite-offensive` | Protection et attaque | Defence and attack | Protección y ataque | Proteção e ataque |
| Sécurité | `identite-et-acces` | `fondamentaux`, `sessions-et-tokens`, `delegation-et-federation-didentite`, `renforcer-lauthentification` | Identité et accès | Identity and access | Identidad y acceso | Identidade e acesso |
| IA | `apprentissage-et-decision` | `fondamentaux-du-deep-learning`, `jeux-et-agents`, `modeles-de-decision-structuree` | Apprentissage et décision | Learning and decision | Aprendizaje y decisión | Aprendizado e decisão |
| IA | `texte-image-et-voix` | `nlp-llm`, `vision-et-ocr`, `voix-ia` | Texte, image et voix | Text, image and voice | Texto, imagen y voz | Texto, imagem e voz |
| IA | `usage-et-production` | `applications-llm`, `configuration-de-llms`, `production-et-gouvernance` | Usage et production | Use and production | Uso y producción | Uso e produção |
| Qualité (3 sujets), Gestion (2 sujets) | aucun | tous, à la suite | | | | |

La maquette 2 nomme le troisième groupe de Langages « Systèmes et interfaces » ; « Ligne de commande » dit mieux ce que Bash, Zsh et PowerShell ont en commun (D6).

### Typographie

| Usage | Réglage |
|---|---|
| Titres et texte | Source Serif 4, conseillée (D1) ; repli `Georgia, serif` |
| Code | JetBrains Mono, conservée ; repli actuel |
| Texte courant | 1,0625 à 1,125 rem, interligne 1,7, lignes de 68 caractères au plus, 1,1 em entre paragraphes |
| Échelle | Rapport 1,2 ; `h1` de 2 à 2,9 rem en `clamp()`, `text-wrap: balance` là où il existe |
| Hébergement | `assets/fonts/`, WOFF2, `font-display: swap`, licences OFL jointes |

Piège : 821 blocs de schémas en texte reposent sur les filets et flèches de JetBrains Mono, aujourd'hui chargés par un second lien. Le fichier hébergé doit les contenir, sinon les tableaux dessinés se décalent.

### Illustrations

Principe : le moins d'images possible. La couleur, l'icône et le cadrage CSS différencient les pages ; une image manquante ne laisse aucun trou. Aucune commande n'est envoyée à Codex tant que Louis n'a pas confirmé que son quota le permet.

| Lot | Images | Fichier (`assets/illustrations/`) | Emplacement | Livré | Poids maximal |
|---|---|---|---|---|---|
| 1, V1 | 2 | `bibliotheque.webp`, `bibliotheque-640.webp` | Accueil entier ; les 12 catégories, même image recadrée sur le bureau | 1 280 x 672, 640 x 336 | 150 Ko, 50 Ko |
| | | `poste-et-livres.webp` | En-tête de tous les sujets | 640 x 400 | 45 Ko |
| 2 | 3 | `coffre-et-grimoire.webp` | Sécurité, Blockchain | 1 280 x 360 | 100 Ko |
| | | `salle-des-machines.webp` | Infrastructure & DevOps, Réseau | 1 280 x 360 | 100 Ko |
| | | `cabinet-d-archives.webp` | Données, IA | 1 280 x 360 | 100 Ko |
| 3 | 2 | `table-a-dessin.webp` | UI-UX, Gestion de projet | 1 280 x 360 | 100 Ko |
| | | `etabli-d-instruments.webp` | Qualité, Tests | 1 280 x 360 | 100 Ko |
| 4 | 2 | `terminal-et-carnet.webp` | Bash, Zsh, PowerShell, Administration système | 640 x 400 | 45 Ko |
| | | `instruments-de-mesure.webp` | Mathématiques, Algorithmes, Data Science | 640 x 400 | 45 Ko |

Total : 9 images, dont 2 pour la V1. Fondamentaux et Langages gardent `bibliotheque.webp`. Chaque lot se décide après avoir vu le précédent en place.

- Format : WebP seulement (l'outil d'image de cette machine n'écrit pas l'AVIF). Originaux gardés hors du dépôt, public et déjà lourd.
- Intégration : fond noir pur et `mix-blend-mode: screen`, le trait doré se pose sur le fond et sa texture ; bord gauche fondu par un masque ; `alt=""`, `width` et `height` écrits, chargement différé sauf à l'accueil.
- Chapitres : aucune image par défaut. Champ facultatif `illustration: <nom>` dans l'en-tête du fichier Markdown, lu par `js/frontmatter.js`, pour une image choisie. Un schéma technique s'écrit en SVG ou HTML avec des textes traduisibles, jamais en image générée.

**Charte commune**, à placer en tête de chaque consigne des lots 2 à 4 (déjà incluse dans les deux consignes de la V1), avec la première image validée jointe en référence :

```text
Style : gravure sur bois ancienne sur fond noir pur. Hachures fines et parallèles, contours nets, aucun aplat lisse, aucun dégradé numérique, aucun effet 3D ni néon. Traits bleu-vert pétrole (#12353c à #6f8f8a) pour le décor, les couvertures et les schémas, lierre vert sauge ; doré #f0b866 réservé à la lumière (un tiers des traits au plus, la moitié en vignette) ; ivoire #f3ead7 pour les pages de livres ; fond noir #000000 uni. Lumière chaude venant de la droite. Objets réels et reconnaissables, sans personnage. Aucun texte, lettre, chiffre, logo, signature ni filigrane : les pages et les écrans portent des traits horizontaux qui évoquent des lignes, jamais des caractères. Pas de cadre ni de bordure. Les bords se perdent dans le noir.
```

**`bibliotheque` (V1)** :

```text
Illustration en paysage, format 1536 x 1024. Style : gravure sur bois ancienne sur fond noir pur. Hachures fines et parallèles, contours nets, aucun aplat lisse, aucun dégradé numérique, aucun effet 3D ni néon. Traits bleu-vert pétrole (#12353c à #6f8f8a) pour les rayonnages, les arches, les dos des livres et le schéma, lierre vert sauge ; doré #f0b866 réservé à la lumière (un tiers des traits au plus) ; ivoire #f3ead7 pour les pages ; fond noir #000000 uni.
Scène : intérieur d'une grande bibliothèque voûtée la nuit. À gauche et au fond, des rayonnages pleins de livres, en perspective. À droite, un bureau de bois porte un livre ouvert, une pile de trois livres reliés et une lampe d'atelier articulée qui éclaire les pages. Derrière le bureau, sous une arche, un schéma très discret de rectangles vides reliés par des lignes, comme un organigramme sans texte. Quelques feuilles de lierre en haut à gauche.
Composition : le bureau, le livre ouvert et la lampe tiennent dans la moitié basse et droite, pour qu'un recadrage en bandeau large les garde entiers. Le quart gauche s'assombrit jusqu'au noir. Rien d'important à moins de 5 % des bords.
Interdits : aucun texte, lettre, chiffre, symbole de code, logo, signature ni filigrane ; les pages portent de simples traits horizontaux. Aucun personnage, aucun cadre.
```

**`poste-et-livres` (V1)** :

```text
Illustration en paysage, format 1536 x 1024, même main et mêmes couleurs que l'image jointe. Style : gravure sur bois ancienne sur fond noir pur, hachures fines, contours nets, aucun aplat lisse, aucun dégradé, aucun effet 3D ni néon. Traits bleu-vert pétrole (#12353c à #6f8f8a) pour le livre, le pot et le schéma ; doré #f0b866 réservé à la lumière (la moitié des traits au plus) ; ivoire #f3ead7 pour les traits de l'écran ; fond noir #000000 uni.
Scène : vignette isolée au centre. Un ancien écran d'ordinateur vu de trois quarts, posé sur un gros livre relié fermé ; à sa gauche, un pot de crayons ; derrière, deux ou trois rectangles vides reliés par des lignes fines. L'écran montre des traits horizontaux de longueurs inégales qui évoquent des lignes de code.
Composition : l'objet occupe 80 % de la largeur, l'ombre hachurée au sol se perd dans le noir, aucun décor autour.
Interdits : aucun texte, lettre, chiffre, symbole, logo, signature ni filigrane. Aucun personnage, aucun cadre.
```

| Image des lots 2 à 4 | Scène à ajouter à la charte (bandeau : sujet dans la moitié droite, gauche noire) |
|---|---|
| `coffre-et-grimoire` | Coffre-fort ancien entrouvert, trousseau de clés, gros livre fermé par une serrure, chaîne de blocs de pierre reliés par des anneaux |
| `salle-des-machines` | Rayonnages de bibliothèque où des baies de serveurs remplacent certains livres, câbles tressés vers un globe terrestre |
| `cabinet-d-archives` | Meuble à tiroirs de fiches, un tiroir ouvert, loupe posée, arbre de nœuds reliés gravé sur la porte |
| `table-a-dessin` | Table à dessin inclinée, équerre, compas, croquis de fenêtres vides, crayons |
| `etabli-d-instruments` | Établi d'horloger, engrenages, pied à coulisse, balance, livre ouvert |
| `terminal-et-carnet` | Vignette : vieux terminal à écran bombé, carnet ouvert, plume |
| `instruments-de-mesure` | Vignette : compas, boulier, courbe gravée sur une ardoise sans chiffre |

Contrôle d'une image avant intégration : agrandie à 200 %, aucun signe lisible ; fond noir pur après réglage des niveaux ; lisible à 320 px de large ; même épaisseur de trait que `bibliotheque`.

## 5. Les cinq gabarits

Le cadre commun à tous : lien « Aller au contenu », barre latérale gauche, `<main>` bordé du liseré, un `h1`, le titre de l'onglet « Page, Devpedia ».

| Gabarit | Contenu du cadre, dans l'ordre | Données | Cas à prévoir |
|---|---|---|---|
| Accueil | Logo bicolore (`h1`), présentation, recherche, lecteur en ligne, image ; filet à segment ; accès rapides (Commencer par les bases, Explorer les connaissances, Graphe des connaissances) ; index des 12 catégories, 4 colonnes au plus | Nombres tirés de `appState.categories`, sans l'entrée `acceuil` | Nom long sur deux lignes, nombre de catégories différent de 12 |
| Catégorie | Fil d'Ariane, icône et titre dans sa couleur, description, « 168 chapitres », image ; groupes de sujets avec filet doré ; précédent, suivant | `description.md`, table d'identité | Sans sujet : liste numérotée des chapitres ; 2 ou 3 sujets : pas de groupe |
| Sous-catégorie | Fil d'Ariane, titre, introduction Markdown, image ; « Sommaire » numéroté avec filets dorés ; précédent, suivant | Page du sujet, `struct*.json` | XML : « Ce sujet tient dans cette page » à la place d'une liste vide ; 31 chapitres en C : une seule colonne, sans pagination |
| Chapitre | Fil d'Ariane, titre, image facultative, texte ; précédent, suivant ; « Notions liées » repliées | Markdown | Titre de 122 caractères en espagnol ; chapitre de 7 686 mots ; tableau de 6 colonnes ; ligne de code de 154 caractères |
| Graphe | Titre et compteurs ; recherche, menu « Catégories (12) », menu « Liste des chapitres » ; graphe ; zoom et recentrage dans un coin | `graph.json` | Aucune catégorie cochée, données en échec, fenêtre de 390 px de haut |

### Chapitre, dans le détail

| Élément | Avant | Après |
|---|---|---|
| Paragraphe | Bande noire inclinée, texte gris | Texte ivoire sur le fond, sans boîte |
| Largeur | 900 px, texte sur toute la largeur | Texte à 68 caractères ; code, tableaux et graphiques sur toute la largeur du cadre |
| Sections | Losange et trait dégradé | `h2` : segment doré, titre, filet ; `h3` et suivants : taille et graisse seules |
| Listes | Losange et bande par élément | Puce dorée, retrait simple |
| Citation | Bande inclinée | Filet doré fin à gauche, fond `--bg-elevated` |
| Tableau | Grille complète, coins dégradés | Filets horizontaux dorés, en-tête distinct ; surlignage de lecture conservé (D9) |
| Code dans le texte | Turquoise sur bleu gris | `#8fdcc8` sur `#12353c`, retrait léger |
| Bloc de code | Coins dégradés | Fond `#020f13`, bordure discrète, défilement interne, bouton « Copier le code » |

- Bouton de copie : ajouté après la construction du plan de lecture, par le routeur et non par le parseur, que `scripts/generate-audio.mjs` exécute aussi. Il est `contenteditable="false"`, placé hors de `<pre>`. Le texte source vient du nœud `<code>`, sans la dernière fin de ligne ajoutée par le parseur. Le résultat s'affiche dans le bouton et s'annonce (`role="status"`) ; si le presse-papiers est refusé, le bouton sélectionne le code et le dit.
- Passage du titre en `h1` : `js/parser.js`, ses niveaux dans le sommaire, `LEAF_TAGS` de `js/reader.js` (sinon le titre n'est plus lu à voix haute) et les titres des listes du graphe changent dans la même tâche.

### Graphe, dans le détail

| Demande | Réalisation |
|---|---|
| Filtres et légende réunis | Le `<details>` actuel devient le menu « Catégories (12) », avec couleur, icône et nombre |
| Liste repliée par défaut | `open: false` à toutes les largeurs ; s'ouvre seule quand une recherche est tapée |
| Profondeur | Rendue seulement avec un chapitre choisi, dans sa fiche |
| Zoom et recentrage | Groupés dans le coin bas droit du cadre, noms accessibles conservés |
| Couleurs | `chapterReader()` lit la table commune : le bloc local passe de 3 à 12 couleurs |
| Aide | Les deux phrases sous le graphe passent dans un bouton « Aide du graphe » |
| Clavier et toucher | `graph-gestures.js` et `graph-camera.js` ne changent pas |

## 6. Responsive

La bascule de 1 100 px, déjà lue par `css/graph.css` et `js/graph-page.js`, reste la frontière principale. L'iPhone de Louis (iOS 16.7) fixe le plancher : pas d'attribut `popover`, pas de `text-wrap` indispensable ; `:has()`, requêtes de conteneur et `dvh` sont permis.

| | Grand écran, 1 440 px et plus | Portable, 1 100 à 1 439 | Tablette paysage, 800 à 1 099 | Tablette portrait, 600 à 799 | Téléphone, moins de 600 |
|---|---|---|---|---|---|
| Colonnes de page | 17 rem, contenu, 18 rem ; ensemble centré au-delà de 1 760 px | 15 rem, contenu, 15 rem | Une | Une | Une |
| Navigation gauche | Fixe | Fixe | Tiroir | Tiroir | Tiroir |
| Sommaire | Panneau droit | Panneau droit | Repliable sous le titre | Repliable sous le titre | Repliable sous le titre |
| Lecteur audio | Panneau droit | Panneau droit | Barre basse, une rangée | Barre basse, une rangée | Barre basse, une rangée, le reste dans un menu |
| Index | 4 colonnes | 3 | 3 | 2 | 1 |
| Illustration | À droite du titre | À droite, plus petite | À droite | Au-dessus, en bandeau | Accueil seulement, en bandeau |
| Liseré | Coins 48 px | 48 px | 40 px | 32 px | 28 px, marge extérieure 8 px |
| Code | Pleine largeur du cadre | Idem | Idem | Défilement interne | Défilement interne, 14 px |
| Tableaux | Normaux | Normaux | Normaux | D9 | D9 |
| Graphe | Hauteur restante | Hauteur restante | 65 % de la hauteur | 65 % | 65 %, menus sur une rangée à deux boutons |

- Colonnes d'index en `auto-fit` et requêtes de conteneur : elles suivent la place réelle, pas la fenêtre.
- En-tête mobile ramené à une rangée (menu, logo, recherche, langue) au lieu de deux.
- Cibles de 44 px au toucher (`pointer: coarse`), `env(safe-area-inset-*)` conservé.
- Tiroir : fermé par Échap et par un clic au-dehors, focus rendu au bouton.

## 7. Quatre langues

| Sujet | Règle |
|---|---|
| Nouveaux textes d'interface | Clés dans `structure/ui-strings.json`, 4 langues dans la même tâche, lues par `t()` |
| Noms et descriptions courtes | Tables `groupLabels`, `categorySummaries`, `subjectSummaries` ; 62 descriptions de 90 caractères au plus, soit 248 textes (D5) |
| Noms de sujets manquants | Ajoutés pour `xml`, `kubernetes`, `serveurs-web`, `modeles-de-decision-structuree` |
| Pluriels | Deux clés, « un » et « autres », comme `graphLinkShownOne` ; français et portugais brésilien : 0 au singulier |
| Longueurs | Aucune hauteur ni largeur fixe sur un texte ; essai avec le plus long libellé de chaque langue |
| Images | Aucun texte incrusté : les mêmes fichiers partout |
| Accès clavier | « Ctrl + K » ou « ⌘ K » selon le système, sans mot à traduire |
| Contrôle | Test : mêmes clés dans les 4 tables, aucune valeur vide, aucune valeur `{n}` perdue |

Textes à créer : menu principal, accès rapides, compteurs, sommaire, position dans le parcours, copie du code, chapitre précédent et suivant, sujet sans chapitre, échec de chargement, aide du graphe, aller au contenu, ouvrir et fermer le menu.

## 8. Fichiers concernés

| Fichier | Action | Rôle dans la refonte |
|---|---|---|
| `index.html` | Modifier | Polices, feuilles, `theme-color`, icône d'onglet |
| `css/base.css`, `css/init.css` | Modifier | Jetons, polices, éléments de base, barres de défilement |
| `css/ornaments.css` | Créer | Liseré, séparateurs, en-tête illustré, texture |
| `css/layout.css` | Créer | Grille de page à trois colonnes |
| `css/index-list.css` | Créer | Grille et liste numérotée |
| `css/code.css` | Créer | Code dans le texte, blocs, coloration |
| `css/navbar.css`, `css/sidebar.css`, `css/reader.css` | Modifier | Barre haute, menu et arbre, lecteur |
| `css/content.css` | Modifier | Prose des chapitres, allégée |
| `css/charts.css`, `css/graph.css` | Modifier | Graphiques et graphe aux couleurs de la charte |
| `css/responsive.css` | Modifier | Points de rupture de la section 6 ; fichier en CRLF |
| `css/vendor/hljs-theme.css` | Supprimer | Remplacé par `css/code.css` |
| `js/category-identity.js` | Créer | Couleurs, icônes, groupes |
| `js/icons.js` | Créer | `createIcon()` |
| `js/page-parts.js` | Créer | Fil d'Ariane, liens, précédent-suivant, en-tête, échec ; sorti de `js/router.js` |
| `js/page-index.js` | Créer | Index d'accueil, de catégorie et de chapitres |
| `js/code-copy.js` | Créer | Bouton de copie |
| `js/router.js` | Modifier | Appelle les gabarits, titre d'onglet, échec de chargement |
| `js/nav.js` | Modifier | Barre haute et menu ; fichier en CRLF |
| `js/sidebar.js`, `js/search.js`, `js/lang.js` | Modifier | Menu, arbre, repère, sommaire ; Ctrl+K et flèches ; sélecteur |
| `js/reader-control.js`, `js/reader.js` | Modifier | Icônes ; `h1` lu, bouton de copie ignoré |
| `js/parser.js`, `js/frontmatter.js` | Modifier | Niveaux de titres ; champ `illustration` |
| `js/utils.js` | Modifier | Une réponse en échec lève une erreur au lieu d'être affichée |
| `js/graph-scene.js`, `graph-list.js`, `graph-page.js`, `graph-local.js`, `graph-controls.js`, `graph-view.js` | Modifier | Couleurs communes, affichage progressif, nom de la police |
| `structure/ui-strings.json` | Modifier | Textes, groupes, descriptions |
| `content*/acceuil.md` | Modifier selon D5 | Présentation |
| `assets/` (`fonts`, `icons`, `ornaments`, `illustrations`) | Créer | Ressources |
| `.github/workflows/pages.yml` | Modifier | Copier `assets/` : sans cela, le site publié n'a ni police ni image |
| `scripts/version-assets.js` | Modifier | Version ajoutée au sprite et au liseré |
| `scripts/capture-pages.mjs`, `scripts/prepare-illustration.py` | Créer | Captures de comparaison ; niveaux, recadrage, WebP |
| `icons/`, `manifest.json`, `scripts/generate-favicon.mjs`, `scripts/generate-pwa-icons.mjs` | Modifier | Livre ouvert à la place du losange |
| `README.md`, `DESIGN.md` | Modifier, créer | Section Design ; charte pour les prochains travaux |
| `tests/` | Ajouter | Section 12 |

## 9. Étapes et tâches

Chaque tâche se fait dans l'ordre test, code, contrôle, puis commit sur la branche de refonte (D10). « M » : moniteur. Les agents ne lancent ni git ni serveur public.

### Étape 0 : voir avant de coder

| Tâche | Fichiers | Critères vérifiables | Dépend de | Modèle, effort |
|---|---|---|---|---|
| 0.1 Planche d'essai jouable | Hors du dépôt | Vrai contenu (« Les pointeurs », Langages) ; variantes de D1, D2, D3, D4 et D9 ouvertes dans Chrome, à 1 586 et 390 px ; choix de Louis notés | Plan validé | opus, high |
| 0.2 Captures de référence | `scripts/capture-pages.mjs` | Une commande produit les 5 gabarits, en 4 langues, à 390, 768, 1 280, 1 586 et 2 560 px, dans un dossier donné hors du dépôt ; aucun paquet ajouté | Plan validé | sonnet, low |
| 0.3 Filet de tests | `tests/` ; empreinte hors du dépôt | Tests verts sur l'interface actuelle : ancres, anciens liens, curseur protégé. Empreinte du plan de lecture (nombre et genre des entrées) des 490 chapitres en 4 langues, à rejouer sur le même contenu ; non versionnée, car tout ajout de contenu la change | Corrections du graphe en cours finies | sonnet, high |

### Étape 1 : fondations

| Tâche | Fichiers | Critères vérifiables | Dépend de | Modèle, effort |
|---|---|---|---|---|
| 1.1 Jetons et polices | `css/base.css`, `css/init.css`, `index.html`, `assets/fonts/`, `pages.yml`, `js/graph-view.js` | Aucune requête vers Google ; jetons lus par le canevas en `#rrggbb` ; schéma en texte aligné au pixel ; copie de publication simulée complète | 0.1, 0.3 | sonnet, medium |
| 1.2 Table d'identité | `js/category-identity.js`, `js/graph-scene.js`, `js/graph-list.js`, `js/graph-page.js`, `js/graph-local.js`, `tests/` | 12 catégories et 50 sujets couverts ; chaque sujet dans un seul groupe ; couleurs du graphe global inchangées ; même couleur dans le bloc local ; les tests actuels des 3 couleurs locales sont réécrits, la règle ayant changé | 0.3 | sonnet, medium |
| 1.3 Icônes | `assets/icons/`, `js/icons.js`, `scripts/version-assets.js`, `tests/` | Chaque nom de la table existe dans le sprite ; licence présente ; adresse versionnée | 1.2 | sonnet, medium |
| 1.4 Ornements et fond | `css/ornaments.css`, `assets/ornaments/`, `css/content.css` | Quatre coins superposables par symétrie ; plus aucun `body::before` ; texture de 15 Ko au plus, posée sur `html` ; clic et sélection intacts sur le liseré | 1.1 | sonnet, medium |
| 1.5 Textes en 4 langues | `structure/ui-strings.json`, `tests/` | Test des clés vert ; descriptions de 90 caractères au plus ; relecture du français par Louis | D5, D6 | sonnet, medium pour le français ; 3 haiku, medium pour les traductions |

### Étape 2 : structure commune

| Tâche | Fichiers | Critères vérifiables | Dépend de | Modèle, effort |
|---|---|---|---|---|
| 2.1 Extraction sans effet visible | `js/router.js`, `js/page-parts.js` ; CRLF vers LF dans un commit à part | Captures identiques avant et après ; tests verts | 0.2, 0.3 | sonnet, medium |
| 2.2 Grille de page | `css/layout.css`, `css/responsive.css`, `js/nav.js`, `js/router.js` | `<main>` et lien d'accès au contenu ; liseré autour du seul contenu ; aucune largeur de 320 à 2 560 px ne déborde | 1.1, 1.4, 2.1 | opus, medium |
| 2.3 Barre haute | `js/nav.js`, `js/search.js`, `js/lang.js`, `css/navbar.css` | Ctrl+K ouvre la recherche depuis le texte d'un chapitre aussi ; flèches, Entrée et Échap dans les résultats ; rangée de catégories supprimée avec son code | 2.2, 1.3, 1.5 | sonnet, medium |
| 2.4 Menu, arbre et repère | `js/sidebar.js`, `css/sidebar.css` | Catégorie, sujet et chapitre actifs repérables ; points reliés ; vrais liens ; entrée active visible après un changement de chapitre | 2.3 | sonnet, high |
| 2.5 Fil d'Ariane, précédent, suivant | `js/page-parts.js`, `js/router.js`, `css/content.css` | Ctrl+clic ouvre un onglet ; passage à une autre section annoncé ; flèches et balayage inchangés | 2.4 | sonnet, medium |
| 2.6 Sommaire et lecteur | `js/sidebar.js`, `js/reader-control.js`, `css/reader.css` | Titre visible marqué dans le sommaire ; une rangée sur téléphone ; lecture, pause, reprise, vitesse et avance automatique essayées | 2.5 | sonnet, medium |

### Étape 3 : gabarits

| Tâche | Fichiers | Critères vérifiables | Dépend de | Modèle, effort |
|---|---|---|---|---|
| 3.1 Index | `js/page-index.js`, `css/index-list.css`, `tests/` | Nombres égaux à ceux de `struct.json` ; groupes, catégorie sans sujet, sujet vide et sujet inconnu testés | 2.2, 1.2, 1.3, 1.5 | sonnet, medium |
| 3.2 Accueil | `js/router.js`, `content*/acceuil.md` | Aucun nombre écrit dans le code ; « Explorer » mène à l'index ; lecteur accessible ; audio de l'accueil régénéré par M si le texte change | 3.1, 2.6 | sonnet, medium |
| 3.3 Catégories | `js/router.js`, `js/page-parts.js` | 12 pages relues ; plus aucun titre « Description » ; titre et icône à la couleur | 3.2 | sonnet, medium |
| 3.4 Sous-catégories | `js/router.js`, `js/page-parts.js` | C (31 chapitres), Renforcer l'authentification (1) et XML (0) corrects | 3.3 | sonnet, medium |
| 3.5 Prose des chapitres | `css/content.css`, `css/charts.css`, `js/parser.js`, `js/reader.js`, `js/frontmatter.js` | Un `h1`, niveaux sans saut ; empreinte du plan de lecture inchangée ; lignes de 68 caractères ; le plus long chapitre relu | 3.4 | opus, medium |
| 3.6 Blocs de code | `css/code.css`, `js/code-copy.js`, `js/router.js` | Texte copié égal à la source, tabulations et lignes vides comprises ; bouton non lu, non atteint par le curseur, atteint par Tab ; numéros de ligne non copiés, non lus, hors du curseur | 3.5 | sonnet, medium |
| 3.7 Graphe | `js/graph-page.js`, `js/graph-controls.js`, `js/graph-list.js`, `css/graph.css` | Critères du tableau de la section 5 ; tests du graphe verts ; clavier et toucher rejoués ; description sous chaque « Notion liée » (`structure/graph-desc-*.json`) | 2.2, 1.2, 1.5, corrections du graphe finies | sonnet, high |
| 3.8 Échec de chargement | `js/utils.js`, `js/router.js`, `js/page-parts.js` | Fichier bloqué : message et « Réessayer » dans le cadre, navigation utilisable | 3.6 | sonnet, medium |

### Étape 4 : illustrations de la V1

| Tâche | Fichiers | Critères vérifiables | Dépend de | Modèle, effort |
|---|---|---|---|---|
| 4.1 Lot 1, 2 images | Hors du dépôt | Contrôle d'image de la section 4 passé, accord de Louis | Quota Codex confirmé par Louis | M et Codex |
| 4.2 Préparation et pose | `scripts/prepare-illustration.py`, `assets/illustrations/`, `css/ornaments.css` | Poids sous les maximums ; aucun décalage de page ; page correcte image bloquée | 4.1, 3.4 | sonnet, medium |

### Étape 5 : contrôle et mise en ligne

| Tâche | Fichiers | Critères vérifiables | Dépend de | Modèle, effort |
|---|---|---|---|---|
| 5.1 Icônes du site et documentation | `icons/`, `manifest.json`, scripts d'icônes, `README.md`, `DESIGN.md` | Livre lisible à 16 px ; README sans allusion au passé | 3.7 | sonnet, medium |
| 5.2 Contrôle complet | Aucun | Liste de la section 12 jouée, chaque ligne avec sa preuve | 3.7, 3.8, 5.1, 4.2 si les images sont prêtes | `checker`, opus, high |
| 5.3 Rendu à Louis, puis fusion | Aucun | Onglets ouverts sur les 5 gabarits, essai sur iPhone, accord écrit, puis fusion et vérification du site publié | 5.2 | M et Louis |

## 10. Dépendances, V1 et reste

```text
0.1 choix ─────┬─> 1.1 ─> 1.4 ─┐
0.3 tests ─────┤               ├─> 2.2 ─> 2.3 ─> 2.4 ─> 2.5 ─> 2.6 ─┐
0.2 captures ──┴─> 2.1 ────────┘                                    │
1.2 ─> 1.3 ────┬─> 3.1 ─────────────────────────────────────────────┴─> 3.2 ─> 3.3 ─> 3.4 ─> 3.5 ─> 3.6 ─> 3.8
1.5 textes ────┘─> 3.7 (après 2.2)
Codex ─> 4.1 ─> 4.2 (après 3.4)            3.7, 3.8 ─> 5.1 ─> 5.2 ─> 5.3
```

- En parallèle : 1.1, 1.2 et 1.5 ; puis 3.7 à côté de 2.3 à 3.6. Jamais deux agents sur `js/router.js`, `js/sidebar.js` ou `structure/ui-strings.json` : c'est la raison des chaînes 2.3 à 2.6 et 3.2 à 3.8. Une clé de texte ajoutée après 1.5 passe par le moniteur.
- Verrou : rien ne démarre sur `graph-*`, `router`, `sidebar`, `parser` et les textes avant la fin des corrections du graphe en cours.

**V1 présentable** : étapes 0 à 5 ci-dessus, 27 tâches, 2 images.

**Reste (pré-mortem)**, à décider après la V1 :

| Point | Pourquoi plus tard |
|---|---|
| Lots 2, 3 et 4 : 7 images | La V1 se lit sans elles ; quota Codex |
| Noms de catégories reliés aux nuages du graphe par un trait | Placement délicat dans le canevas, sans effet sur l'usage |
| Illustrations et schémas propres à certains chapitres | Au cas par cas, le champ existe dès la V1 |
| Page hors connexion (service worker) | Site de lecture ; l'échec en cours de visite est traité en V1 |
| « Derniers chapitres », « Parcours d'apprentissage », « Aide », « Préférences » | Décision de Louis du 25/12/2026 |
| Thème clair, impression | Non demandés |
| Recherche dans le texte des chapitres | Hors refonte |
| Essais extrêmes : zoom à 400 %, écriture de droite à gauche, vieux navigateurs | Cas rares |

## 11. Risques

| Risque | Effet | Parade |
|---|---|---|
| Le DOM d'un chapitre change et l'audio ne correspond plus | Lecture muette ou voix du navigateur, en 4 langues | Empreinte du plan de lecture (0.3), rejouée après 3.5 et 3.6 ; aucun élément ajouté par le parseur |
| `assets/` oublié dans `pages.yml` | Site en ligne sans police, icône ni liseré, alors que tout va bien en local | Test : chaque dossier cité par le site figure dans la copie de publication |
| Schémas en texte décalés par la nouvelle police | 821 blocs illisibles | Police complète, comparaison de captures sur un schéma à filets |
| Conflits avec les agents actifs et les ajouts de contenu | Travail perdu | Verrou de la section 10, branche mise à jour depuis `main` avant chaque étape |
| Une fusion partielle publie un site à moitié refait | Visible de tous : chaque envoi sur `main` déploie | Branche unique jusqu'à la V1 (D10) |
| `border-image` rendu autrement par Safari ou Firefox | Coins absents ou flous | Essai Firefox en 1.4, iPhone de Louis en 5.3 ; la `border` dorée reste visible ; repli par quatre fonds |
| Curseur, Ctrl+K, copie et flèches se gênent | Fonction protégée cassée | Matrice d'interactions de la section 12 |
| Images générées de styles différents, ou avec de faux caractères | Identité affaiblie | Charte, première image jointe, contrôle à 200 % |
| Quota Codex épuisé | Images en retard | La V1 fonctionne sans image |
| Fins de ligne CRLF réécrites | Diff illisible | Conversion isolée en 2.1 |
| Descriptions courtes inexactes | Contenu faux sur 62 entrées | Écrites depuis la page du sujet, relues par Louis avant traduction |

## 12. Tests, comparaison visuelle, restrictions et secours

### Tests automatiques ajoutés

| Test | Vérifie |
|---|---|
| Identité | Table complète, groupes sans doublon ni oubli, icônes existantes, contraste d'au moins 3 pour 1 |
| Textes | Mêmes clés et mêmes `{marqueurs}` dans les 4 langues, longueur des descriptions |
| Index | Nombres, groupes, catégorie sans sujet, sujet vide, sujet inconnu |
| Parseur | Un `h1`, niveaux sans saut, ancres inchangées |
| Lecture | Titre `h1` lu, bouton de copie ignoré ; l'empreinte de 0.3 se compare à part, avant et après |
| Liens | Adresses actuelles et anciennes, `href` relatifs (site servi sous `/Devpedia/`) |
| Copie | Texte exact, dernière fin de ligne, refus du presse-papiers |
| Publication | Dossiers copiés, adresses versionnées |

### Comparaison visuelle

1. `scripts/capture-pages.mjs` avant, puis après chaque tâche visible.
2. À 1 586 x 1 002, taille des maquettes : capture et maquette côte à côte, par gabarit ; écarts listés, puis acceptés ou corrigés.
3. Liseré : les quatre coins découpés de chaque gabarit, comparés après symétrie.
4. Le moniteur ouvre chaque gabarit dans Chrome, son coupé, avant tout commit d'interface.

### Matrice d'interactions à jouer à la main

| Geste | Dans le texte | Dans un champ | Sur un bouton de copie | Dans le graphe |
|---|---|---|---|---|
| Flèches gauche et droite | Déplacent le curseur | Déplacent le curseur | Changent de chapitre | Déplacent le graphe |
| Ctrl+K | Ouvre la recherche | Ouvre la recherche | Ouvre la recherche | Ouvre la recherche |
| Clic, glisser | Place le curseur, sélectionne | Normal | Copie | Choisit, déplace |
| Frappe, collage | Rien ne change | Normal | Sans effet | Raccourcis du graphe |
| Balayage | Change de chapitre | Sans effet | Change de chapitre | Déplace le graphe |

### Où se font les essais

| Environnement | Statut au 25/12/2026 |
|---|---|
| Chrome 159, cette machine | Disponible ; seul le liseré y a été essayé |
| Firefox 162, cette machine | Disponible ; la version installée ne lit pas `/tmp`, passer par un serveur local et un profil placé ailleurs |
| Safari sur ordinateur | Indisponible ici, à réaliser |
| iPhone de Louis, iOS 16.7 | À réaliser par Louis en 5.3 : liseré, texture, audio écran verrouillé, balayage |
| Tablette réelle, Android réel | À réaliser ; émulation seulement ici |

### Restrictions et secours

Types : interface web et contenu rédigé.

| Famille | État attendu | Constat |
|---|---|---|
| Ne doit pas apparaître | Aucune barre de défilement horizontale de page | 320, 390, 768, 1 280 et 2 560 px, puis texte à 200 % : `scrollWidth` au plus égal à `clientWidth` |
| Ne doit pas apparaître | Aucun défilement détourné, Ctrl+F trouve tout | Molette, clavier et toucher ; recherche d'un mot de fin de chapitre |
| Ne doit pas apparaître | Aucune erreur en console ni réponse 4xx | Parcours des 5 gabarits, hors audio non encore généré |
| Ne doit pas apparaître | Aucun appel à un service de polices | Onglet réseau : seuls le site et l'audio |
| Ne doit pas apparaître | Aucun nombre, chapitre ou fonction inventé par les maquettes | Recherche de « 490 », « 168 », « Aide », « Préférences » dans `js/` : zéro |
| Ne doit pas apparaître | Aucun texte dans une image | Images à 200 % : aucun signe lisible |
| Ne doit pas apparaître | Aucun liseré autour d'une barre latérale, du sommaire ou du lecteur | Captures des 5 gabarits |
| Ne doit pas apparaître | Aucun néon, verre dépoli, halo ni dégradé violet | `grep -nE 'backdrop-filter\|text-shadow' css/*.css` : zéro ; relecture des captures |
| Cas particuliers | Sujet sans chapitre, catégorie sans sujet | XML et Tests : un texte ou une liste, jamais un bloc vide |
| Cas particuliers | Contenus extrêmes | Titre de 122 caractères, 31 chapitres, code de 154 caractères, tableau de 6 colonnes, à 320 px |
| Cas particuliers | Clavier seul, mouvement réduit | Parcours complet, focus visible ; aucun déplacement animé, défilement vers une ancre compris |
| Cas particuliers | Page absente d'une langue | L'avis actuel s'affiche dans le nouveau style |
| Cas particuliers | Contraste forcé de Windows | Émulation `forced-colors` : cadre, focus et boutons visibles |
| Secours | Contenu ou structure injoignable (GitHub Pages) | Fichier bloqué : message, bouton « Réessayer », menu utilisable ; structure bloquée au démarrage : même message |
| Secours | Audio injoignable (`raw.githubusercontent.com`) | Adresse bloquée : comportement actuel conservé, texte lisible |
| Secours | Image, sprite ou police en échec | Chacun bloqué tour à tour : aucune zone vide, tout bouton garde un nom |
| Secours | Données ou code du graphe injoignables | Message et « Réessayer » actuels conservés |
| Écartée de la V1 | Rechargement complet hors connexion | Demande un service worker ; notée dans le reste |

Seuils : LCP de 2,5 s, INP de 200 ms et CLS de 0,1 au plus sur téléphone bridé ; deux fichiers de police au plus au premier écran ; image d'accueil de 150 Ko au plus.

## 13. Décisions qui restent à Louis

Plan validé par Louis le 25/12/2026, recommandations comprises, sauf D8 : précédent et suivant du haut gardés sur ordinateur, retirés sur téléphone (avis de Codex).

D1 à D4 et D9 se tranchent sur la planche d'essai (0.1), pas sur ce texte.

Choix de Louis sur la planche (25/12/2026), qui priment sur les recommandations et les tâches :
- Ajouts du 26/12/2026 : numéros de ligne des blocs de code (tâche 3.6) et description sous chaque « Notion liée » (tâche 3.7).
- Police : Source Serif 4 partout (D1 : A).
- Recherche et langue : dans la barre gauche (D2 : C) ; la tâche 2.3 change en conséquence.
- Barre gauche : les 12 catégories, la branche active ouverte (D3 : A).
- Repère à points : dans la barre gauche (D4 : A). Un aiguillage en S, de taille fixe (comme un changement de voie), relie la ligne parente au point courant (sous-section ou chapitre) ; sur le premier point, il n'empiète pas sur le titre parent. Un S à chaque niveau (catégorie vers sous-section, puis sous-section vers chapitre). Mesures de la planche : 22 x 22 px, tracé SVG `M1 0C1 11 21 11 21 22`, trait de 2 px ; listes décalées d'autant et place réservée au-dessus du premier point. Les lignes restent sinon séparées.
- Tableaux : colonnes centrées sauf la première (D9 : B) ; sur téléphone, une fiche par ligne, étiquettes à gauche (bandeau de titre, nom de colonne à côté de la valeur).

| N° | Question | Réponses possibles | Recommandation |
|---|---|---|---|
| D1 | Quelles polices ? | A : Source Serif 4 partout. B : Source Serif 4 en titres, Source Sans 3 en texte. C : Literata partout | A : c'est le rendu des maquettes 3 et 4, avec une seule famille à charger |
| D2 | Où vont la recherche et la langue ? | A : fine barre au-dessus du liseré, recherche dans la présentation à l'accueil. B : dans le liseré, comme la maquette 2. C : dans la barre gauche | A : le liseré n'entoure que le contenu et la place ne change pas d'une page à l'autre |
| D3 | Que montre la barre gauche ? | A : menu seul sur l'accueil et le graphe ; ailleurs, les 12 catégories avec la branche active ouverte. B : branche active seule, comme les maquettes 3 et 4. C : arbre complet partout | A : pas de doublon avec l'index, et on change de catégorie en un clic |
| D4 | Où va le repère à points reliés ? | A : dans l'arbre de gauche, sur les sujets et les chapitres. B : à droite sur la page du sujet, comme la maquette 3 | A : B afficherait deux fois les mêmes 31 chapitres sur la page du C |
| D5 | Quels textes à l'accueil et sous chaque nom ? | A : 62 descriptions courtes nouvelles, présentation tirée du texte actuel, liste « Ce que couvre le site » retirée. B : phrases de la maquette. C : noms seuls, texte actuel gardé sous l'index | A : la maquette promet « du débutant à l'expert », formule publicitaire que la demande écarte |
| D6 | Les groupes de la section 4 conviennent-ils ? | A : tels quels. B : avec tes changements de noms ou de rangement | A, dont « Ligne de commande » au lieu de « Systèmes et interfaces » |
| D7 | Où mène « Explorer les connaissances » ? | A : à l'index de l'accueil. B : à une nouvelle page | A : même contenu, aucune adresse nouvelle |
| D8 | Que deviennent « Retour » et les boutons précédent-suivant du haut ? | A : retirés ; restent le fil d'Ariane, le bas de page, les flèches et le balayage. B : gardés | A : conforme aux maquettes, et le texte remonte d'environ 150 px sur téléphone |
| D9 | Comment présenter les tableaux de chapitre ? | A : texte aligné à gauche, défilement dans le tableau s'il déborde. B : ta règle habituelle, colonnes centrées sauf la première. C : une fiche par ligne sur téléphone | A : les cellules contiennent des phrases ; demande ton accord, car elle déroge à tes règles sur l'alignement et sur les barres de défilement |
| D10 | Comment publier ? | A : branche `refonte-graphique`, une seule fusion après ton accord. B : fusion étape par étape | A : chaque envoi sur `main` met le site en ligne |
| D11 | Et si Codex n'est pas disponible à la fin de la V1 ? | A : publier sans image, les poser ensuite. B : attendre les 2 images | A, si le rendu sans image te convient en 5.3 |
| D12 | `Devpedia-maquettes.png` (11 Mo) entre-t-il dans le dépôt public ? | A : non, gardé en local et ignoré par git. B : oui | A |

## 14. Couverture de la demande

| Section | Demande | Couverte par |
|---|---|---|
| 3 | Fond bleu nuit et pétrole, texte ivoire, turquoise, doré | 1.1 |
| 3 | Couleurs des catégories et sous-catégories | 1.2 |
| 3 | Texture discrète | 1.4 |
| 3 | Palette centralisée en variables | 1.1 |
| 3 | Logo bicolore et livre ouvert, identique partout | 1.3, 2.4, 5.1 |
| 3 | Titres à empattements, texte confortable, chasse fixe, hiérarchie | 0.1, 1.1, 3.5 |
| 4 | Aucun rendu générique (néon, verre, cartes, badges, promotion) | 1.4, 1.5, 3.1, 5.2 |
| 5 | Liseré unique : trait, quatre coins, épaisseur, couleur, marges | 1.4 |
| 5 | Autour du seul contenu, sans barres, sommaire ni lecteur | 2.2 |
| 5 | Composant commun, adapté aux petits écrans | 1.4, 2.2 |
| 6 | Filets dorés : sommaires, listes, groupes, accueil, chapitres | 1.4, 2.6, 3.1, 3.2, 3.4, 3.5 |
| 6 | Segment doré épais au début | 1.4 |
| 7 | Couleur et symbole par catégorie, sur l'accueil, la navigation et le graphe | 1.2, 1.3, 2.4, 3.2, 3.7 |
| 7 | Association centralisée | 1.2 |
| 7 | Sous-catégories distinctes, couleurs des technologies | 1.2, 1.3, 3.3 |
| 7 | Couleur parente visible | 2.4, 2.5, 3.3, 3.4 |
| 8 | Style gravé, livres et informatique | 4.1 |
| 8 | Images de catégorie et de sujet réutilisables, propre à un chapitre en option | 3.5, 4.2, lots 2 à 4 |
| 8 | Aucun texte incrusté, légendes traduisibles, mêmes images partout | 4.1, 4.2 |
| 8 | Aucune capture en arrière-plan | 1.4, 4.1 |
| 9 | Présentation, image, recherche, accès rapides | 3.2, 4.2, 2.3 |
| 9 | Index des catégories, icônes colorées, filets, liseré | 3.1, 3.2 |
| 9 | Nombres calculés, rien d'écrit en dur | 3.1, 3.2 |
| 10 | Fil d'Ariane, titre et icône colorés, introduction, image, compteur | 2.5, 3.3, 4.2 |
| 10 | Sujets organisés et distincts, filets, liseré | 3.1, 3.3 |
| 10 | Arborescence inchangée | 1.2 |
| 10 | Catégories sans sous-catégorie | 3.1, 3.3 |
| 11 | Fil d'Ariane, introduction, image, Markdown existant | 2.5, 3.4, 4.2 |
| 11 | Sommaire à filets dorés, précédent et suivant, liseré central | 3.1, 3.4, 2.5, 2.2 |
| 11 | Repère vertical, position et non progression | 0.1, 2.4 |
| 12 | Largeur, interligne, espacements, hiérarchie, distinction des blocs | 3.5 |
| 12 | Sommaire lisible, fond jamais gênant | 2.6, 1.4 |
| 12 | Code dans le texte | 3.6 |
| 12 | Blocs : fond, bordure, couleurs, défilement, copie exacte | 3.6 |
| 12 | Curseur : clic, flèches, sélection, lecture seule | 0.3, 3.6, 5.2 |
| 12 | Interactions avec raccourcis, code, recherche, navigation | 2.3, 3.6, 5.2 |
| 12 | Sommaire droit, lecteur, liens, précédent-suivant | 2.5, 2.6 |
| 12 | Notions liées et graphe local | 1.2, 3.7 |
| 13 | Graphe au large, recherche toujours visible | 3.7 |
| 13 | Filtres et légende réunis, liste repliée, profondeur à la demande | 3.7 |
| 13 | Zoom et recentrage dans un coin, couleurs cohérentes, sans doublon | 3.7, 1.2 |
| 13 | Données, clavier, toucher, dessin dynamique conservés | 3.7, 5.2 |
| 14 | Menu, navigation latérale, fil d'Ariane, recherche, langue | 2.3, 2.4, 2.5 |
| 14 | Sommaires, précédent-suivant, lecteur | 2.5, 2.6 |
| 14 | Pas de doublon ; catégorie, sujet, chapitre et suite identifiables | 2.3, 2.4, 2.5 |
| 14 | Données réelles, rien de fictif | 3.1, 5.2 |
| 15 | Grand écran, portable, tablette dans les deux sens, téléphone | 2.2, 5.2 |
| 15 | Colonnes, images, navigation, sommaire, lecteur, liseré | 2.2, 2.4, 2.6, 3.1, 4.2 |
| 15 | Code, tableaux, graphe | 3.5, 3.6, 3.7 |
| 15 | Panneaux repliables, aucun débordement | 2.2, 2.6, 5.2 |
| 16 | Quatre langues, textes dans le système existant | 1.5 |
| 16 | Variations de longueur, aucun français en dur | 1.5, 5.2 |
| 17 | Source unique, sans répétition, responsabilités séparées | 1.2, 2.1, 3.1 |
| 17 | Mécanismes communs : liseré, filets, palettes, icônes, en-têtes, index, blocs techniques | 1.1 à 1.4, 3.1, 3.6, 4.2 |
| 17 | Accessibilité, performance | 2.2, 2.3, 3.5, 5.2 |
| 17 | Ornements sans effet sur la souris ni la sélection | 1.4 |
| 17 | Poids limité, chargement différé | 4.2, 1.1 |
| 18 | Cinq gabarits, coins du liseré, fidélité, couleurs | 0.2, 1.4, 5.2 |
| 18 | Langues, recherche, parseur, clavier et curseur | 0.3, 1.5, 2.3, 5.2 |
| 18 | Copie, audio, liens actuels et anciens, graphes | 0.3, 3.6, 3.7, 5.2 |
| 18 | Responsive, contrastes, performances, GitHub Pages | 1.1, 2.2, 5.2, 5.3 |
| 18 | Message clair quand un fichier manque (ajout de ce plan) | 3.8 |
| 18 | Tests existants joués, tests ajoutés | Toutes, section 12 |
| 18 | Chrome, Firefox, Safari ; essais faits et restant à faire distingués | 5.2, 5.3, section 12 |
