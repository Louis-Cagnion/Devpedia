---
order: 14
---

# Contact entre deux cercles, puis entre un disque et un rectangle

Dans un jeu ou une simulation, il faut souvent répondre à la question « ces deux objets se touchent-ils ? » : une balle contre une autre balle, un personnage rond contre un mur. Ce chapitre répond pour deux **cercles**, puis pour un **disque** et un **rectangle**, avec quelques additions et multiplications.

## Le vocabulaire des formes et des nombres

Les exemples utilisent le langage Python et ses [fonctions](/?c=langages&s=python&p=fonctions) (des blocs de code nommés, qui reçoivent des valeurs et en rendent une).

| Terme | Sens |
|---|---|
| Coordonnées `(x, y)` | Les deux nombres qui repèrent un point : `x` en largeur, `y` en hauteur. À l'écran, `y` augmente vers le **bas** |
| Pixel (`px`) | Le plus petit point d'un écran, pris ici comme unité de longueur |
| Cercle | Tous les points situés à la même distance d'un point, le **centre** |
| Disque | Le cercle et tout son intérieur |
| Rayon | La distance entre le centre et le bord ; le **diamètre** vaut deux rayons |
| Rectangle | Une figure à quatre côtés et quatre angles droits ; ses côtés sont ici horizontaux et verticaux |
| Carré d'un nombre | Le nombre multiplié par lui-même : le carré de 3 vaut `3 * 3 = 9` |
| Racine carrée | L'opération inverse, pour un résultat positif : la racine carrée de 9 vaut 3 (`math.sqrt` en Python) |
| Distance entre deux points | La longueur du segment (le trait droit) qui les relie |

## La distance entre deux centres

Appelons `dx` l'écart horizontal entre les deux centres (la différence de leurs `x`) et `dy` l'écart vertical (la différence de leurs `y`). Ces deux écarts forment les côtés de l'angle droit d'un **triangle rectangle** (un triangle qui possède un angle droit). Le troisième côté, l'**hypoténuse**, relie directement les deux centres.

```
  centre A o---------------+
              \     dx     |
                 \         |
                    \      | dy
                   d   \   |
                          \|
                           o centre B
```

Le **théorème de Pythagore** dit que le carré de l'hypoténuse est égal à la somme des carrés des deux autres côtés : `d * d = dx * dx + dy * dy`. La distance est donc la racine carrée de cette somme. C'est aussi la **norme** (la longueur) du [vecteur](/?c=fondamentaux&s=mathematiques&p=vecteurs-et-produit-scalaire) `(dx, dy)`, la flèche qui va d'un centre à l'autre.

## Quand deux cercles se touchent

Deux disques se touchent quand la distance entre leurs centres ne dépasse pas la somme de leurs rayons.

| Comparaison entre `d` et `ar + br` | Situation |
|---|---|
| `d` plus grand | Les deux disques sont séparés par du vide |
| `d` égal | Ils se touchent en un seul point (compté ici comme un contact) |
| `d` plus petit | Ils se recouvrent |

Un petit disque entièrement contenu dans un grand est donc lui aussi en contact avec lui.

Le programme suivant calcule la distance, puis compare. `True` signifie « vrai » et `False` « faux » ; l'opérateur `<=` signifie « inférieur ou égal ».

```python
import math  # le module (fichier d'outils) des fonctions mathématiques


def distance(ax, ay, bx, by):  # centre a (ax, ay), centre b (bx, by)
    dx = bx - ax               # écart horizontal entre les centres
    dy = by - ay               # écart vertical entre les centres
    return math.sqrt(dx * dx + dy * dy)  # racine de la somme des carrés


def cercles_se_touchent(ax, ay, ar, bx, by, br):  # ar et br : les rayons
    return distance(ax, ay, bx, by) <= ar + br    # True ou False


print(distance(0, 0, 30, 40))                     # écarts de 30 et 40
print(cercles_se_touchent(0, 0, 24, 30, 40, 24))  # 50 contre 48
print(cercles_se_touchent(0, 0, 24, 28, 35, 24))  # environ 44,8 contre 48
```

Sortie :

```
50.0
False
True
```

### Se passer de la racine carrée

Quand les deux nombres comparés sont positifs ou nuls, comparer leurs carrés donne la même réponse que les comparer eux-mêmes. `d <= somme` devient donc `dx * dx + dy * dy <= somme * somme`. La racine carrée disparaît : le calcul est plus court, et avec des coordonnées entières il reste exact, sans arrondi.

