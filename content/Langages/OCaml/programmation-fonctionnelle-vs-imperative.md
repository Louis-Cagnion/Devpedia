---
order: 1
---

# Programmation fonctionnelle vs impérative

## Lancer un fichier OCaml

Un programme OCaml s'essaie de deux façons, depuis un [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal). Un **fichier** (nom terminé par `.ml`) se lance avec la commande `ocaml`. [`utop`](https://github.com/ocaml-community/utop) est un **mode interactif** : on tape une phrase, il répond aussitôt.

| | `ocaml fichier.ml` | `utop` |
|---|---|---|
| Affichage d'une valeur | Aucun sans demande, par exemple avec `print_endline` (afficher un texte puis passer à la ligne) | Automatique : `- : int = 2` |
| `;;` | Inutile ici | Termine la phrase et la fait évaluer |

```ocaml
let total = 6 * 7                            (* calcule 42, n'affiche rien *)
let () = print_endline (string_of_int total) (* convertit en texte, puis affiche 42 *)
```

Une réponse comme `val total : int = 42` (« le nom `total` désigne l'entier 42 ») est écrite par `utop`, elle ne fait pas partie du langage : recopiée dans un fichier, elle provoque `Error: Syntax error`.

Un `;` seul n'est pas un `;;` : il annonce qu'une autre expression suit. Placé après `print_endline "a"` et suivi d'un nouveau `let` au début d'une ligne, il donne `Error: Syntax error`.

## Instructions contre expressions

En C, [Python](/?c=langages-de-programmation&s=python&p=python) ou [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript), un `if` est une **instruction** : il ne produit aucune valeur, il déclenche seulement l'exécution d'un bloc ou d'un autre.

```python
# Python : if est une instruction, chaque branche doit assigner explicitement
if age >= 18:
    message = "majeur"
else:
    message = "mineur"
```

En OCaml, comme dans la grande majorité des langages fonctionnels, `if` est une **expression** : il produit directement une valeur, comme le ferait un opérateur ternaire.

```ocaml
let message = if age >= 18 then "majeur" else "mineur"
```

Cette idée se généralise à tout le langage : un bloc entier (délimité par `let ... in`) est lui-même une expression, dont la valeur est celle de sa dernière ligne.

```ocaml
let resultat =
  let a = 2 in
  let b = 3 in
  a + b            (* résultat = 5 : c'est la valeur de tout le bloc *)
```

Il n'existe donc pas, structurellement, de distinction entre "ce qui produit une valeur" et "ce qui exécute une action" : tout produit une valeur, y compris `()` (*unit*, l'équivalent de `void`) pour une expression exécutée uniquement pour son effet.

## `unit` : la valeur « rien d'utile à rendre »

`()` est l'unique valeur du type `unit`. Une fonction appelée pour son **effet** (ce qu'elle change hors de son résultat : afficher, écrire un fichier) la renvoie. `print_endline` affiche le texte et rend `()`, pas le nombre de caractères écrits.

```ocaml
let resultat = print_endline "bonjour"    (* affiche bonjour ; resultat vaut () *)
let () = print_endline "fini"             (* exige que la partie droite soit de type unit *)
let saluer () = print_endline "salut"     (* type : unit -> unit *)
let () = saluer ()                        (* () en argument : c'est l'appel qui affiche *)
```

`let () = e` sert à exécuter `e` en vérifiant qu'il ne reste aucun résultat oublié : `let () = 5` est refusé (`This expression has type int but an expression was expected of type unit`). Le type `-> unit` dit qu'une fonction ne rend rien d'utile, mais rien sur l'effet lui-même.

| | `()` en OCaml | `void` en [C](/?c=langages&s=c&p=c) |
|---|---|---|
| Nature | Une vraie valeur, de type `unit` | L'absence de valeur |
| La lier à un nom | Possible : `let x = ()` | Impossible |

## Le `;` et la portée d'un `if`

