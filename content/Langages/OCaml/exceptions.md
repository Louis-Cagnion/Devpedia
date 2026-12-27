---
order: 11
---

# Les exceptions

Que doit rendre une division par zéro ? Aucun nombre ne convient. Une **exception** est un signal qui interrompt le calcul en cours et remonte vers le code appelant jusqu'à ce que quelqu'un le **rattrape** (le traite). Si personne ne le fait, le programme s'arrête.

## Lever et rattraper

**Lever** une exception, c'est envoyer ce signal avec `raise`. `try ... with` le rattrape : chaque ligne après `with` nomme une exception et dit quoi faire, comme dans un [`match`](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques).

```ocaml
let diviser a b =
  if b = 0 then raise Division_by_zero            (* interrompt la fonction ici *)
  else a / b                                      (* cas normal *)

let () =
  try print_endline (string_of_int (diviser 10 0))   (* le calcul surveillé *)
  with Division_by_zero ->                        (* seulement cette exception *)
    print_endline "division impossible"           (* ce qui s'exécute à la place *)
```

Le programme affiche `division impossible`. `try` est une [expression](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative) : la valeur du calcul et celle de chaque rattrapage ont le même type. `try 1 with Not_found -> "x"` est refusé.

## La remontée

L'exception quitte les fonctions une à une, sans exécuter le reste de leurs lignes.

```text
let () = try ... with          <- 3. rattrapée ici : le programme continue
   └─ partie                   <- 2. pas de try : traversée
        └─ diviser  (raise)    <- 1. l'exception part
```

| | Valeur rendue | Exception |
|---|---|---|
| Trajet | Vers la fonction qui a appelé | Vers le premier `try` qui la reconnaît |
| Obligation pour l'appelant | L'utiliser ou la jeter | Aucune, mais sans rattrapage le programme s'arrête |

## Les exceptions fournies

| Exception | Levée par | Sens |
|---|---|---|
| `Not_found` | `List.assoc`, `List.find` | L'élément cherché est absent |
| `Failure "texte"` | `failwith "texte"`, `int_of_string` | Une opération a échoué |
| `Invalid_argument "texte"` | `invalid_arg "texte"`, `List.nth` avec un indice négatif | Appel avec une valeur qui n'a pas de sens |
| `Division_by_zero` | `/` et `mod` avec des entiers | Diviseur nul |
| `Match_failure` | Un [`match` incomplet](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques) | Cas oublié |

`failwith` et `invalid_arg` ne rendent jamais de valeur : leur type est quelconque. Ils conviennent donc comme dernier cas d'un `match` qui doit rendre autre chose.

```ocaml
let f x =
  match x with
  | n when n > 0 -> sqrt (float n)                  (* when : condition en plus *)
  | _ -> invalid_arg "f: x doit être positif"       (* accepté là où un float est attendu *)

let () = ignore (f (-1))                            (* ignore : jette le résultat *)
```

Dans un fichier lancé avec la commande `ocaml`, la dernière ligne affiche `Exception: Invalid_argument "f: x doit être positif".` et arrête le programme.

## Déclarer ses propres exceptions

`exception` crée un nouveau signal, au nom commençant par une majuscule, qui peut porter une valeur avec `of`.

```ocaml
exception Vie_insuffisante of int                  (* porte un entier *)

let retirer vie degats =
  if degats > vie then raise (Vie_insuffisante vie)  (* transmet la vie restante *)
  else vie - degats

let () =
  match retirer 10 30 with
  | reste -> Printf.printf "reste %d\n" reste      (* cas normal ; %d : un entier *)
  | exception Vie_insuffisante v ->                (* un match rattrape aussi *)
      Printf.printf "trop de dégâts, vie : %d\n" v
```

`Printf.printf` affiche un texte à trous ; `\n` passe à la ligne. Le programme affiche `trop de dégâts, vie : 10`.

| Forme | Quand l'utiliser |
|---|---|
| `try e with ...` | Le cas normal continue tel quel |
| `match e with ... \| exception ...` | Le résultat réussi demande aussi un traitement |

## Exception ou `option` ?

Le type [`option`](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques) range l'absence dans le résultat. Plusieurs fonctions existent sous les deux formes.

```ocaml
let () =
  match List.assoc_opt "kiwi" ["pomme", 2] with   (* cherche le prix du kiwi *)
  | Some p -> print_endline (string_of_int p)     (* trouvé *)
  | None -> print_endline "inconnu"               (* absent : affiché ici *)
```

| | `option` | Exception |
|---|---|---|
| Le type annonce l'échec | Oui (`int option`) | Non |
| Le compilateur oblige à le traiter | Oui | Non |
| Convient à | Une absence normale | Une erreur rare, traitée plus haut |

