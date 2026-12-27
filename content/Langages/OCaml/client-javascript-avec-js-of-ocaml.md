---
order: 12
---

# Le client compilé en JavaScript (27/12/2026)

Le navigateur n'exécute pas l'OCaml. L'outil [`js_of_ocaml`](https://ocsigen.org/js_of_ocaml/) le traduit en [JavaScript](/?c=langages&s=javascript&p=javascript). Ce chapitre compare ce choix avec le JavaScript écrit à la main, puis montre comment se servir d'une classe CSS comme mémoire.

## Client, compilation

Le **client** est la partie d'un programme qui s'exécute dans le navigateur, chez l'utilisateur. **Compiler**, c'est traduire un code source avant de l'exécuter.

```text
page.ml  --ocamlfind ocamlc-->  page.byte  --js_of_ocaml-->  page.js  --> navigateur
(OCaml)                         (intermédiaire)              (JavaScript)
```

L'installation est décrite avec les [tâches Lwt](/?c=langages&s=ocaml&p=lwt-et-evenements).

## OCaml compilé ou JavaScript à la main ?

Voici la même faute dans les deux langages : donner un texte à une fonction qui attend un nombre.

```ocaml
let doubler (n : int) = n * 2      (* n doit être un entier *)
let resultat = doubler "3"         (* refusé avant toute exécution *)
```

Le compilateur répond `This expression has type string but an expression was expected of type int`, et aucun fichier n'est produit.

```javascript
function doubler(n) { return n * 2; }  // aucun type annoncé
console.log(doubler("3"));             // affiche 6 : le texte est converti en silence
console.log(doubler("a"));             // affiche NaN : "pas un nombre", sans erreur
console.log((5).x);                    // affiche undefined : propriété absente, sans erreur
```

`console.log` écrit dans la console, le panneau des messages du navigateur. En JavaScript, ces fautes n'apparaissent que quand la ligne s'exécute, chez l'utilisateur, ou pas du tout.

| | JavaScript à la main | OCaml avec `js_of_ocaml` |
|---|---|---|
| Étape de compilation | Aucune | Obligatoire à chaque modification |
| Vérification des types avant exécution | Aucune | Complète |
| Fichier livré | Celui que vous avez écrit | Produit, plus gros |
| Noms de vos variables | Conservés | En général perdus |
| Appeler une fonction du navigateur | Directement | Par une écriture spéciale |

### La taille

Mesure du 27/12/2026 sur un programme d'une ligne, `let () = print_endline "bonjour"` :

| Fichier | Taille en octets (un octet : environ une lettre) |
|---|---|
| `console.log(1)` écrit à la main | 15 |
| JavaScript produit | 28 670 |
| Produit avec `--pretty` (mise en forme lisible) | 63 077 |

Le fichier produit embarque le **moteur d'exécution** : le code dont tout programme OCaml a besoin pour fonctionner. Le coût est donc surtout fixe, et le fichier grossit ensuite avec les bibliothèques utilisées.

## Parler au navigateur

La page est faite d'**éléments** (un texte, un bouton, une image), écrits en [HTML](/?c=langages&s=html&p=html). `js_of_ocaml` les rend accessibles avec une écriture à part, fournie par `js_of_ocaml-ppx` (une extension du compilateur).