`a; b` évalue `a`, puis `b`, et vaut `b` : le `;` enchaîne des effets. Dans `if c then a else b; d`, le `;` termine le `if` : seul `b` appartient au `else`, et `d` s'exécute dans tous les cas.

```ocaml
let f c =                        (* c : un booléen, vrai (true) ou faux (false) *)
  if c then print_string "a"     (* print_string affiche sans passer à la ligne *)
  else print_string "b";         (* le ; ferme le if *)
  print_string "d"               (* toujours exécuté : f true affiche ad, f false bd *)

let g c =
  if c then print_string "a"
  else (print_string "b";        (* les parenthèses gardent les deux dans le else *)
        print_string "d")        (* g true affiche seulement a *)

let h c =
  if c then print_string "a"
  else
    let x = "b" in               (* let ... in prend tout ce qui le suit, ; compris *)
    print_string x;
    print_string "d"             (* dans le else : h true affiche seulement a *)
```

| Forme dans la branche | Parenthèses nécessaires ? |
|---|---|
| Une seule expression | Non |
| Plusieurs expressions séparées par `;` | Oui, sans quoi la suite sort du `if` (dans un `then`, le `else` qui suit donne `Syntax error`) |
| `else let x = ... in a; b` | Non |

Un `if` sans `else` se comporte comme `else ()` : sa branche `then` doit donc être de type `unit` (`if c then 5` est refusé).

## Liaison contre mutation

`let x = 5` en OCaml ne réserve pas un emplacement mémoire réassignable : c'est une **liaison** (*binding*), qui associe le nom `x` à la valeur `5` pour la portée où il est visible. Réutiliser `let x = ...` ne modifie rien, cela crée un nouveau nom qui masque l'ancien.

```ocaml
let x = 5 in
let x = x + 1 in  (* nouvelle liaison, ne modifie PAS le x précédent *)
print_int x       (* 6 *)
```

```python
# Python : x est réassigné, la même variable change de valeur
x = 5
x = x + 1
print(x)   # 6
```

Le résultat affiché est identique, mais le mécanisme diffère : en [Python](/?c=langages-de-programmation&s=python&p=python), une seule case mémoire a changé de contenu ; en OCaml, une nouvelle liaison a simplement pris le dessus sur l'ancienne dans la portée courante. OCaml propose une échappatoire explicite quand une case réellement mutable est nécessaire, la référence (`ref`), approfondie au chapitre sur l'immuabilité et les fonctions pures.

## Plusieurs paramètres et application partielle

Une fonction à deux paramètres est en réalité une fonction à **un** paramètre qui rend une autre fonction. Fournir seulement les premiers arguments s'appelle l'**application partielle** : on obtient une fonction qui attend les suivants.

```ocaml
let fois x y = x * y             (* type : int -> int -> int *)
let tripler = fois 3             (* x est fixé à 3 ; type : int -> int *)
let douze = tripler 4            (* y vaut 4 : douze = 12 *)

let diviser a b = a / b          (* division entière de a par b *)
let diviser_dix = diviser 10     (* fixe a, le nombre divisé, et non le diviseur *)
let cinq = diviser_dix 2         (* 10 / 2 = 5 *)
```

Seuls les **premiers** arguments peuvent être fixés ainsi, dans l'ordre. Un argument oublié ne provoque pas d'erreur sur place : on obtient une fonction au lieu d'un nombre, refusée plus loin.

```ocaml
let diviser a b = a / b
let total = diviser 10 + 1   (* refusé : diviser 10 est une fonction, pas un int *)
```

En [Python](/?c=langages&s=python&p=fonctions), un appel incomplet est une erreur, et l'équivalent de `fois 3` se demande avec [`functools.partial`](https://docs.python.org/3/library/functools.html#functools.partial) :

```python
from functools import partial    # outil de la bibliothèque standard

def fois(x, y):                  # fonction à deux paramètres
    return x * y

tripler = partial(fois, 3)       # fixe x à 3
print(tripler(4))                # 12
"a" + 8080                       # TypeError, seulement quand la ligne s'exécute
```

