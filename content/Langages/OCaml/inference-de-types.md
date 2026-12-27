---
order: 5
---

# L'inférence de types

## Statique, mais sans annotations

OCaml est **statiquement typé** : chaque expression a un type fixé une fois pour toutes, vérifié avant même l'exécution, comme en [C](/?c=langages-de-programmation&s=c&p=c) (cf. chapitre [Les variables et types de données](/?c=langages-de-programmation&s=c&p=variables)). Contrairement au [C](/?c=langages-de-programmation&s=c&p=c), ce type n'a presque jamais besoin d'être écrit explicitement :

```ocaml
let addition x y = x + y
(* le compilateur déduit seul : addition : int -> int -> int *)
```

L'usage de `+` (réservé aux entiers en OCaml ; `+.` est l'addition flottante) suffit au compilateur pour déduire que `x` et `y` sont des `int`, et donc que `addition` en renvoie un aussi. Aucune annotation n'a été écrite, et pourtant le typage est aussi strict qu'en [C](/?c=langages-de-programmation&s=c&p=c) : appeler `addition 1 "deux"` est une erreur détectée à la compilation, jamais à l'exécution.

## Comment l'inférence procède

Le mécanisme (l'[algorithme de Hindley-Milner](https://en.wikipedia.org/wiki/Hindley%E2%80%93Milner_type_system)) part de chaque expression et pose des contraintes sur les types de ses sous-expressions, puis résout l'ensemble du système de contraintes pour tout le programme :

```ocaml
let double x = x + x
(* '+' impose : x est int, et le résultat est int *)
(* -> double : int -> int *)

let appliquer_deux_fois f x = f (f x)
(* f doit accepter le type qu'elle renvoie -- aucune contrainte ne fixe LEQUEL *)
(* -> appliquer_deux_fois : ('a -> 'a) -> 'a -> 'a *)
```

Le second exemple illustre le **polymorphisme paramétrique** : `'a` signifie "un type quelconque, à déterminer selon l'appel", la même idée qu'un template [C++](/?c=langages-de-programmation&s=cpp&p=cpp) (cf. chapitre [Les templates](/?c=langages-de-programmation&s=cpp&p=templates)), mais résolue automatiquement par inférence plutôt que déclarée explicitement à chaque utilisation (`template<typename T>`).

## Entiers et flottants : aucune conversion automatique

Un **entier** (`int`) n'a pas de partie après la virgule ; un [**flottant**](/?c=donnees&s=representation-des-donnees&p=nombres-flottants) (`float`) est un nombre à virgule, écrit avec un point (`3.0` ou `3.`). OCaml ne passe jamais de l'un à l'autre tout seul, et chaque type a ses opérateurs : ceux des flottants portent un point.

| Opération | Entiers | Flottants |
|---|---|---|
| Addition, soustraction | `+`, `-` | `+.`, `-.` |
| Multiplication, division | `*`, `/` | `*.`, `/.` |
| Valeur absolue (le nombre sans son signe) | `abs` | `abs_float` |

`0.2 /. 0.85` est accepté ; `0.2 / 0.85` est refusé (`This expression has type float but an expression was expected of type int`), comme `1 + 2.0`.

```ocaml
let a = float_of_int 3         (* entier vers flottant : 3. *)
let b = float 3                (* même fonction, nom plus court : 3. *)
let c = int_of_float 3.7       (* flottant vers entier, partie après la virgule coupée : 3 *)
let d = sqrt 9.0               (* racine carrée : 3., car 3. fois 3. donne 9. *)
let e = 3.0 ** 2.0             (* puissance, ici 3 au carré : 9. *)
let f = hypot 3.0 4.0          (* grand côté d'un triangle rectangle de côtés 3 et 4 : 5. *)
let g = abs (-5)               (* 5 ; les parenthèses sont obligatoires *)
let h = abs_float (-2.5)       (* 2.5 *)
```

Sans les parenthèses, `abs -5` se lit « `abs` moins 5 », une soustraction entre une fonction et un entier, et le compilateur refuse.

## Comparé au typage dynamique et au typage graduel

| | [C](/?c=langages-de-programmation&s=c&p=c) | [Python](/?c=langages-de-programmation&s=python&p=python) (annotations) | OCaml |
|---|---|---|---|
| Vérification | À la compilation | Au choix : jamais, ou via un [vérificateur externe](/?c=langages-de-programmation&s=python&p=typage-avec-annotations) (`mypy`) | À la compilation, systématiquement |
| Annotation requise | Toujours (`int x`) | Optionnelle | Jamais (déduite) |

[Python](/?c=langages-de-programmation&s=python&p=python) (cf. chapitre [Le typage avec annotations](/?c=langages-de-programmation&s=python&p=typage-avec-annotations)) permet d'ajouter des indications de type après coup, vérifiées par un outil séparé qui reste facultatif : le programme s'exécute même si ces annotations sont fausses ou absentes. En OCaml, il n'existe pas de mode "sans vérification" : un programme dont les types ne s'accordent pas ne compile tout simplement pas, et ne peut donc jamais atteindre l'exécution avec une incohérence de type.

## Un filet de sécurité, pas une contrainte de verbosité

L'idée reçue sur les langages statiquement typés est qu'ils imposent d'écrire davantage : c'est vrai en [C](/?c=langages-de-programmation&s=c&p=c), où chaque variable porte son type. L'inférence dissocie les deux : la rigueur du typage statique (erreurs de type détectées avant l'exécution, y compris dans du code jamais exécuté lors des tests) sans le coût de frappe qui lui est habituellement associé.