### Le piège des écarts séparés

Il est tentant de juger chaque écart à part : « contact si l'écart horizontal est petit **ou** si l'écart vertical est petit ». La **valeur absolue** d'un nombre, `abs` en Python, est ce nombre sans son signe (`abs(-5)` vaut 5). L'opérateur `or` signifie « ou » : une seule condition vraie suffit.

```python
def ecarts_separes(dx, dy, somme):               # version fausse
    return abs(dx) <= somme or abs(dy) <= somme  # « or » : un seul écart suffit


def par_distance(dx, dy, somme):                 # version juste, sans racine
    return dx * dx + dy * dy <= somme * somme    # compare les carrés


for dx, dy in [(10, 10), (500, 0), (0, 500), (40, 40)]:  # quatre positions
    print(dx, dy, ecarts_separes(dx, dy, 48), par_distance(dx, dy, 48))
```

Sortie (dans l'ordre : `dx`, `dy`, réponse fausse, réponse juste) :

```
10 10 True True
500 0 True False
0 500 True False
40 40 True False
```

La version fausse ne décrit pas un disque, mais deux bandes infinies qui se croisent : un objet à la même hauteur et à 500 px de distance est déclaré en contact. Remplacer `or` par `and` (« et » : les deux conditions) ne suffit pas non plus, car la zone devient un carré, qui accepte encore la position `(40, 40)`, située à environ 57 px.

| Test | Zone qu'il décrit autour d'un centre |
|---|---|
| Écart horizontal **ou** vertical petit | Une croix |
| Écart horizontal **et** vertical petits | Un carré |
| Somme des carrés des écarts petite | Un disque |

### Le coin n'est pas le centre

Beaucoup d'outils repèrent un objet par le coin **haut gauche** du carré qui l'entoure (dans une page web, les propriétés `left` et `top`), et non par son centre. Pour obtenir le centre, on ajoute la moitié de la largeur à `x` et la moitié de la hauteur à `y`. Entre deux objets de même taille, ce décalage est identique et s'annule dans la différence : le test sur les coins donne alors le bon résultat. Avec des tailles différentes, ou contre un rectangle, il devient faux.

## Disque contre rectangle

L'idée tient en une phrase : trouver le point du rectangle **le plus proche** du centre du disque, puis mesurer la distance jusqu'à lui.

Le rectangle occupe un **intervalle** (toutes les valeurs comprises entre deux bouts) en `x`, de `gauche` à `droite`, et un autre en `y`, de `haut` à `bas`. Chaque coordonnée du centre se traite séparément : si elle est dans l'intervalle, on la garde ; sinon, on la remplace par le bout le plus proche. Cette opération s'appelle **borner** une valeur. Elle s'écrit avec `min` (le plus petit de deux nombres) et `max` (le plus grand).

| Position du centre | Coordonnées changées | Point obtenu |
|---|---|---|
| Dans le rectangle | Aucune | Le centre lui-même, distance nulle |
| À gauche ou à droite | `x` | Un point d'un côté vertical, en face du centre |
| Au-dessus ou au-dessous | `y` | Un point d'un côté horizontal, en face du centre |
| En diagonale | `x` et `y` | Un coin |

Les quatre cas sortent du même calcul, sans aucune condition à écrire.

```
   centre à droite (y gardé)        centre en diagonale (x et y remplacés)

   +-----------+                    +-----------+
   |           |                    |           |
   |           *------o             |           |
   |           |                    +-----------*
   +-----------+                                  \
                                                    \
                                                      o

   o : centre du disque     * : point du rectangle le plus proche
```

```python
def borner(valeur, bas, haut):           # ramène valeur dans [bas, haut]
    return max(bas, min(haut, valeur))   # d'abord sous haut, puis au-dessus de bas


def point_le_plus_proche(cx, cy, gauche, haut, droite, bas):
    px = borner(cx, gauche, droite)      # axe horizontal, seul
    py = borner(cy, haut, bas)           # axe vertical, seul
    return px, py                        # un couple de coordonnées


def disque_touche_rectangle(cx, cy, rayon, gauche, haut, droite, bas):
    px, py = point_le_plus_proche(cx, cy, gauche, haut, droite, bas)
    dx = cx - px                         # écart horizontal au point trouvé
    dy = cy - py                         # écart vertical au point trouvé
    return dx * dx + dy * dy <= rayon * rayon  # distance <= rayon, au carré


# rectangle : x de 100 à 200, y de 100 à 160
for centre in [(150, 130), (220, 130), (150, 80), (230, 200)]:
    point = point_le_plus_proche(*centre, 100, 100, 200, 160)  # * : sépare x et y
    touche = disque_touche_rectangle(*centre, 24, 100, 100, 200, 160)
    print(centre, point, touche)
```

Sortie (centre, point le plus proche, contact) :

```
(150, 130) (150, 130) True
(220, 130) (200, 130) True
(150, 80) (150, 100) True
(230, 200) (200, 160) False
```

## Mesurer l'effet d'une erreur de repère

Ajoutez à la suite du programme précédent le code ci-dessous. Il approche un disque de rayon 24 par la droite et cherche le plus grand vide, c'est-à-dire l'espace entre le bord du disque et le rectangle, pour lequel un contact est encore annoncé. Un texte entre `"""` sous la première ligne d'une fonction la documente.

```python
RAYON = 24                               # diamètre : 48 px


def plus_grand_vide(decalage, portee):
    """Plus grand vide, en pixels, pour lequel un contact est encore annoncé."""
    vides = []                           # liste des vides déclarés « contact »
    for vide in range(0, 101):           # vide de 0 à 100 px, pas de 1
        cx = 200 + RAYON + vide          # disque à droite du rectangle
        cy = 130                         # à mi-hauteur
        x, y = cx - decalage, cy - decalage  # point pris pour le centre
        if disque_touche_rectangle(x, y, portee, 100, 100, 200, 160):
            vides.append(vide)           # contact annoncé à ce vide
    return max(vides)                    # le plus grand d'entre eux


print(plus_grand_vide(RAYON, 2 * RAYON))  # coin du carré, comparé au diamètre
print(plus_grand_vide(0, 2 * RAYON))      # centre exact, comparé au diamètre
print(plus_grand_vide(0, RAYON))          # centre exact, comparé au rayon
```

Sortie ajoutée à la précédente :

```
48
24
0
```

| Point pris pour le centre | Comparé à | Contact annoncé jusqu'à un vide de |
|---|---|---|
| Coin haut gauche du carré | Diamètre | 48 px |
| Centre exact | Diamètre | 24 px |
| Centre exact | Rayon | 0 px : correct |

Les deux erreurs s'additionnent. Une zone de contact trop large ne provoque aucun message d'erreur : une mesure comme celle-ci la révèle.

## Beaucoup d'objets

Tester toutes les paires devient lent quand les objets sont nombreux. On peut d'abord écarter les paires dont les **boîtes englobantes** (les rectangles qui entourent chaque forme) ne se recouvrent pas, puis appliquer le test exact aux autres : voir [Tri puis balayage](/?c=fondamentaux&s=algorithmes&p=tri-puis-balayage).

## Les pièges

| Piège | Conséquence | Remède |
|---|---|---|
| Écarts jugés séparément, reliés par `or` | Contact déclaré sur toute une croix | Somme des carrés des écarts |
| Coin haut gauche pris pour le centre | Zone de contact décalée | Ajouter la moitié de la taille |
| Diamètre utilisé à la place du rayon | Contact annoncé à distance | Vérifier ce que vaut chaque variable |
| Distance au carré comparée à une distance simple | Résultat sans signification | Mettre au carré les deux membres |
| Déplacement rapide entre deux images | Un objet peut traverser l'autre sans être détecté | Découper le déplacement en petits pas |

## Bonnes pratiques

| Pratique | Raison |
|---|---|
| Convertir en centre et rayon avant tout test | Les formules supposent ces deux données |
| Comparer des carrés | Calcul plus court, sans racine |
| Décider si le contact en un point compte (`<=` ou `<`) | Le même choix s'applique alors partout |
| Tester les cas limites : côté, coin, centre à l'intérieur, objet lointain sur un axe | Ce sont eux qui révèlent les erreurs |

## Ce qu'il faut retenir

- La distance entre deux centres vaut la racine carrée de `dx * dx + dy * dy`.
- Deux cercles se touchent quand cette distance ne dépasse pas la somme des rayons.
- Pour un rectangle, on borne chaque coordonnée du centre à l'intervalle du rectangle, puis on compare la distance à ce point avec le rayon.
- Juger les écarts un par un décrit une croix ou un carré, jamais un disque.