## Boucles contre récursion

Sans variable mutable par défaut, une boucle classique (qui repose sur un compteur réassigné à chaque tour) n'a pas sa place naturelle en style fonctionnel. Le remplacement est la **récursion** : une fonction qui s'appelle elle-même, chaque appel portant l'équivalent d'un tour de boucle.

```ocaml
(* Style impératif : compteur mutable, boucle for sur un tableau *)
let somme_imperative tableau =
  let total = ref 0 in
  for i = 0 to Array.length tableau - 1 do
    total := !total + tableau.(i)
  done;
  !total

(* Style fonctionnel : récursion, aucune variable mutable *)
let rec somme_fonctionnelle = function
  | [] -> 0
  | tete :: reste -> tete + somme_fonctionnelle reste
```

Les deux styles coexistent dans OCaml : `ref`, `for` et `while` existent réellement dans le langage, ce n'est pas une simulation. Le chapitre sur la récursion et les fonctions d'ordre supérieur détaille pourquoi la version récursive reste praticable même sur de grandes listes.

## Synthèse

| | Impératif (C, [Python](/?c=langages-de-programmation&s=python&p=python), JS...) | Fonctionnel (OCaml) |
|---|---|---|
| Unité de base | Instruction (aucune valeur) | Expression (produit toujours une valeur) |
| Variables | Réassignables par défaut | Liaisons immuables par défaut, mutation explicite via `ref` |
| Répétition | Boucles (`for`, `while`) avec compteur mutable | Récursion, fonctions d'ordre supérieur (`map`, `fold`) |
| Modèle mental | "Que faire, dans quel ordre" | "Quelle valeur, à partir de quelles autres valeurs" |

Aucun style n'est strictement supérieur : le style impératif colle souvent plus naturellement à une ressource qui change réellement dans le temps (l'état d'une interface, une connexion réseau), tandis que le style fonctionnel excelle sur des transformations de données pures. La suite de ce sujet détaille les raisons concrètes de cet avantage plutôt que de le prendre pour acquis.

---

## Les pièges

| Piège | Ce qui se passe | Parade |
|---|---|---|
| Prendre `let x = x + 1` pour une réassignation | L'ancien `x` n'est pas modifié, seulement masqué dans la portée qui suit | Utiliser `ref` si une case modifiable est nécessaire |
| Attendre un affichage d'`ocaml fichier.ml` | Aucune valeur ne s'affiche seule | Appeler `print_endline` |
| Écrire `d` après `else b;` en le croyant dans le `else` | `d` s'exécute toujours | Entourer `b; d` de parenthèses |
| Oublier un argument | On obtient une fonction, et l'erreur apparaît plus loin | Lire le type annoncé dans l'erreur : une flèche `->` signale un argument manquant |
| Croire fixer le second argument par application partielle | Seuls les premiers sont fixés | Écrire une fonction : `let moitie a = diviser a 2` |

## Bonnes pratiques

- Choisir le style selon le problème : impératif pour un état qui change réellement dans le temps, fonctionnel pour une transformation de données pure.
- Commencer un effet exécuté au premier niveau d'un fichier par `let () =` : le compilateur vérifie qu'aucun résultat n'est oublié.
- Parenthéser dès qu'une branche de `if` contient un `;`.

## Ce qu'il faut retenir

| Notion | À retenir |
|---|---|
| Expression | `if` et tout bloc `let ... in` produisent une valeur |
| Liaison | `let` crée une liaison immuable, pas une variable réassignable |
| Répétition | La récursion (`let rec`) remplace la boucle à compteur modifiable |
| `unit` | `()` est la valeur d'une expression exécutée pour son effet |
| `;` | Il enchaîne deux expressions et ferme un `if ... else` |
| Application partielle | `fois 3` est une fonction qui attend le second argument |
| Lancer un fichier | `ocaml fichier.ml` n'affiche que ce que le code demande |
