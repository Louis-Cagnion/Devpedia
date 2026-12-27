---
order: 10
---

# Documenter son code

Six mois après, que rend `distance` : des pixels, des mètres ? Un **commentaire de documentation** le dit juste au-dessus de la fonction, et un outil le transforme en pages web. Ce chapitre montre comment l'écrire et où le placer pour qu'il ne se perde pas.

## Deux sortes de commentaires

Un **commentaire** est un texte que le compilateur (le programme qui vérifie et traduit le code) ignore. En OCaml, un seul caractère les distingue.

| Écriture | Nom | Repris dans la documentation | Sert à |
|---|---|---|---|
| `(* ... *)` | Commentaire ordinaire | Non | Expliquer un passage du code |
| `(** ... *)` | Commentaire de documentation | Oui | Dire ce que fait une définition à qui l'utilise |

Une **définition** donne un nom à une valeur ou à une fonction avec [`let`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative).

## Écrire un commentaire de documentation

Créez un fichier `geo.ml`. La première phrase sert de **résumé** : elle apparaît seule dans la liste de toutes les valeurs.

```ocaml
(** Outils de géométrie pour le jeu. *)

(** Distance entre deux points. Les points sont des couples.
    @param a le premier point, [(x, y)] en pixels
    @param b le second point, même forme
    @return la distance en pixels *)
let distance (xa, ya) (xb, yb) = hypot (xb -. xa) (yb -. ya)   (* hypot : la longueur *)

(** Rayon d'un personnage, en pixels. *)
let rayon = 25.                                                (* un nombre à virgule *)

(** Racine carrée d'un entier.
    @raise Invalid_argument si [n] est négatif *)
let racine n =
  if n < 0 then invalid_arg "racine"       (* signale un argument sans sens *)
  else sqrt (float n)                      (* sqrt : racine carrée *)
```

Le premier commentaire, suivi d'une ligne vide, décrit le [module](/?c=langages&s=ocaml&p=modules) `Geo`, c'est-à-dire le fichier entier. `invalid_arg` lève une [exception](/?c=langages&s=ocaml&p=exceptions) ; les opérateurs à point (`-.`) sont ceux des [flottants](/?c=langages&s=ocaml&p=inference-de-types).

Les mots commençant par `@` sont des **étiquettes** : elles rangent une information précise.

| Étiquette ou marque | Contenu |
|---|---|
| `@param nom` | Ce que contient un paramètre (une donnée reçue) : forme, unité |
| `@return` | La valeur rendue |
| `@raise Nom` | Une exception que la fonction peut lever, et quand |
| `@since 1.0` | La version du programme qui a apporté la définition |
| `@see <https://ocaml.org> le site` | Un renvoi vers une page |
| `[x + 1]` | Du code, affiché comme tel |
| `{b important}` | Du texte en gras |

## Où placer le commentaire

La règle : **juste au-dessus** de la définition, sans ligne vide.

| Position du `(** ... *)` | Ce que produit `ocamldoc` |
|---|---|
| Collé au-dessus d'un `let` | La description de cette définition |
| Séparé du `let` par une ligne vide | Un texte isolé sur la page : la définition reste sans description |
| Collé sur la toute première définition du fichier | La description du module : la définition reste sans description |
| Au-dessus de `let () = ...` | Rien : cette ligne ne définit aucun nom |

`let () = ...` exécute une action sans nommer de résultat : commentez-la avec `(* ... *)`.

Le troisième cas surprend le plus. Voici la parade : un commentaire de tête, puis une ligne vide.

```ocaml
(** Réglages du jeu. *)

(** Vitesse, en pixels par pas. *)
let vitesse = 3                      (* sans le commentaire de tête, sa fiche serait vide *)
```

## Produire les pages : `ocamldoc`

[`ocamldoc`](https://ocaml.org/manual/ocamldoc.html) est installé avec OCaml. Les commandes se tapent dans un [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), dans le dossier de `geo.ml`.

```bash
mkdir doc                       # crée le dossier qui recevra les pages
ocamldoc -html -d doc geo.ml    # -html : des pages web ; -d : le dossier de sortie
```

Ouvrez ensuite `doc/index.html` dans un navigateur (le programme qui affiche les pages web). La page du module `Geo` montre pour `distance` :

```text
val distance : float * float -> float * float -> float
    Distance entre deux points. Les points sont des couples.
    Returns la distance en pixels
```

La première ligne est le [type](/?c=langages&s=ocaml&p=inference-de-types), que l'outil déduit seul : inutile de le répéter dans le commentaire.

**Les `@param` d'une fonction n'apparaissent pas** dans cette page : `ocamldoc` les accepte sans les afficher. Une information indispensable au lecteur va donc aussi dans le texte principal.

| Situation | Comportement |
|---|---|
| Le fichier contient une erreur de type | Aucune page : `ocamldoc` vérifie le code avant |
| Le fichier utilise une bibliothèque (du code écrit par d'autres) | `Error: Unbound module` |
| Même fichier avec `ocamlfind ocamldoc -package lwt ...` | Les pages sont produites (`lwt` : la bibliothèque à nommer) |
| Option `-man` à la place de `-html` | Des pages lisibles dans un terminal |

`ocamlfind` retrouve les bibliothèques installées. L'autre générateur officiel, [`odoc`](https://ocaml.github.io/odoc/), lit les mêmes commentaires `(** ... *)`.

## Repérer un commentaire perdu

Le compilateur peut signaler un commentaire de documentation qu'il ne sait rattacher à rien, avec l'**avertissement** 50 (un message qui ne bloque pas la compilation), désactivé par défaut.

```ocaml
let x = 1 (** un *) + 2    (* commentaire au milieu d'un calcul *)
```

```bash
ocamlc -w +50 -c geo.ml    # -w +50 : active l'avertissement ; -c : sans créer de programme
```

Le message est `Warning 50 [unexpected-docstring]: unattached documentation comment (ignored)`. Il ne signale pas la ligne vide entre un commentaire et son `let` : ce cas se voit sur la page produite.

---

## Les pièges

| Piège | Ce qui se passe | Parade |
|---|---|---|
| `(*` au lieu de `(**` | Absent de la documentation | Deux étoiles à l'ouverture |
| Ligne vide avant le `let` | La définition reste sans description | Coller le commentaire |
| Pas de commentaire de tête | La fiche de la première définition part dans le module | Décrire le module, puis une ligne vide |
| Tout dire dans `@param` | `ocamldoc` ne l'affiche pas | Mettre l'essentiel dans le texte |
| Commentaire sur `let () = ...` | Il n'apparaît pas | `(* ... *)` |

## Bonnes pratiques

- Une première phrase courte, lisible seule.
- Dire l'unité et la forme des données : pixels, secondes, couple `(x, y)`.
- Signaler chaque exception avec `@raise`.
- Ouvrir la page produite pour vérifier que chaque définition a sa description.

## Ce qu'il faut retenir

| Notion | À retenir |
|---|---|
| `(** ... *)` | Commentaire de documentation, collé au-dessus de la définition |
| Résumé | La première phrase |
| Étiquettes | `@param`, `@return`, `@raise` |
| `ocamldoc -html -d doc fichier.ml` | Produit les pages web |
| `-w +50` | Signale certains commentaires perdus |
