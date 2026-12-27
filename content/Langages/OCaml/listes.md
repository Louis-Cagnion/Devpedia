---
order: 7
---

# Les listes

Une **liste** est une suite ordonnée de valeurs du même type : les notes d'un élève, les noms d'une équipe, les lignes d'un fichier. C'est le rangement le plus courant en OCaml. Les exemples se tapent dans [`utop` ou dans un fichier `.ml`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative), deux façons d'essayer du code présentées au premier chapitre.

## Écrire une liste

Une liste s'écrit entre crochets, les éléments séparés par des points-virgules. Son [type](/?c=langages&s=ocaml&p=inference-de-types) (la famille de valeurs à laquelle elle appartient) se lit à l'envers du français : `int list` veut dire « liste d'`int` », `int` étant un nombre entier.

```ocaml
let notes = [10; 20; 30]        (* int list : des entiers *)
let mots = ["a"; "b"]           (* string list : string est le type des textes *)
let vide = []                   (* 'a list : liste vide, le type des éléments reste libre *)
let grille = [[1; 2]; [3]]      (* int list list : une liste de listes *)
```

Le `'a` se lit « un type quelconque » : une liste vide peut devenir une liste de n'importe quoi.

| Écriture | Résultat | Pourquoi |
|---|---|---|
| `[10; 20; 30]` | `int list` à trois éléments | `;` sépare les éléments |
| `[1, 2, 3]` | `(int * int * int) list` à **un seul** élément | `,` fabrique un **n-uplet** (un paquet de valeurs collées, ici trois) |
| `[1; "deux"]` | Refusé à la vérification des types | Tous les éléments ont le même type |

La deuxième ligne est le piège le plus fréquent quand on vient d'un autre langage : aucune erreur n'apparaît, mais la liste ne contient pas ce qu'on croit.

## Comment une liste est faite

Une liste est soit vide (`[]`), soit une **case** qui garde deux choses : un élément, appelé la **tête**, et le chemin vers le reste de la liste, appelé la **queue**.

```text
[10; 20; 30]

+----+---+      +----+---+      +----+---+
| 10 | o-+----> | 20 | o-+----> | 30 | o-+----> []
+----+---+      +----+---+      +----+---+
 tête  queue
```

L'opérateur `::` (prononcé « cons ») fabrique une case : il pose un élément devant une liste. L'opérateur `@` colle deux listes bout à bout. Aucun des deux ne modifie les listes de départ, car les [valeurs ne changent pas](/?c=langages&s=ocaml&p=immuabilite-et-fonctions-pures).

```ocaml
let notes = 10 :: 20 :: 30 :: []   (* la même liste que [10; 20; 30] *)
let plus = 5 :: notes              (* [5; 10; 20; 30] ; notes reste [10; 20; 30] *)
let tout = notes @ [40; 50]        (* [10; 20; 30; 40; 50] *)
```

| Opération | Sens | Travail demandé |
|---|---|---|
| `element :: liste` | Ajoute devant | Une seule case créée, quelle que soit la longueur |
| `gauche @ droite` | Colle deux listes | Recopie toute la liste de gauche |
| `liste :: element` | N'existe pas | Refusé : la droite de `::` doit être une liste |

Pour construire une longue liste élément par élément, ajouter devant avec `::` coûte donc bien moins que répéter `liste @ [element]`, qui recopie tout à chaque fois. Cette chaîne de cases existe aussi en C, où on la fabrique à la main : les [listes chaînées](/?c=langages&s=c&p=listes-chainees).

## Lire une liste

On n'accède pas à un élément par son numéro comme dans un **tableau** (une suite de cases numérotées) : `notes.(1)` et `notes[1]` sont refusés. On part du début et on avance de case en case. Les fonctions du module `List` le font pour nous. `List` fait partie de la **bibliothèque standard** (le code livré avec OCaml), et la notation `List.length` se lit « la fonction `length` du [module](/?c=langages&s=ocaml&p=modules) `List` ».

Les résultats du tableau portent sur `let notes = [10; 20; 30]`.

