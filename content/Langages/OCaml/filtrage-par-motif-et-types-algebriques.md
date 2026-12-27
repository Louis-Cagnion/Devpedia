---
order: 3
---

# Filtrage par motif et types algébriques

## Les types variants (sum types)

Un **type variant** énumère toutes les formes possibles d'une valeur, chacune pouvant porter ses propres données :

```ocaml
type forme =
  | Cercle of float                    (* rayon *)
  | Rectangle of float * float         (* largeur, hauteur *)
  | Triangle of float * float * float  (* trois côtés *)
```

Une valeur de type `forme` est **exactement une** de ces trois possibilités, jamais un mélange ni autre chose, contrairement à une classe de base avec héritage (cf. chapitre [Héritage et polymorphisme](/?c=langages-de-programmation&s=cpp&p=heritage-et-polymorphisme), rubrique [C++](/?c=langages-de-programmation&s=cpp&p=cpp)), où l'ensemble des sous-classes possibles reste ouvert : n'importe qui peut en ajouter une nouvelle ailleurs dans le code.

## Le filtrage par motif (`match`)

`match` décompose une valeur selon sa forme, et extrait directement les données qu'elle porte :

```ocaml
let aire forme =
  match forme with
  | Cercle rayon -> Float.pi *. rayon *. rayon
  | Rectangle (largeur, hauteur) -> largeur *. hauteur
  | Triangle (a, b, c) ->
      let s = (a +. b +. c) /. 2.0 in
      sqrt (s *. (s -. a) *. (s -. b) *. (s -. c))
```

Comparé à un `switch` (cf. chapitre [Les conditions](/?c=langages-de-programmation&s=c&p=conditions), rubrique C), la différence n'est pas seulement esthétique : chaque branche **extrait** directement `rayon`, ou `largeur` et `hauteur`, sans accès manuel à des champs (`forme.rayon`) ni distinction de type au préalable.

## L'exhaustivité vérifiée à la compilation

Si une branche est oubliée, le compilateur OCaml le signale de lui-même, sans qu'il faille écrire le moindre test pour s'en rendre compte :

```ocaml
let aire_incomplete forme =
  match forme with
  | Cercle rayon -> Float.pi *. rayon *. rayon
  | Rectangle (largeur, hauteur) -> largeur *. hauteur
  (* Warning 8: ce filtrage n'est pas exhaustif -- le cas Triangle n'est pas couvert *)
```

Ce n'est qu'un **avertissement** par défaut (le programme compile quand même), mais un projet sérieux active en général l'option qui transforme ce type d'avertissement en erreur bloquante, faisant ainsi de l'exhaustivité une garantie, pas une simple suggestion. C'est une différence structurelle majeure avec un `switch`/`if-elif` en [C](/?c=langages-de-programmation&s=c&p=c), [PHP](/?c=langages-de-programmation&s=php&p=php) ou [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript) : un cas oublié y compile sans le moindre avertissement, et échoue seulement à l'**exécution**, si et seulement si ce cas précis se présente un jour en production, l'un des échecs silencieux les plus coûteux à diagnostiquer, puisqu'il ne se manifeste que des mois après l'écriture du code, sur une entrée que personne n'avait anticipée. En OCaml, ajouter un nouveau cas à un type variant (`Losange of float`) fait immédiatement remonter, dès la compilation, **chaque** `match` du programme entier qui devrait être mis à jour pour le gérer.

## Les autres formes de motifs

Un **motif** est la forme écrite à gauche de `->`, à laquelle la valeur est comparée. Le motif `_` accepte n'importe quoi sans lui donner de nom.

```ocaml
type forme =
  | Cercle of float                      (* un nombre : le rayon *)
  | Rectangle of float * float           (* deux nombres : largeur et hauteur *)

let largeur f =
  match f with
  | Rectangle (l, _) -> l                (* _ ignore la hauteur *)
  | Cercle r -> 2.0 *. r                 (* le diamètre ; *. multiplie des flottants *)

type interrupteur = Eteint | Allume

let bilan a b =
  match a, b with                        (* deux valeurs filtrées à la fois *)
  | Allume, Allume -> "les deux"         (* un cas par couple de valeurs *)
  | Eteint, Eteint -> "aucun"
  | _ -> "un seul"                       (* tous les autres couples *)

type point = Point of float * float

let somme p =
  let Point (x, y) = p in                (* un motif s'écrit aussi dans un let *)
  x +. y                                 (* +. additionne des flottants *)
```

