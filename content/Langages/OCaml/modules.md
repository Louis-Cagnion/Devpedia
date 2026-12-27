---
order: 8
---

# Les modules

Quand un programme grandit, les noms se bousculent : deux `vitesse`, trois `afficher`. Un **module** range des définitions sous un nom commun, comme un dossier range des fichiers. Vous en avez déjà utilisé un : dans `List.length`, `List` est le module des [listes](/?c=langages&s=ocaml&p=listes).

## Créer un module

`module Nom = struct ... end` définit un module. Entre `struct` et `end`, on écrit des [`let`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative) ordinaires. Le nom du module commence **obligatoirement par une majuscule**.

```ocaml
module Regles = struct                      (* début du module Regles *)
  let vitesse = 3                           (* un entier rangé dans le module *)
  let avancer position = position + vitesse (* dans le module, vitesse s'écrit seul *)
end                                         (* fin du module *)
```

Tapé en mode interactif (la commande `ocaml` seule, qui répond à chaque phrase terminée par `;;`), ce module reçoit la réponse suivante.

```text
module Regles : sig val vitesse : int val avancer : int -> int end
```

`sig ... end` est la **signature** du module : la liste des noms qu'il contient avec leur [type](/?c=langages&s=ocaml&p=inference-de-types). `val vitesse : int` se lit « un nom `vitesse`, un entier » ; `int -> int` désigne une fonction qui reçoit un entier et en rend un.

```text
Regles
 +-- vitesse : int
 +-- avancer : int -> int
```

## Accéder au contenu : le point

Hors du module, un nom s'écrit avec le module devant, suivi d'un point.

```ocaml
let pas = Regles.vitesse          (* 3 *)
let arrivee = Regles.avancer 10   (* 13 *)
let erreur = vitesse              (* refusé : Error: Unbound value vitesse *)
```

`Unbound value vitesse` signifie « aucune valeur ne porte le nom `vitesse` ici » : sans préfixe, le compilateur (le programme qui vérifie et traduit le code) ne regarde pas dans `Regles`.

| Endroit | Écriture | Résultat |
|---|---|---|
| Dans le module | `vitesse` | Accepté |
| Hors du module | `Regles.vitesse` | Accepté |
| Hors du module | `vitesse` | `Unbound value vitesse` |

## `open` : écrire les noms sans préfixe

`open Regles` rend tous les noms du module utilisables sans préfixe, **à partir de cette ligne**.

```ocaml
open Regles                        (* ouvre le module *)

let arrivee = avancer vitesse      (* 6 : avancer 3 *)
```

### `open` peut masquer un nom sans prévenir

Un nom déjà défini dans le fichier est **masqué** (caché par une nouvelle définition du même nom) quand le module ouvert contient ce nom. Il n'y a ni erreur ni avertissement avec les réglages par défaut.

```ocaml
module Regles = struct
  let vitesse = 3
end

let vitesse = 1                                   (* le nom du fichier *)
open Regles                                       (* apporte un autre vitesse *)

let () = print_endline (string_of_int vitesse)    (* affiche 3, et non 1 *)
```

`let () = ...` exécute une action au premier niveau du fichier, comme expliqué avec [`unit`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative). Le principe est celui d'un second `let vitesse` : la dernière définition lue l'emporte.

| Ordre des lignes | `vitesse` vaut |
|---|---|
| `let vitesse = 1` puis `open Regles` | `3` : le module masque le nom du fichier |
| `open Regles` puis `let vitesse = 1` | `1` : le `let` masque le nom du module |

Le masquage touche aussi les modules fournis avec OCaml. `Float`, le module des [nombres à virgule](/?c=donnees&s=representation-des-donnees&p=nombres-flottants), définit son propre `abs` (valeur absolue : le nombre sans son signe).

```ocaml
open Float            (* apporte le abs des nombres à virgule *)

let n = abs (-5)      (* refusé : abs attend désormais un float, pas un int *)
```

Un **avertissement** est un message du compilateur qui signale un code suspect sans le refuser. Celui de ce masquage porte le numéro 44 et il est désactivé par défaut. L'option `-w +44` l'active avec `ocamlc`, la commande qui compile un fichier.

```bash
ocamlc -w +44 -o jeu jeu.ml   # -w +44 : active l'avertissement ; -o : nom du programme
```

Sur le fichier de l'exemple `vitesse`, le message commence par `Warning 44 [open-shadow-identifier]` et se termine par `this open statement shadows the value identifier vitesse (which is later used)` : « ce `open` masque la valeur `vitesse`, utilisée ensuite ». Les autres numéros sont présentés avec les [avertissements](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques).

### Limiter la portée

La **portée** d'un nom est la partie du code où il est utilisable. Plusieurs écritures évitent d'ouvrir tout le fichier.