| Fonction | Rend | Exemple | Résultat |
|---|---|---|---|
| `List.length` | Le nombre d'éléments | `List.length notes` | `3` |
| `List.hd` | La tête | `List.hd notes` | `10` |
| `List.tl` | La queue | `List.tl notes` | `[20; 30]` |
| `List.nth` | L'élément d'un rang, compté à partir de 0 | `List.nth notes 1` | `20` |
| `List.mem` | Vrai si la valeur est présente | `List.mem 20 notes` | `true` |
| `List.rev` | La liste à l'envers | `List.rev notes` | `[30; 20; 10]` |

`List.nth` ne saute pas directement au rang demandé : elle parcourt les cases une à une. `List.length` parcourt toute la liste.

Certaines demandes n'ont pas de réponse. La fonction lève alors une **exception** : un signal d'erreur qui arrête le programme si rien ne l'intercepte.

```ocaml
let a = List.hd []               (* Exception: Failure "hd". : aucune tête à rendre *)
let b = List.nth [10; 20; 30] 5  (* Exception: Failure "nth". : le rang 5 n'existe pas *)
```

La manière sûre est de regarder la forme de la liste avec [`match`](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques), qui compare une valeur à des formes possibles. `tete :: reste` désigne une liste non vide et nomme ses deux parties. Le type [`option`](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques) (`Some valeur` ou `None`) permet de répondre « rien ».

```ocaml
let premier liste =
  match liste with
  | [] -> None                          (* liste vide : rien à rendre *)
  | tete :: _ -> Some tete              (* _ : la queue ne sert pas ici *)

let rec somme liste =                   (* rec : la fonction s'appelle elle-même *)
  match liste with
  | [] -> 0                             (* plus rien à additionner *)
  | tete :: reste -> tete + somme reste (* la tête, plus la somme de la queue *)

let () = print_endline (string_of_int (somme [10; 20; 30]))  (* affiche 60 *)
```

`string_of_int` change un entier en texte, que `print_endline` affiche. Une fonction qui s'appelle elle-même est [récursive](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur).

## Les fonctions sans nom

Beaucoup de fonctions de `List` reçoivent une autre fonction en argument. Pour une petite action qui ne sert qu'une fois, on l'écrit sur place, sans nom, avec `fun`.

```ocaml
let doubler = fun n -> n * 2     (* n est le paramètre ; après -> : ce que la fonction fait *)
let constante = fun _ -> "salut" (* _ : le paramètre reçu est ignoré *)
```

| Écriture | Se lit |
|---|---|
| `fun n -> n * 2` | La fonction qui reçoit `n` et rend `n * 2` |
| `fun _ -> "salut"` | La fonction qui reçoit une valeur, l'ignore et rend `"salut"` |
| `let doubler n = n * 2` | La même que la première, avec un nom |

## `List.iter` ou `List.map`

Les deux appliquent une fonction à chaque élément, dans l'ordre. La différence est ce qu'elles gardent. `List.iter` sert aux **effets** (ce que fait une fonction en plus de rendre un résultat, comme afficher) et ne rend que [`()`, de type `unit`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative). `List.map` rassemble les résultats dans une nouvelle liste.

Voici ces deux appels en mode interactif (la commande `ocaml` seule), où `;;` termine la phrase et où la réponse suit.

```ocaml
List.iter (fun n -> print_endline (string_of_int n)) [10; 20; 30];;  (* une ligne par note *)
(* 10
   20
   30
   - : unit = () *)

List.map (fun n -> n * 2) [10; 20; 30];;   (* chaque note doublée, rangée dans une liste *)
(* - : int list = [20; 40; 60] *)
```

La réponse `- : unit = ()` signifie « une valeur sans nom, de type `unit`, qui vaut `()` ».

| | `List.iter` | `List.map` |
|---|---|---|
| Type | `('a -> unit) -> 'a list -> unit` | `('a -> 'b) -> 'a list -> 'b list` |
| La fonction donnée doit rendre | `()` | N'importe quelle valeur |
| Résultat | `()` | Une liste de même longueur |
| Usage | Afficher, écrire | Transformer |

