---
order: 4
---

# Le positionnement (position, z-index)

La propriété `position` change fondamentalement la façon dont un élément est placé sur la page : au-delà du flux normal (chaque élément l'un après l'autre) que gèrent déjà [Flexbox](/?c=langages-de-balisage&s=css&p=flexbox) et [Grid](/?c=langages-de-balisage&s=css&p=grid).

## `static` : le comportement par défaut

```css
div {
    position: static;   /* valeur par défaut : suit le flux normal du document */
}
```

Un élément `static` ignore totalement `top`/`left`/`right`/`bottom` : ces propriétés n'ont d'effet que sur les autres valeurs de `position`.

## `relative` : décalé par rapport à sa position d'origine

```css
div {
    position: relative;
    top: 10px;   /* décalé de 10px vers le BAS par rapport à sa position normale */
    left: 20px;  /* décalé de 20px vers la DROITE */
}
```

> **Note :** l'élément garde son emplacement d'origine **réservé** dans le flux (les autres éléments ne bougent pas pour compenser) ; seul son affichage visuel est décalé. `position: relative` sert aussi très souvent à une seconde chose : définir un point de référence pour un enfant en `position: absolute` (voir plus bas).

## `absolute` : positionné par rapport à un ancêtre positionné

```css
.conteneur {
    position: relative;   /* devient le point de référence */
}
.badge {
    position: absolute;
    top: 0;
    right: 0;                /* positionné dans le coin supérieur droit DE .conteneur */
}
```

Un élément `absolute` est retiré du flux normal (les autres éléments se comportent comme s'il n'existait plus), et positionné par rapport à son ancêtre positionné le plus proche (`relative`, `absolute`, `fixed` ou `sticky`) ; s'il n'y en a aucun, par rapport au **bloc conteneur initial** : un rectangle de la taille de la fenêtre, placé tout en haut de la page, qui défile avec elle.

> **Note (piège classique) :** un `.badge { position: absolute; }` sans **aucun** ancêtre positionné se positionne par rapport au bloc conteneur initial, pas à son conteneur visuel apparent : c'est pour ça que `.conteneur { position: relative; }` accompagne presque systématiquement un enfant en `absolute`, même sans aucun décalage (`top`/`left`) sur le conteneur lui-même.

### La taille et la place d'un élément `absolute`

```css
.cadre {
    position: relative;   /* point de référence */
    width: 400px;         /* largeur du cadre */
    height: 200px;        /* hauteur du cadre */
}
.zone {
    position: absolute;   /* placée par rapport à .cadre, son parent */
    top: 10%;             /* 10 % de la hauteur du cadre : 20 px */
    left: 25%;            /* 25 % de la largeur du cadre : 100 px */
    width: 50%;           /* 200 px */
    height: 50%;          /* 100 px */
}
```

Les pourcentages mesurent une fraction du parent positionné, pas de la page. L'unité `vh` (un centième de la hauteur de la fenêtre, voir [les unités CSS](/?c=langages&s=css&p=unites-et-fonctions-de-taille)) ignore le parent.

| Écriture sur un élément `absolute` | Référence ou résultat |
|---|---|
| `height: 50%` | La moitié de la hauteur du parent positionné : 100 px ici |
| `height: 50vh` | La moitié de la hauteur de la fenêtre : 300 px dans une fenêtre de 600 px de haut, quel que soit le parent |
| `width: auto` (valeur par défaut), élément vide | Largeur 0 : l'élément est invisible, même avec une couleur de fond |
| `width: auto`, élément avec du texte | La largeur de son texte |
| `width: auto` avec `left: 0` et `right: 0` | L'élément s'étire sur toute la largeur du parent |

Une hauteur automatique suit la même logique : un élément vide sans `height`, ni `top` et `bottom` posés ensemble, mesure 0 de haut.

### Couvrir un conteneur d'une couche semi-transparente

```css
.conteneur {
    position: relative;                  /* référence des deux enfants */
    height: 200px;                       /* hauteur à couvrir */
}
.voile {
    position: absolute;                  /* sort du flux */
    top: 0;                              /* part du haut */
    left: 0;                             /* et de la gauche */
    width: 100%;                         /* toute la largeur */
    height: 100%;                        /* toute la hauteur */
    background: rgba(0, 0, 0, 0.5);      /* noir à moitié transparent */
}
.banniere {
    position: absolute;                  /* positionnée elle aussi */
    top: 50px;                           /* placée dans le conteneur */
    left: 50px;
    background: white;                   /* fond opaque */
}
```

