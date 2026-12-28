---
order: 12
---

# The client compiled to JavaScript (27/12/2026)

The browser does not run OCaml. The [`js_of_ocaml`](https://ocsigen.org/js_of_ocaml/) tool translates it into [JavaScript](/?c=langages&s=javascript&p=javascript). This chapter compares this choice with hand-written JavaScript, then shows how to use a CSS class as memory.

## Client, compilation

The **client** is the part of a program that runs in the browser, on the user's side. **Compiling** means translating source code before running it.

```text
page.ml  --ocamlfind ocamlc-->  page.byte  --js_of_ocaml-->  page.js  --> browser
(OCaml)                         (intermediate)               (JavaScript)
```

Installation is described with [Lwt tasks](/?c=langages&s=ocaml&p=lwt-et-evenements).

## Compiled OCaml or hand-written JavaScript?

Here is the same mistake in both languages: giving a text to a function that expects a number.

```ocaml
let double (n : int) = n * 2       (* n must be an integer *)
let result = double "3"            (* rejected before any execution *)
```

The compiler replies `This expression has type string but an expression was expected of type int`, and no file is produced.

```javascript
function double(n) { return n * 2; }   // no declared type
console.log(double("3"));              // prints 6: the text is converted silently
console.log(double("a"));              // prints NaN: "not a number", no error
console.log((5).x);                    // prints undefined: missing property, no error
```

`console.log` writes in the console, the browser's message panel. In JavaScript, these mistakes only appear when the line runs, on the user's side, or not at all.

| | Hand-written JavaScript | OCaml with `js_of_ocaml` |
|---|---|---|
| Compilation step | None | Mandatory at each change |
| Type checking before execution | None | Complete |
| Delivered file | The one you wrote | Generated, bigger |
| Your variable names | Kept | Usually lost |
| Calling a browser function | Directly | Through a special notation |

### Size

Measured on 27/12/2026 on a one-line program, `let () = print_endline "hello"`:

| File | Size in bytes (one byte: about one letter) |
|---|---|
| Hand-written `console.log(1)` | 15 |
| Generated JavaScript | 28,670 |
| Generated with `--pretty` (readable formatting) | 63,077 |

The generated file carries the **runtime**: the code every OCaml program needs to work. The cost is therefore mostly fixed, and the file then grows with the libraries used.

## Talking to the browser

The page is made of **elements** (a text, a button, an image), written in [HTML](/?c=langages&s=html&p=html). `js_of_ocaml` makes them accessible with a separate notation, provided by `js_of_ocaml-ppx` (a compiler extension).

| OCaml notation | JavaScript equivalent | Meaning |
|---|---|---|
| `box##.offsetWidth` | `box.offsetWidth` | Read a property (a value of the element) |
| `box##.classList##add c` | `box.classList.add(c)` | Call a method (an action of the element) |
| `Js.string "infected"` | `"infected"` | Convert an OCaml text into a JavaScript text |
| `Js.to_bool v` | `v` | Convert a JavaScript boolean (true or false) into `bool` |

The two languages do not have the same texts or the same booleans, hence these conversions.

## A CSS class as state memory

A **class** is a label put on an element, which [CSS](/?c=langages&s=css&p=css) (the page formatting language) uses to choose its appearance. It stays on the element from one loop turn to the next: it can therefore remember a **state**, for example "this character is already infected".

The `index.html` page:

```html
<style>.infected { color: green }</style>       <!-- appearance of the class -->
<div id="box"><span>a</span></div>              <!-- a box element, with one child -->
<script src="page.js"></script>                 <!-- the program, after the element -->
```

The `page.ml` program:

```ocaml
open Js_of_ocaml                                   (* gives access to Js and Dom_html *)

let box = Dom_html.getElementById "box"            (* the element of the page *)
let class_name = Js.string "infected"              (* the name of the class *)

let infect () =
  if Js.to_bool (box##.classList##contains class_name) then   (* already marked? *)
    print_endline "already infected"
  else (
    box##.classList##add class_name;               (* sets the memory and the color *)
    print_endline "infected")

let () =
  infect ();                                       (* first contact *)
  infect ();                                       (* second contact *)
  box##.classList##remove class_name;              (* recovery *)
  infect ()                                        (* possible again *)
```

It is compiled in a [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal).

```bash
# ocamlfind finds the libraries and the ppx extension
ocamlfind ocamlc -package js_of_ocaml,js_of_ocaml-ppx -linkpkg -o page.byte page.ml
js_of_ocaml page.byte -o page.js                   # translates into JavaScript
```

The console prints `infected`, `already infected`, then `infected`. A class can be read, set and removed: no variable to keep next to the element.

| | OCaml variable | CSS class |
|---|---|---|
| Link with the element | To maintain yourself | Carried by the element |
| Visible effect | None | The appearance changes immediately |
| Disappears on page reload | Yes | Yes |

The [list of children](/?c=langages&s=javascript&p=html-elements) of an element and its [measurements](/?c=langages&s=javascript&p=html-elements) (`offsetLeft`, `offsetTop`: its position in the page) are read the same way.

## The Eliom version: `Html.Manip`

[Eliom](https://ocsigen.org/eliom/) is a framework (a ready-made base for a web application) that writes the server (the program that sends the pages) and the client in OCaml. Its functions take OCaml text directly, without conversion.

```ocaml
open%client Eliom.Content                      (* %client: for the browser *)

let%client infect (character : Html_types.div Html.elt) =      (* a div element *)
  if not (Html.Manip.Class.contain character "infected") then  (* contain returns a bool *)
    Html.Manip.Class.add character "infected"

let%client heal (character : Html_types.div Html.elt) =
  Html.Manip.Class.remove character "infected"  (* removes the mark *)

let%client count (zone : Html_types.div Html.elt) =
  let children : Html_types.div Html.elt list =
    Html.Manip.children zone in                 (* the elements contained in the zone *)
  List.length                                   (* how many are infected *)
    (List.filter (fun e -> Html.Manip.Class.contain e "infected") children)
```

This code goes in a `.eliom` file. A `div` is a block of the page. The notation of the types is detailed with [element types](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques); `List.filter` with [higher-order functions](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur).

| Function | Effect |
|---|---|
| `Html.Manip.Class.contain e c` | `true` if the element carries the class |
| `Html.Manip.Class.add e c` | Sets the class, without duplicates |
| `Html.Manip.Class.remove e c` | Removes it, without error if absent |
| `Html.Manip.children e` | The list of child elements |

`Html.Manip` acts on a precise element of the page, created with `Html.D`. With `Html.F` (an element described without its own identity), it fails at run time with the message `Cannot call ... on an element with functional semantics`.

---

## Pitfalls

| Pitfall | What happens | Fix |
|---|---|---|
| Believing JavaScript is checked | A mistake waits for execution | Test every path, or type with OCaml |
| Forgetting to recompile | The page runs the old code | Recompile after each change |
| OCaml text passed to a JavaScript method | Type error | `Js.string` |
| Forgetting `js_of_ocaml-ppx` | Compilation rejects `##.` | Add it to `-package` |
| `Html.Manip` on an `Html.F` element | Run-time error | Create the element with `Html.D` |

## Best practices

- Write in OCaml a program whose type errors would be costly; a small script of a few lines remains simpler in JavaScript.
- Do not modify the generated `.js` file: it is rewritten at the next compilation.
- Store a state specific to an element in a class when it also changes its appearance.
- Define the name of a class only once, in a value.

## Key Takeaways

| Concept | To remember |
|---|---|
| `js_of_ocaml` | Translates OCaml into JavaScript |
| Advantage | Types are checked before execution |
| Cost | A compilation, a bigger file, unreadable names |
| `##.` and `##` | Property and method of a JavaScript object |
| CSS class | State memory carried by the element |