```ocaml
let a = Regles.(avancer vitesse)               (* noms ouverts entre les parenthèses : 6 *)
let b = let open Regles in avancer vitesse     (* ouverts dans toute l'expression : 6 *)

module R = Regles                              (* R : un nom court pour le même module *)
let c = R.avancer 0                            (* 3 *)
```

| Écriture | Portée des noms ouverts | Quand l'utiliser |
|---|---|---|
| `Regles.vitesse` | Aucune ouverture | Par défaut |
| `Regles.( ... )` | Entre les parenthèses | Une formule qui répète le préfixe |
| `let open Regles in ...` | L'expression qui suit `in` | Le corps d'une fonction |
| `module R = Regles` | Aucune ouverture : préfixe court | Un nom de module long |
| `open Regles` | Tout le reste du fichier | Un module conçu pour être ouvert |

## Un fichier est un module

Chaque fichier `.ml` forme à lui seul un module, qui porte son nom avec une majuscule : le contenu de `regles.ml` s'atteint par `Regles`. Aucun `struct ... end` n'est nécessaire.

Le fichier `regles.ml` contient les définitions.

```ocaml
let vitesse = 3                              (* sera lu comme Regles.vitesse *)
let avancer position = position + vitesse    (* sera lu comme Regles.avancer *)
```

Le fichier `jeu.ml`, dans le même dossier, les utilise.

```ocaml
let () = print_endline (string_of_int (Regles.avancer 10))   (* affiche 13 *)
```

On les compile ensemble depuis un [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal). Le fichier dont on dépend se place **en premier**.

```bash
ocamlc -o jeu regles.ml jeu.ml   # compile les deux fichiers dans le programme jeu
./jeu                            # lance le programme : affiche 13
```

| Commande | Résultat |
|---|---|
| `ocamlc -o jeu regles.ml jeu.ml` | Le programme `jeu` est produit |
| `ocamlc -o jeu jeu.ml regles.ml` | `Error: Unbound module Regles` : pas encore compilé quand `jeu.ml` est lu |
| `ocaml jeu.ml` | `Error: Unbound module Regles` : cette commande ne va pas chercher `regles.ml` |

La compilation écrit aussi des fichiers intermédiaires à côté des sources (`.cmi` et `.cmo`), que l'on peut supprimer : ils seront recréés.

## Module, `struct` du C, `import` de Python

Le mot `struct` existe aussi en C, avec un autre sens. Une [`struct` C](/?c=langages&s=c&p=variables#les-structures-struct) décrit la forme d'une donnée ; un module OCaml range des définitions.

| | Module OCaml | `struct` C |
|---|---|---|
| Contient | Des valeurs, des fonctions, des types, d'autres modules | Des champs (les cases d'une donnée) |
| Accès | `Regles.vitesse` | `regles.vitesse`, sur une variable de ce type |
| Écriture sans préfixe | `open` | Aucun équivalent |

Ce qui ressemble à la `struct` C en OCaml est l'[enregistrement](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques), un type à champs nommés. Du côté de Python, `open` se rapproche de [`from module import *`](/?c=langages&s=python&p=modules-et-environnements), qui peut lui aussi remplacer des noms sans le dire.

---

## Les pièges

| Piège | Ce qui se passe | Parade |
|---|---|---|
| Écrire un nom du module sans préfixe | `Unbound value` | Écrire `Regles.vitesse` |
| Nommer un module en minuscule | `Error: Syntax error` | Commencer par une majuscule |
| `open` après un `let` du même nom | Le nom du fichier est masqué en silence | Préfixer, ou activer l'avertissement 44 |
| `open Float` pour une seule fonction | `abs` change de type | `Float.nom`, ou une ouverture locale |
| Compiler les fichiers dans le désordre | `Unbound module` | Placer en premier le fichier utilisé par les autres |

## Bonnes pratiques

- Écrire le préfixe par défaut : le lecteur voit d'où vient chaque nom.
- Préférer `Regles.( ... )` ou `let open` à un `open` de tout le fichier.
- Ranger ensemble les définitions d'un même sujet, dans un module nommé d'après ce sujet.
- Lire la [documentation officielle sur les modules](https://ocaml.org/manual/moduleexamples.html) pour aller plus loin : signatures écrites à la main et modules paramétrés.

## Ce qu'il faut retenir

| Notion | À retenir |
|---|---|
| Module | Des définitions rangées sous un nom à majuscule : `module Regles = struct ... end` |
| Accès | `Regles.vitesse` ; `vitesse` seul est inconnu hors du module |
| `open` | Noms sans préfixe, mais masquage silencieux possible |
| Ouverture locale | `Regles.( ... )` et `let open Regles in` |
| Fichier | `regles.ml` est le module `Regles` |
| Signature | `sig ... end` liste les noms et leurs types |