| Écriture OCaml | Équivalent JavaScript | Sens |
|---|---|---|
| `boite##.offsetWidth` | `boite.offsetWidth` | Lire une propriété (une valeur de l'élément) |
| `boite##.classList##add c` | `boite.classList.add(c)` | Appeler une méthode (une action de l'élément) |
| `Js.string "infecte"` | `"infecte"` | Convertir un texte OCaml en texte JavaScript |
| `Js.to_bool v` | `v` | Convertir un booléen (vrai ou faux) JavaScript en `bool` |

Les deux langages n'ont pas les mêmes textes ni les mêmes booléens, d'où ces conversions.

## Une classe CSS comme mémoire d'état

Une **classe** est une étiquette posée sur un élément, que le [CSS](/?c=langages&s=css&p=css) (le langage de mise en forme des pages) utilise pour choisir son apparence. Elle reste sur l'élément d'un tour de boucle à l'autre : elle peut donc retenir un **état**, par exemple « ce personnage est déjà infecté ».

La page `index.html` :

```html
<style>.infecte { color: green }</style>        <!-- apparence de la classe -->
<div id="boite"><span>a</span></div>            <!-- un élément boite, avec un enfant -->
<script src="page.js"></script>                 <!-- le programme, après l'élément -->
```

Le programme `page.ml` :

```ocaml
open Js_of_ocaml                                   (* donne accès à Js et Dom_html *)

let boite = Dom_html.getElementById "boite"        (* l'élément de la page *)
let classe = Js.string "infecte"                   (* le nom de la classe *)

let infecter () =
  if Js.to_bool (boite##.classList##contains classe) then   (* déjà marqué ? *)
    print_endline "déjà infecté"
  else (
    boite##.classList##add classe;                 (* pose la mémoire et la couleur *)
    print_endline "infecté")

let () =
  infecter ();                                     (* premier contact *)
  infecter ();                                     (* second contact *)
  boite##.classList##remove classe;                (* guérison *)
  infecter ()                                      (* de nouveau possible *)
```

On le compile dans un [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal).

```bash
# ocamlfind trouve les bibliothèques et l'extension ppx
ocamlfind ocamlc -package js_of_ocaml,js_of_ocaml-ppx -linkpkg -o page.byte page.ml
js_of_ocaml page.byte -o page.js                   # traduit en JavaScript
```

La console affiche `infecté`, `déjà infecté`, puis `infecté`. Une classe se lit, se pose et se retire : aucune variable à tenir à côté de l'élément.

| | Variable OCaml | Classe CSS |
|---|---|---|
| Lien avec l'élément | À tenir vous-même | Porté par l'élément |
| Effet visible | Aucun | L'apparence change aussitôt |
| Disparaît au rechargement de la page | Oui | Oui |

La [liste des enfants](/?c=langages&s=javascript&p=html-elements) d'un élément et ses [mesures](/?c=langages&s=javascript&p=html-elements) (`offsetLeft`, `offsetTop` : sa position dans la page) se lisent de la même façon.

## La version Eliom : `Html.Manip`

[Eliom](https://ocsigen.org/eliom/) est un cadriciel (une base toute faite d'application web) qui écrit le serveur (le programme qui envoie les pages) et le client en OCaml. Ses fonctions prennent directement du texte OCaml, sans conversion.

```ocaml
open%client Eliom.Content                      (* %client : pour le navigateur *)

let%client infecter (personnage : Html_types.div Html.elt) =   (* un élément div *)
  if not (Html.Manip.Class.contain personnage "infecte") then  (* contain rend un bool *)
    Html.Manip.Class.add personnage "infecte"

let%client soigner (personnage : Html_types.div Html.elt) =
  Html.Manip.Class.remove personnage "infecte"  (* retire la marque *)

let%client compter (zone : Html_types.div Html.elt) =
  let enfants : Html_types.div Html.elt list =
    Html.Manip.children zone in                 (* les éléments contenus dans la zone *)
  List.length                                   (* combien sont infectés *)
    (List.filter (fun e -> Html.Manip.Class.contain e "infecte") enfants)
```

Ce code se place dans un fichier `.eliom`. Un `div` est un bloc de la page. L'écriture des types est détaillée avec les [types d'éléments](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques) ; `List.filter` avec les [fonctions d'ordre supérieur](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur).

| Fonction | Effet |
|---|---|
| `Html.Manip.Class.contain e c` | `true` si l'élément porte la classe |
| `Html.Manip.Class.add e c` | Pose la classe, sans doublon |
| `Html.Manip.Class.remove e c` | La retire, sans erreur si elle est absente |
| `Html.Manip.children e` | La liste des éléments enfants |

`Html.Manip` agit sur un élément précis de la page, créé avec `Html.D`. Avec `Html.F` (un élément décrit sans identité propre), il échoue à l'exécution avec le message `Cannot call ... on an element with functional semantics`.

---

## Les pièges

| Piège | Ce qui se passe | Parade |
|---|---|---|
| Croire le JavaScript vérifié | Une faute attend l'exécution | Tester chaque chemin, ou typer avec OCaml |
| Oublier de recompiler | La page exécute l'ancien code | Recompiler après chaque modification |
| Texte OCaml passé à une méthode JavaScript | Erreur de type | `Js.string` |
| Oublier `js_of_ocaml-ppx` | La compilation refuse `##.` | L'ajouter à `-package` |
| `Html.Manip` sur un élément `Html.F` | Erreur à l'exécution | Créer l'élément avec `Html.D` |

## Bonnes pratiques

- Écrire en OCaml un programme dont les erreurs de type coûteraient cher ; un petit script de quelques lignes reste plus simple en JavaScript.
- Ne pas modifier le fichier `.js` produit : il est réécrit à la compilation suivante.
- Ranger un état propre à un élément dans une classe quand il change aussi son apparence.
- Définir le nom d'une classe une seule fois, dans une valeur.

## Ce qu'il faut retenir

| Notion | À retenir |
|---|---|
| `js_of_ocaml` | Traduit l'OCaml en JavaScript |
| Avantage | Les types sont vérifiés avant l'exécution |
| Prix | Une compilation, un fichier plus gros, des noms illisibles |
| `##.` et `##` | Propriété et méthode d'un objet JavaScript |
| Classe CSS | Mémoire d'état portée par l'élément |