Une exception oubliée ne produit **aucun avertissement** : une fonction peut lever `Vide` et le programme compile sans un mot, puis s'arrête à l'exécution.

## Libérer ce qui a été ouvert

`Fun.protect` exécute une action de nettoyage à la fin, que le calcul réussisse ou lève une exception.

```ocaml
let () =
  try
    Fun.protect
      ~finally:(fun () -> print_endline "rangé")   (* toujours exécuté *)
      (fun () -> raise Exit)                       (* le travail, qui échoue *)
  with Exit -> print_endline "rattrapé ensuite"    (* Exit : une exception fournie *)
```

Le programme affiche `rangé` puis `rattrapé ensuite`. `~finally:` est un argument nommé, et `fun () -> ...` une [fonction sans nom](/?c=langages&s=ocaml&p=listes).

## Les exceptions et les tâches Lwt

Une [tâche Lwt](/?c=langages&s=ocaml&p=lwt-et-evenements) peut échouer **plus tard**, après la sortie du `try`. Celui-ci ne voit alors rien.

```ocaml
open Lwt.Syntax

let echouer () =
  let* () = Lwt.pause () in              (* rend la main une fois *)
  failwith "raté"                        (* échoue après la pause *)

let fautif () =
  try echouer ()                         (* le try est déjà quitté à l'échec *)
  with Failure m -> print_endline m; Lwt.return ()

let correct () =
  Lwt.catch
    (fun () -> echouer ())               (* la tâche surveillée *)
    (function                            (* function : un match sur l'argument *)
      | Failure m -> print_endline m; Lwt.return ()
      | e -> Lwt.reraise e)              (* les autres continuent de remonter *)
```

| Écriture | Échec après une pause |
|---|---|
| `try ... with` autour de l'appel | Non rattrapé |
| [`Lwt.catch`](https://ocsigen.org/lwt/latest/api/Lwt) | Rattrapé |

Dans le [JavaScript](/?c=langages&s=ocaml&p=client-javascript-avec-js-of-ocaml) produit par `js_of_ocaml`, une exception non rattrapée dans une tâche lancée par `Lwt.async` affiche `Exception during Lwt.async`, et les autres tâches continuent.

## Comparer avec le C et le C++

| | OCaml | [C++](/?c=langages&s=cpp&p=exceptions) | [C](/?c=langages&s=c&p=appels-systeme-et-descripteurs) |
|---|---|---|---|
| Lever | `raise` | `throw` | Aucun mécanisme : valeur spéciale et `errno` |
| Rattraper | `try ... with` | `try` / `catch` | Tester la valeur rendue |
| Erreur ignorée | Le programme s'arrête | Le programme s'arrête | Le programme continue avec une valeur fausse |

`errno` est une variable où le C note la cause de la dernière erreur : rien n'oblige à la lire.

---

## Les pièges

| Piège | Ce qui se passe | Parade |
|---|---|---|
| `with _ -> ...` | Avale toutes les erreurs, même les bogues (fautes du programme) | Nommer les exceptions attendues |
| `_` placé avant d'autres cas | Les suivants sont inutiles (`Warning 11`) | `_` en dernier |
| `try` autour d'une tâche Lwt | Échec tardif non rattrapé | `Lwt.catch` |
| `match` après un `->` contenant un `try` | Les cas suivants sont rattachés au `try` | Entourer le `try` de parenthèses |
| Compter sur le compilateur | Aucune alerte pour une exception non rattrapée | La documenter avec [`@raise`](/?c=langages&s=ocaml&p=documentation-du-code) |

Le piège des parenthèses, en code :

```ocaml
let g x table =
  match x with
  | 0 -> (try List.assoc 1 table with Not_found -> 0)   (* parenthèses : le try finit ici *)
  | _ -> 2                                              (* cas du match *)
```

## Bonnes pratiques

- Préférer `option` quand l'absence est un cas normal.
- Rattraper le plus précis possible, à l'endroit qui sait quoi faire.
- Nettoyer avec `Fun.protect`.
- Pour voir où une exception est partie : compiler avec `ocamlc -g`, puis lancer avec la variable d'environnement (un réglage transmis au programme) `OCAMLRUNPARAM=b`.

## Ce qu'il faut retenir

| Notion | À retenir |
|---|---|
| Exception | Signal qui remonte jusqu'à un rattrapage, sinon le programme s'arrête |
| `raise`, `try ... with` | Lever, rattraper |
| `exception Nom of type` | En déclarer une |
| `failwith`, `invalid_arg` | Lever `Failure`, `Invalid_argument` |
| `Fun.protect` | Nettoyage garanti |
| `Lwt.catch` | Rattrapage d'une tâche |