Les opérateurs à point sont expliqués avec les [entiers et les flottants](/?c=langages&s=ocaml&p=inference-de-types). Un `_` final a un coût : si un troisième constructeur est ajouté à `interrupteur`, il l'absorbe et l'avertissement 8 ne paraît plus. Écrire chaque couple est plus sûr.

### Un cas oublié plante à l'exécution

```ocaml
type couleur = Rouge | Vert | Orange

let code =
  match Orange with     (* avertissement 8 à la compilation : Orange n'est pas traité *)
  | Rouge -> 1
  | Vert -> 2           (* à l'exécution : Match_failure, qui arrête le programme *)
```

### Chaque constructeur a son nombre de valeurs

Un **constructeur** est un des noms d'un type variant (`Cercle`, `Rectangle`). Son **arité**, le nombre de valeurs qu'il porte, est fixe : `Rectangle 2.0` est refusé (`The constructor Rectangle expects 2 argument(s), but is applied here to 1 argument(s)`), et `Cercle` seul l'est aussi.

Donner à chaque constructeur ses propres valeurs évite de passer à une fonction des arguments que certains cas n'utilisent pas.

```ocaml
type commande =
  | Ajouter of string                  (* un nom *)
  | Permuter of string * string        (* deux noms *)
  | Retirer of string                  (* un nom *)
```

### Nommer le type d'un élément de page

