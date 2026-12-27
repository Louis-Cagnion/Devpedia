---
order: 9
---

# Les tâches Lwt et les événements du navigateur

Dix personnages avancent à l'écran pendant que le joueur en attrape un avec la souris. Un programme OCaml n'écrit pourtant qu'une ligne à la fois : **Lwt** lui permet de mener plusieurs activités en les découpant en petits pas. Ce chapitre montre comment les lancer, les mettre en pause, et attendre un geste du joueur.

## Le décor : OCaml dans le navigateur

Le **navigateur** est le programme qui affiche les pages web (Firefox, Chrome). Il n'exécute pas l'OCaml, mais un autre langage, [JavaScript](/?c=langages&s=javascript&p=javascript). L'outil [`js_of_ocaml`](https://ocsigen.org/js_of_ocaml/) traduit donc le programme OCaml en JavaScript.

| Nom | Rôle |
|---|---|
| **Bibliothèque** | Du code déjà écrit par d'autres, que le programme utilise |
| [`Lwt`](https://ocsigen.org/lwt/) | Bibliothèque des tâches |
| `js_of_ocaml` | Traducteur d'OCaml vers JavaScript |
| `js_of_ocaml-lwt` | Les fonctions Lwt propres au navigateur : pauses et événements |
| [`opam`](https://opam.ocaml.org) | L'outil qui installe les bibliothèques OCaml |

Les commandes suivantes se tapent dans un [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), dans le dossier qui contient le fichier `page.ml`.

```bash
opam install lwt js_of_ocaml js_of_ocaml-lwt   # installe les trois bibliothèques
# traduit page.ml en un fichier intermédiaire, page.byte
ocamlfind ocamlc -package js_of_ocaml-lwt -linkpkg -o page.byte page.ml
js_of_ocaml page.byte -o page.js               # traduit ce fichier en JavaScript
```

`ocamlfind` retrouve les bibliothèques nommées après `-package`, et `-linkpkg` les joint au résultat. La page web, écrite en [HTML](/?c=langages&s=html&p=html), charge ensuite `page.js`. Elle est faite d'**éléments** : un texte, un bouton, une image.

```html
<div id="boite">Attrapez-moi</div>   <!-- un élément de la page, nommé boite -->
<script src="page.js"></script>      <!-- charge le programme, après l'élément -->
```

Dans le navigateur, `print_endline` écrit dans la **console**, un panneau des outils de développement (touche `F12`) réservé aux messages du programme.

## Un seul fil pour toutes les tâches

Un **fil d'exécution** ([thread](/?c=langages&s=c&p=threads) en anglais) est une suite d'instructions exécutées l'une après l'autre. Une page web n'en a qu'un, comme expliqué avec [JavaScript](/?c=langages&s=javascript&p=asynchrone).

Une **tâche** Lwt est une activité gérée par la bibliothèque, et non par le système (le logiciel qui fait fonctionner la machine). Lwt signifie *light-weight threads*, « fils légers » : une tâche coûte peu à créer, qu'il y en ait dix ou dix mille. Toutes partagent le même fil.

| | Fil du système | Tâche Lwt |
|---|---|---|
| Qui choisit quand changer | Le système, à tout moment | La tâche, quand elle se met en pause |
| Exécution au même instant | Possible | Jamais dans une page |

C'est comme un cuisinier seul devant plusieurs casseroles : il remue l'une, et pendant qu'elle mijote, passe à la suivante.

```text
fil unique : [A : pas 1][B : pas 1]   libre   [A : pas 2][B : pas 2]   libre
                       ↑                     ↑
              A puis B se mettent en pause : le fil est rendu
```

## Lancer une tâche et la mettre en pause

```ocaml
open Js_of_ocaml_lwt                   (* donne accès à Lwt_js *)
open Lwt.Syntax                        (* active l'écriture let* *)

let rec marcher nom pas =              (* rec : la fonction s'appelle elle-même *)
  if pas > 3 then Lwt.return ()        (* fin : une tâche déjà terminée *)
  else (
    print_endline (nom ^ " : pas " ^ string_of_int pas);   (* ^ colle deux textes *)
    let* () = Lwt_js.sleep 0.2 in      (* pause de 0,2 seconde *)
    marcher nom (pas + 1))             (* la suite, après la pause *)

let () =
  Lwt.async (fun () -> marcher "A" 1); (* lance A sans attendre sa fin *)
  Lwt.async (fun () -> marcher "B" 1); (* lance B à son tour *)
  print_endline "les deux sont lancées"
```

`fun () -> ...` est une fonction sans nom, que [`Lwt.async`](https://ocsigen.org/lwt/latest/api/Lwt) se charge d'appeler. `let rec` introduit la [récursion](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur), qui remplace ici la boucle. Ce programme affiche :

```text
A : pas 1
B : pas 1
les deux sont lancées
A : pas 2
B : pas 2
A : pas 3
B : pas 3
```

`A` avance jusqu'à sa première pause, puis `Lwt.async` rend la main à la ligne suivante, qui lance `B`. Les deux marches semblent simultanées, alors qu'elles alternent des pas très courts séparés par des pauses.

### `unit` et `unit Lwt.t`

[`()`, de type `unit`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative), est la valeur « rien d'utile ». `unit Lwt.t` est une tâche qui **produira** `()` plus tard. La différence est celle entre un plat et le ticket qui permettra de le retirer.

| Écriture | Type | Sens |
|---|---|---|
| `()` | `unit` | La valeur, tout de suite |
| `Lwt.return ()` | `unit Lwt.t` | Une tâche déjà terminée |
| `Lwt_js.sleep 0.2` | `unit Lwt.t` | Une tâche terminée dans 0,2 seconde |

`let* x = tache in suite` attend la fin de `tache`, range son résultat dans `x`, puis exécute `suite`. La `suite` doit être elle aussi une tâche.

```ocaml
let pause () =
  let* () = Lwt_js.sleep 0.2 in   (* attend la fin de la pause *)
  print_endline "fini"            (* refusé : ceci est un unit, pas une tâche *)
```

Le compilateur (le programme qui vérifie et traduit le code) répond `This expression has type unit but an expression was expected of type 'a Lwt.t`. Il faut ajouter `; Lwt.return ()` à la dernière ligne. Ici, `'a` signifie « n'importe quel [type](/?c=langages&s=ocaml&p=inference-de-types) ».

| Construction | Règle |
|---|---|
| `a; b` | Exécute `a` (un `unit`) puis `b` ; l'ensemble a le type de `b` |
| `if c then x else y` | `x` et `y` ont le même type : deux tâches, ou deux valeurs |
| `if c then x` sans `else` | Vaut `else ()` : `x` doit être un `unit` |
| `let* () = tache in suite` | `suite` est une tâche |

## Piège : la tâche qui ne rend jamais la main

Lwt n'interrompt jamais une tâche : elle garde le fil jusqu'à une vraie attente. Voici la marche sans pause.

```ocaml
let rec marcher () =
  print_endline "un pas";   (* aucune attente entre deux tours *)
  marcher ()                (* recommence aussitôt, sans fin *)
```

La boucle ne s'arrête pas : les autres tâches ne sont jamais créées ou reprises, et le navigateur ne peut plus dessiner la page. Elle paraît figée.

| Écriture | La main est-elle rendue ? |
|---|---|
| `let* () = Lwt_js.sleep 0.2 in` | Oui, pendant 0,2 seconde |
| `let* () = Lwt.return () in` | Non : la tâche est déjà terminée, la suite continue aussitôt |
| `Lwt_js.sleep 0.2;` sans `let*` | Non : la pause est créée, mais personne ne l'attend |

La dernière écriture se compile, avec l'avertissement `Warning 10 [non-unit-statement]: this expression should have type unit` : ne le négligez pas.

## Arrêter une tâche

Une boucle récursive s'arrête quand l'une de ses branches ne se rappelle pas et rend `Lwt.return ()`, comme `marcher` après le troisième pas. [`Lwt.cancel`](https://ocsigen.org/lwt/latest/api/Lwt) l'arrête de l'extérieur.

```ocaml
let rec compter n =
  print_endline ("tour " ^ string_of_int n);
  let* () = Lwt_js.sleep 0.2 in      (* point où l'arrêt peut agir *)
  compter (n + 1)                    (* aucune branche de fin *)

let () =
  let tache = compter 1 in           (* lance le compteur et garde la tâche *)
  Lwt.async (fun () ->
    let* () = Lwt_js.sleep 0.5 in    (* laisse passer 0,5 seconde *)
    Lwt.cancel tache;                (* annule la tâche *)
    print_endline "compteur arrêté";
    Lwt.return ())
```

Le résultat est `tour 1`, `tour 2`, `tour 3`, puis `compteur arrêté`. La documentation de Lwt conseille d'éviter `Lwt.cancel` quand une condition d'arrêt dans la tâche suffit.

## Attendre un événement : `Lwt_js_events`

Un **événement** est un fait que le navigateur signale : bouton de la souris enfoncé (`mousedown`), relâché (`mouseup`), souris déplacée (`mousemove`). Leur fonctionnement est détaillé avec [JavaScript](/?c=langages&s=javascript&p=dom-et-evenements). Le [module](/?c=langages&s=ocaml&p=modules) [`Lwt_js_events`](https://ocsigen.org/js_of_ocaml/latest/api/js_of_ocaml-lwt/Js_of_ocaml_lwt/Lwt_js_events) les transforme en tâches.

| Fonction | Ce qu'elle fait | S'arrête seule ? |
|---|---|---|
| `mousedown element` | Attend le prochain appui | Oui, après un événement |
| `mouseup element` | Attend le prochain relâchement | Oui, après un événement |
| `mousemoves element f` | Appelle `f` à chaque déplacement | Non, jamais |

Le `s` final change tout : sans lui, une attente unique ; avec lui, une boucle. Pendant que `f` s'exécute, `mousemoves` ignore les nouveaux déplacements.

### Suivre un glissement

Un **glissement** consiste à appuyer, déplacer la souris, puis relâcher. Un **drapeau** (une case vraie ou fausse) retient si le bouton est enfoncé. Il est rangé dans une [référence](/?c=langages&s=ocaml&p=immuabilite-et-fonctions-pures) : `:=` la modifie, `!` la lit.

```ocaml
open Js_of_ocaml                       (* donne accès à Dom_html, les objets de la page *)
open Js_of_ocaml_lwt                   (* donne accès à Lwt_js_events *)
open Lwt.Syntax

let enfonce = ref false                (* le drapeau : bouton relâché au départ *)

let rec suivre_appuis element =
  let* _ = Lwt_js_events.mousedown element in            (* _ : événement ignoré *)
  enfonce := true;                                       (* lève le drapeau *)
  let* _ = Lwt_js_events.mouseup Dom_html.document in    (* sur la page entière *)
  enfonce := false;                                      (* baisse le drapeau *)
  suivre_appuis element                                  (* attend l'appui suivant *)

let installer element =
  Lwt.async (fun () -> suivre_appuis element);
  Lwt.async (fun () ->                                   (* une seule boucle *)
    Lwt_js_events.mousemoves Dom_html.document (fun _evenement _boucle ->
      if !enfonce then print_endline "glissement";       (* agit si le bouton est enfoncé *)
      Lwt.return ()))                                    (* la fonction rend une tâche *)

let () = installer (Dom_html.getElementById "boite")     (* l'élément de la page *)
```

`_evenement` et `_boucle` sont les deux valeurs que `mousemoves` fournit à la fonction : la description de l'événement et la boucle elle-même. Le tiret bas initial signale qu'on ne s'en sert pas.

`Dom_html.document` désigne la page entière. La souris peut quitter l'élément pendant le glissement : un relâchement hors de lui n'arriverait jamais à son écoute, le drapeau resterait levé et l'élément resterait collé à la souris.

### Événement ou minuterie ?

| Besoin | Attente | Exemple |
|---|---|---|
| Un geste du joueur, à un moment imprévisible | Un événement | Appui, relâchement |
| Un travail à intervalle régulier, sans le joueur | `Lwt_js.sleep` | Marche des personnages |

Un élément retiré de la page ne reçoit plus de geste : la tâche qui attend son événement reste suspendue pour toujours. Elle ne consomme rien, et seul `Lwt.cancel` l'arrête de l'extérieur.

### L'alternative : la fonction de rappel

On peut aussi confier au navigateur une fonction qu'il appellera à chaque événement (un *callback*, ou fonction de rappel), inscrite une seule fois.

```ocaml
let inscrire element =
  ignore                                        (* jette l'identifiant rendu *)
    (Dom_html.addEventListener
       element                                  (* l'élément écouté *)
       Dom_html.Event.mousedown                 (* le type d'événement *)
       (Dom_html.handler (fun _ ->              (* la fonction de rappel *)
          enfonce := true;
          Js._true))                            (* garde le comportement habituel *)
       Js._false)                               (* écoute ordinaire, sans "capture" *)
```

La [capture](/?c=langages&s=javascript&p=dom-et-evenements) est une autre phase d'écoute, inutile ici.

| | Suite de `let*` | Fonction de rappel |
|---|---|---|
| « Où en est-on ? » | La ligne en cours d'attente | Une variable à tenir à jour |
| Appui puis relâchement | Une seule fonction, dans l'ordre | Plusieurs fonctions |
| Après chaque geste | Relancer par récursion | Rien à relancer |

## Piège : empiler les écoutes

Chaque attente inscrit son propre **écouteur** (une fonction que le navigateur prévient) sur la cible. `mousedown` retire le sien à l'arrivée de l'événement. Mais deux attentes en cours réagissent toutes deux au même appui.

```ocaml
let rec fautif element =
  let* _ = Lwt_js_events.mousedown element in
  Lwt.async (fun () ->                  (* une nouvelle boucle à CHAQUE appui *)
    Lwt_js_events.mousemoves element (fun _ _ ->
      if !enfonce then print_endline "glissement";   (* silencieuse, mais vivante *)
      Lwt.return ()));
  fautif element
```

Après trois appuis, trois boucles écoutent les déplacements. Le `if` les rend seulement muettes, sans les arrêter.

| Appuis | Version `fautif` | Version `installer` |
|---|---|---|
| 1 | 1 boucle | 1 boucle |
| 3 | 3 boucles | 1 boucle |
| 100 | 100 boucles | 1 boucle |

## Un réglage partagé par plusieurs tâches

Une référence définie au niveau du fichier est commune à toutes les tâches. Qui la modifie change la vitesse de son évolution.

```ocaml
let vitesse = ref 1.0               (* réglage commun, un nombre à virgule *)

let rec accelerer n =
  if n > 3 then Lwt.return ()       (* trois tours, puis fin *)
  else (
    vitesse := !vitesse +. 0.1;     (* +. : addition des nombres à virgule *)
    let* () = Lwt_js.sleep 0.1 in
    accelerer (n + 1))
```

| Qui exécute `accelerer 1` | Valeur finale de `vitesse` |
|---|---|
| Une seule tâche dédiée | 1,3 |
| Deux personnages | 1,6 |
| Dix personnages | 4,0 |

Pour un rythme indépendant du nombre de personnages, confiez le réglage à une tâche unique.

De même, vérifier une condition en boucle avec une pause minuscule la teste un très grand nombre de fois pour un seul résultat utile. Pour compter une durée, lancez la tâche à l'endroit même où l'état change.

```ocaml
let geler () =
  print_endline "gelé";             (* le changement d'état a lieu ici *)
  Lwt.async (fun () ->
    let* () = Lwt_js.sleep 10.0 in  (* la durée part de ce changement *)
    print_endline "dégelé";
    Lwt.return ())
```

| Méthode | Précision | Coût |
|---|---|---|
| Tâche lancée au changement | La durée demandée | Une seule attente |
| Vérification toutes les N secondes | Jusqu'à N secondes de décalage | Un test à chaque tour |

---

## Les pièges

| Piège | Ce qui se passe | Parade |
|---|---|---|
| Boucle sans attente | La page se fige | `let* () = Lwt_js.sleep ... in` à chaque tour |
| `Lwt_js.sleep` sans `let*` | Aucune pause | Traiter l'avertissement 10 |
| Terminer une tâche par un `unit` | Erreur de type | Finir par `Lwt.return ()` |
| `mouseup` écouté sur l'élément | Relâchement manqué hors de lui | Écouter `Dom_html.document` |
| `mousemoves` relancé à chaque appui | Les boucles s'empilent | La lancer une fois par élément |
| Réglage commun modifié par chaque tâche | Il évolue d'autant plus vite | Le confier à une seule tâche |

## Bonnes pratiques

- Prévoir pour chaque boucle récursive une attente et, si elle doit finir, une branche d'arrêt.
- Attendre un événement pour un geste, et le temps pour un travail régulier.
- Installer les boucles d'écoute à un seul endroit, exécuté une fois par élément.
- Lire les avertissements du compilateur avant de tester dans la page.

## Ce qu'il faut retenir

| Notion | À retenir |
|---|---|
| Tâche Lwt | Activité légère ; toutes partagent le seul fil de la page |
| `unit Lwt.t` | Une tâche qui produira `()` plus tard |
| `let*` | Attend une tâche, puis exécute la suite |
| `Lwt.async` | Lance une tâche sans attendre sa fin |
| `Lwt_js.sleep` | Met la seule tâche en pause et rend la main |
| `mousedown`, `mouseup` | Attendent un événement, une fois |
| `mousemoves` | Boucle sans fin : à lancer une seule fois |