Dans un type, `->` sépare ce qu'une fonction reçoit de ce qu'elle rend, et `'b` est un second type quelconque. Donner à `List.iter` une fonction qui calcule, comme `fun n -> n * 2`, est refusé (`This expression has type int but an expression was expected of type unit`). Pour garder une partie des éléments (`List.filter`) ou les réduire à une seule valeur (`List.fold_left`), voir les [fonctions d'ordre supérieur](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur).

## Comparer : `=` et `==`

OCaml a deux égalités. `=` compare le **contenu** des valeurs. `==` demande si les deux noms désignent **le même objet en mémoire**, la zone où le programme garde ses valeurs.

```ocaml
let a = [1]                  (* une première liste *)
let b = [1]                  (* une seconde liste, de même contenu *)
let c = a                    (* un autre nom pour la première, sans copie *)

let meme_contenu = a = b     (* true *)
let meme_objet = a == b      (* false : deux listes fabriquées séparément *)
let meme_nom = a == c        (* true : c désigne l'objet de a *)
```

| Égalité | Contraire | Question posée |
|---|---|---|
| `=` | `<>` | Les contenus sont-ils les mêmes ? |
| `==` | `!=` | Est-ce le même objet ? |

`==` sert à écarter un élément précis parmi des éléments qui se ressemblent. L'exemple utilise un [enregistrement](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques), une valeur faite de champs nommés : ici deux billes posées au même endroit.

```ocaml
type bille = { x : int; y : int }      (* une bille : deux coordonnées *)

let premiere = { x = 0; y = 0 }
let jumelle = { x = 0; y = 0 }         (* même contenu, autre objet *)
let billes = [premiere; jumelle]

(* List.filter garde les éléments pour lesquels la fonction répond vrai *)
let sans_contenu = List.filter (fun b -> b <> premiere) billes
let sans_objet = List.filter (fun b -> b != premiere) billes

let () = print_endline (string_of_int (List.length sans_contenu))  (* affiche 0 *)
let () = print_endline (string_of_int (List.length sans_objet))    (* affiche 1 *)
```

Avec `<>`, les deux billes disparaissent, car elles ont le même contenu. Avec `!=`, seule `premiere` part.

`==` ne convient pas pour des nombres : `1 == 1` répond `true` parce qu'un petit entier n'est pas un objet séparé en mémoire, ce qui ne dit rien des autres valeurs. `=` a aussi sa limite : comparer deux fonctions lève `Invalid_argument "compare: functional value"`.

---

## Les pièges

| Piège | Ce qui se passe | Parade |
|---|---|---|
| Écrire `[1, 2, 3]` | Une liste d'un seul triplet, sans erreur | Séparer par `;` |
| Appeler `List.hd` ou `List.nth` sans vérifier | Exception `Failure` sur une liste trop courte | Utiliser `match` |
| Répéter `liste @ [element]` | La liste est recopiée à chaque ajout | Ajouter devant avec `::`, puis `List.rev` une fois |
| Attendre que `::` modifie la liste | L'ancienne liste reste telle quelle | Nommer la nouvelle liste |
| Utiliser `==` pour comparer des contenus | `false` entre deux listes identiques | Utiliser `=` |
| Mélanger `!=` et `<>` | `!=` répond `true` pour deux contenus égaux mais distincts | Réserver `!=` au cas « un autre objet » |

## Bonnes pratiques

- Traiter la liste vide en premier dans un `match` : c'est le cas qu'on oublie.
- Choisir `List.map` pour obtenir des valeurs, `List.iter` pour agir.
- Utiliser `=` par défaut, `==` seulement quand l'identité de l'objet compte, et le noter en commentaire.
- Choisir un [tableau](https://ocaml.org/manual/api/Array.html) quand le programme lit souvent par numéro.
- Consulter la [documentation du module `List`](https://ocaml.org/manual/api/List.html) avant d'écrire sa propre récursion.

## Ce qu'il faut retenir

| Notion | À retenir |
|---|---|
| Liste | Suite ordonnée de valeurs de même type : `[10; 20; 30]` est une `int list` |
| Structure | Vide, ou une tête suivie d'une queue ; `::` ajoute devant, `@` colle |
| Lecture | Depuis le début, avec `match` ou les fonctions de `List` |
| `fun n -> ...` | Une fonction sans nom ; `fun _ -> ...` ignore son paramètre |
| `iter` et `map` | `iter` agit et rend `()` ; `map` rend une nouvelle liste |
| `=` et `==` | Contenu contre objet |