[Tyxml](https://ocsigen.org/tyxml/) construit des pages web en OCaml avec des types vérifiés ; [Eliom](https://ocsigen.org/eliom/) est un cadriciel (une base toute faite d'application) web qui s'en sert. Dans une déclaration de type, un élément `div` (un bloc d'une page) s'écrit sans `[> ... ]` :

```ocaml
open Eliom.Content                      (* rend le nom court Html disponible *)

type zone = {                           (* un enregistrement : des valeurs nommées *)
  boite : Html_types.div Html.elt;      (* accepté *)
}
```

| Écriture ou mélange | Résultat |
|---|---|
| `[> Html_types.div ] Html.elt` dans un `type` | `Error: A type variable is unbound in this type declaration` : cette forme, affichée pour une expression, contient un type laissé ouvert |
| Un `Tyxml.Html.elt` là où un `Eliom.Content.Html.elt` est attendu | Refusé : ce sont deux types différents pour le compilateur |

## Le type `option`, une alternative structurelle à `null`

`option` est lui-même un type variant, déjà défini dans la bibliothèque standard :

```ocaml
type 'a option = None | Some of 'a
```

```ocaml
let trouver_utilisateur id =
  if id = 42 then Some "Alice" else None

match trouver_utilisateur 42 with
| Some nom -> print_endline nom
| None -> print_endline "Utilisateur introuvable"
```

La différence avec `None` en [Python](/?c=langages-de-programmation&s=python&p=python) (cf. chapitre [Les variables](/?c=langages-de-programmation&s=python&p=variables) pour `is None`) est que le compilateur **force** à traiter le cas `None` : le type d'une fonction qui peut ne rien trouver est explicitement `string option`, jamais simplement `string`. Il est donc impossible d'oublier de vérifier l'absence de valeur sans que le compilateur ne le signale, là où un [`NullPointerException`](https://docs.oracle.com/en/java/) ou un `TypeError: 'NoneType' object is not subscriptable` en [Python](/?c=langages-de-programmation&s=python&p=python) n'apparaît qu'à l'exécution, sur le chemin de code précis qui l'a oublié.

### Garder le meilleur candidat d'une série

Pour retenir la meilleure valeur vue jusqu'ici, on range un `option` dans une [référence](/?c=langages&s=ocaml&p=immuabilite-et-fonctions-pures) (`ref`, une case modifiable). `None` veut dire « pas encore de valeur ».

```ocaml
let meilleur = ref None                    (* aucune annotation nécessaire *)

let proposer nom score =
  match !meilleur with                     (* ! lit le contenu de la case *)
  | None -> meilleur := Some (nom, score)  (* premier candidat : pris sans comparaison *)
  | Some (_, ancien) ->
      if score > ancien then meilleur := Some (nom, score)  (* mieux : on remplace *)

let () = proposer "Ana" 5                  (* Some ("Ana", 5) *)
let () = proposer "Bob" 8                  (* Some ("Bob", 8) *)
let () = proposer "Cid" 3                  (* inchangé *)
```

Le premier `proposer` fixe le type de la case : `(string * int) option ref`. Avec une série vide, elle reste à `None`.

| Point | Explication |
|---|---|
| Un `int option` ne remplace jamais un `int` | `Some 8 + 1` est refusé, même si la valeur est bien présente : il faut un `match` qui traite `None` |
| `option` ne protège que ce qu'il enveloppe | Une valeur liée au score (ici le nom) se range dans le même `Some`, sinon il faut penser à la mettre à jour en même temps |
| Variante : partir d'un repère très grand ou très petit (`min_int`, le plus petit `int`) | Elle marche, mais le cas « rien trouvé » ne se voit pas dans le type |

## Les avertissements du compilateur

Un **avertissement** signale un code suspect sans bloquer la compilation. Chacun a un numéro. Certains sont désactivés au départ, et le problème reste alors invisible.

| Numéro | Signale | Avec `ocamlc` seul |
|---|---|---|
| 8 | Un `match` non exhaustif | Activé |
| 26 | Une variable locale inutilisée | Activé |
| 27 | Un paramètre ou un motif inutilisé | Désactivé |
| 32 | Une valeur jamais utilisée et non exportée par le fichier | Désactivé |
| 33 | Un `open` inutilisé (`open` permet d'écrire les noms d'un module, un groupe de noms, sans préfixe) | Désactivé |

La [variable d'environnement](/?c=langages&s=bash&p=variables-denvironnement) (un réglage transmis aux programmes lancés) [`OCAMLPARAM`](https://ocaml.org/manual/comp.html) ajoute des options à chaque appel du compilateur, y compris ceux lancés par [`make`](/?c=langages&s=c&p=makefiles), un outil qui enchaîne les commandes de construction d'un projet :

```bash
# _ : valeur vide avant les réglages ; w=+26+... : active ces avertissements
OCAMLPARAM="_,w=+26+27+32+33" make
```

Un projet peut activer d'autres réglages que ceux du tableau. Pour ignorer volontairement une valeur, la nommer `_` ou commencer son nom par un tiret bas (`_hauteur`).

---

## Les pièges

| Piège | Ce qui se passe | Parade |
|---|---|---|
| Laisser un `match` non exhaustif en simple avertissement | `Match_failure` à l'exécution quand le cas oublié arrive | Transformer l'avertissement 8 en erreur (option `-w @8`) |
| Terminer par `_` par confort | Un nouveau constructeur est absorbé sans avertissement | Lister les cas |
| Se fier à l'absence d'avertissement | Le 27 et le 33 sont désactivés avec `ocamlc` seul | Les activer |
| Mettre à jour un `option` sans la valeur qui l'accompagne | Les deux se contredisent | Les ranger dans le même `Some` |

## Bonnes pratiques

- Activer l'option qui transforme un `match` non exhaustif en erreur de compilation.
- Utiliser `option` plutôt qu'une valeur qui pourrait être absente sans que le type le signale.
- Donner à chaque constructeur seulement les valeurs dont son cas a besoin.
- Préfixer par `_` une valeur volontairement ignorée.

## Ce qu'il faut retenir

| Notion | À retenir |
|---|---|
| Type variant | Il énumère toutes les formes possibles d'une valeur : `type ... = \| ...` |
| `match ... with` | Il décompose une valeur et extrait ses données |
| Exhaustivité | Un cas oublié est signalé avant l'exécution |
| `option` | `Some` ou `None` : remplace `null` et oblige à traiter l'absence |
| Motifs | `_`, couples (`match a, b with`) et `let` acceptent aussi des motifs |