`rgba()` donne une couleur par ses quantités de rouge, de vert et de bleu, puis son opacité, de 0 (invisible) à 1 (opaque).

```javascript
const conteneur = document.querySelector(".conteneur");  // l'élément à couvrir
const voile = document.createElement("div");             // la couche sombre
const banniere = document.createElement("div");          // le message
voile.className = "voile";                               // applique la règle .voile
banniere.className = "banniere";                         // applique la règle .banniere
banniere.textContent = "Fin";                            // texte du message
conteneur.appendChild(voile);                            // ajouté en premier : dessous
conteneur.appendChild(banniere);                         // ajouté ensuite : devant
```

Sans `z-index`, entre deux éléments positionnés frères, celui qui vient après dans la page passe devant. La bannière, ajoutée après le voile avec [`appendChild`](/?c=langages&s=javascript&p=dom-et-evenements), reste donc lisible.

### Deux effets pour détacher un texte

| Propriété | Effet |
|---|---|
| [`filter: brightness(0.5)`](https://developer.mozilla.org/en-US/docs/Web/CSS/filter-function/brightness) | Assombrit l'élément **et tout son contenu** (0 : noir ; 1 : inchangé) |
| [`-webkit-text-stroke: 2px black`](https://developer.mozilla.org/en-US/docs/Web/CSS/-webkit-text-stroke) | Trace un contour autour des lettres : épaisseur, puis couleur |

Le préfixe `-webkit-` vient du moteur d'affichage qui a introduit la propriété : il fait partie de son nom. Le contour est centré sur le bord des lettres : la moitié de son épaisseur recouvre l'intérieur, et un contour trop épais mange la lettre.

```css
.titre {
    -webkit-text-stroke: 2px black;   /* contour noir de 2 px */
    color: white;                     /* remplissage des lettres */
}
.fond-attenue {
    filter: brightness(0.5);          /* le bloc et ses enfants, deux fois plus sombres */
}
```

## `fixed` : positionné par rapport à la fenêtre, immobile au scroll

```css
.bandeau-cookies {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
}
```

Reste à la même position visuelle **même en faisant défiler la page**, utilisé pour un menu toujours visible, un bandeau de notification, etc. Positionné par rapport à la fenêtre du navigateur (*viewport*), pas par rapport à un ancêtre.

## `sticky` : un hybride entre `relative` et `fixed`

```css
.entete-tableau {
    position: sticky;
    top: 0;
}
```

Se comporte comme `relative` tant que l'élément est visible dans son emplacement normal, puis devient `fixed` (collé au bord précisé, ici `top: 0`) dès que le défilement l'amènerait à en sortir, utilisé typiquement pour un en-tête de tableau qui reste visible pendant le défilement du contenu.

### Un habillage courant pour un élément `sticky` : `backdrop-filter`

Un élément `sticky` (ou `fixed`) semi-transparent reste posé au-dessus d'un contenu qui continue de défiler dessous ; `backdrop-filter: blur(...)` applique un flou à ce contenu **derrière** l'élément (jamais à l'élément lui-même, contrairement à `filter: blur(...)`) :

```css
.pied-de-formulaire {
    position: sticky;
    bottom: 0;
    background-color: rgba(255, 255, 255, 0.7);   /* semi-transparent */
    /* floute ce qui défile DERRIÈRE, pas le pied lui-même */
    backdrop-filter: blur(8px);
}
```

Le résultat (dit *glassmorphism*) laisse deviner le contenu qui défile dessous, tout en gardant le texte du pied de formulaire lisible par-dessus.

## `z-index` : gérer la superposition

```css
.modale {
    position: absolute;
    z-index: 100;    /* affiché AU-DESSUS des éléments avec un z-index plus faible */
}
.overlay {
    position: fixed;
    z-index: 50;
}
```

> **Note :** `z-index` n'a d'effet que sur un élément **déjà positionné** (`relative`, `absolute`, `fixed` ou `sticky`) : sur un élément `static`, `z-index` est purement et simplement ignoré. Une valeur de `z-index` plus élevée s'affiche par-dessus une valeur plus faible, mais uniquement en comparaison d'éléments qui partagent le même "contexte d'empilement" (un groupe d'éléments comparés entre eux pour la superposition ; un élément positionné avec un `z-index`, une opacité inférieure à 1, ou une transformation crée un nouveau contexte pour ses propres enfants : leurs `z-index` s'y comparent entre eux, jamais directement à ceux de l'extérieur) ; un détail qui explique certains cas où un `z-index` très élevé ne suffit pas à passer au-dessus d'un élément apparemment moins prioritaire.

## Un ancêtre avec `transform`/`filter` redéfinit aussi la référence d'un `fixed`

La note sur `z-index` ci-dessus mentionne qu'un ancêtre avec `transform` (ou `filter`/`will-change`) crée un nouveau contexte d'empilement. Ce même ancêtre a un second effet, indépendant du premier : il devient aussi le point de référence géométrique (*containing block*) de ses descendants en `position: fixed`, qui cessent alors de se positionner par rapport à la fenêtre.

```css
.ancetre-anime {
    transform: translateX(0);   /* meme un transform "neutre" declenche cet effet */
}
.menu {
    position: fixed;
    top: 0;
    right: 0;   /* attendu : coin superieur droit de la FENETRE... */
    /* ...mais devient le coin superieur droit de .ancetre-anime, pas de la fenetre */
}
```

> **Piège :** oublier que `transform`/`filter`/`will-change` sur un ancêtre casse le positionnement `fixed` habituel d'un descendant, en le rattachant à cet ancêtre plutôt qu'à la fenêtre : un effet distinct du changement de contexte d'empilement déjà vu plus haut, qui touche la même propriété CSS mais pour une raison différente.
>
> **Bonne pratique :** si un menu/panneau `fixed` doit rester positionné par rapport à la fenêtre malgré un ancêtre animé, le réparenter directement sous `<body>` (en JavaScript, ou en le déclarant à cet endroit dans le HTML) plutôt que de le laisser sous l'ancêtre concerné.

## Les pièges

| Piège | Pourquoi c'est un problème | À faire |
|---|---|---|
| Un `absolute` sans ancêtre `relative` | Il se positionne par rapport au bloc conteneur initial (taille de la fenêtre), pas au conteneur visuel attendu | Poser `position: relative` sur le conteneur |
| `z-index` sur un élément `static` | Il est ignoré | Positionner l'élément |
| Un ancêtre en `transform`/`filter` | Il casse le positionnement `fixed` habituel d'un descendant | Placer le descendant sous `<body>` |
| Un élément `absolute` vide en `width: auto` | Sa taille est nulle : rien ne s'affiche | Donner `width` et `height` |
| Croire qu'un pourcentage mesure la page | Il mesure une fraction du parent positionné | `vh` pour suivre la fenêtre |
| `filter: brightness` sur un conteneur pour n'assombrir que son fond | Le contenu s'assombrit aussi | Ajouter une couche `rgba` sous le contenu |

## Bonnes pratiques

| Bonne pratique | Pourquoi |
|---|---|
| Toujours poser `position: relative` sur le conteneur d'un enfant en `absolute`, même sans décalage propre à ce conteneur | La référence est explicite |
| Réparenter sous `<body>` un panneau `fixed` malgré un ancêtre animé | Il reste relatif à la fenêtre |
| Ajouter le voile avant la bannière qu'il ne doit pas couvrir | L'ordre dans la page suffit, sans `z-index` |

## Ce qu'il faut retenir

| | |
|---|---|
| **À retenir** | `position` change comment un élément est placé : `static` (défaut, flux normal), `relative` (décalé, place réservée), `absolute` (retiré du flux, relatif à un ancêtre positionné), `fixed` (relatif à la fenêtre), `sticky` (hybride relative/fixed). `z-index` gère la superposition, mais seulement entre éléments positionnés. Les pourcentages d'un `absolute` suivent son parent positionné, `vh` suit la fenêtre. |
| **Outils utilisables** | `position`, `top`/`right`/`bottom`/`left`, `z-index`, `backdrop-filter: blur()` pour un élément `sticky`/`fixed` semi-transparent, `rgba()`, `filter: brightness()`, `-webkit-text-stroke`. |