## Quand écrire un type soi-même

On peut **annoter** un paramètre, c'est-à-dire écrire son type après `:`. Cela n'ajoute aucune vérification quand le corps de la fonction impose déjà ce type. L'annotation devient utile quand rien ne l'impose.

```ocaml
let aire (l : int) (h : int) = l * h   (* annotations sans effet : * impose déjà int *)
let aire_courte l h = l * h            (* même type : int -> int -> int *)

let premier a b = a                    (* rien n'est imposé : 'a -> 'b -> 'a *)
let texte = premier "x" "y"            (* accepté : "x" *)

let premier_entier (a : int) b = a     (* type : int -> 'a -> int *)
let refus = premier_entier "x" "y"     (* refusé : "x" n'est pas un int *)
```

Le moment du refus dépend de la façon de lancer le fichier :

| Commande | Effet d'une erreur de type à la ligne 2 |
|---|---|
| `ocaml fichier.ml` | La ligne 1 s'exécute, puis la ligne 2 est refusée et ne s'exécute pas |
| `ocamlc fichier.ml` (le compilateur, qui produit un programme) | Aucun programme utilisable n'est produit : rien ne s'exécute |

---

## Les pièges

| Piège | Ce qui se passe | Parade |
|---|---|---|
| Croire qu'un langage sans annotation est typé à l'exécution | OCaml vérifie tous les types avant d'exécuter, sans exception | Lire les types que le compilateur annonce |
| Mélanger entier et flottant (`1 + 2.0`) | Refus du compilateur | Convertir avec `float_of_int` ou `int_of_float`, et utiliser les opérateurs à point |
| Écrire `abs -5` | Lu comme une soustraction, refusé | Écrire `abs (-5)` |
| Ajouter des annotations pour « sécuriser » un corps qui impose déjà le type | Aucune vérification de plus | Annoter seulement quand le type resterait trop général |
| Avec `ocaml fichier.ml`, croire qu'une erreur de type empêche tout | Les lignes précédentes ont déjà tourné | Compiler avant de lancer quand un début d'exécution serait gênant |

## Bonnes pratiques

- Laisser le compilateur inférer les types plutôt que les annoter systématiquement.
- Annoter ponctuellement : pour documenter une signature complexe, ou restreindre une fonction trop générale.

## Ce qu'il faut retenir

| Notion | À retenir |
|---|---|
| Typage | Statique et déduit sans annotation (algorithme de Hindley-Milner) : la rigueur sans le coût de frappe |
| Polymorphisme paramétrique | `'a` : fonction valable pour n'importe quel type, résolue automatiquement |
| Entiers et flottants | Aucune conversion automatique ; opérateurs distincts (`+` et `+.`) |
| Annotation | Facultative ; utile quand le corps n'impose rien |
