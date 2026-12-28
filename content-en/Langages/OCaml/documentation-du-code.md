---
order: 10
---

# Documenting your code

Six months later, what does `distance` return: pixels, meters? A **documentation comment** says so right above the function, and a tool turns it into web pages. This chapter shows how to write it and where to place it so that it does not get lost.

## Two kinds of comments

A **comment** is a text that the compiler (the program that checks and translates the code) ignores. In OCaml, a single character tells them apart.

| Notation | Name | Included in the documentation | Used to |
|---|---|---|---|
| `(* ... *)` | Ordinary comment | No | Explain a passage of code |
| `(** ... *)` | Documentation comment | Yes | Say what a definition does to whoever uses it |

A **definition** gives a name to a value or a function with [`let`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative).

## Writing a documentation comment

Create a `geo.ml` file. The first sentence serves as a **summary**: it appears alone in the list of all values.

```ocaml
(** Geometry tools for the game. *)

(** Distance between two points. The points are pairs.
    @param a the first point, [(x, y)] in pixels
    @param b the second point, same shape
    @return the distance in pixels *)
let distance (xa, ya) (xb, yb) = hypot (xb -. xa) (yb -. ya)   (* hypot: the length *)

(** Radius of a character, in pixels. *)
let radius = 25.                                               (* a floating-point number *)

(** Square root of an integer.
    @raise Invalid_argument if [n] is negative *)
let root n =
  if n < 0 then invalid_arg "root"         (* signals a meaningless argument *)
  else sqrt (float n)                      (* sqrt: square root *)
```

The first comment, followed by an empty line, describes the [module](/?c=langages&s=ocaml&p=modules) `Geo`, that is, the whole file. `invalid_arg` raises an [exception](/?c=langages&s=ocaml&p=exceptions); the dotted operators (`-.`) are those of [floats](/?c=langages&s=ocaml&p=inference-de-types).

The words starting with `@` are **tags**: they store a precise piece of information.

| Tag or mark | Content |
|---|---|
| `@param name` | What a parameter (a received piece of data) contains: shape, unit |
| `@return` | The returned value |
| `@raise Name` | An exception the function may raise, and when |
| `@since 1.0` | The version of the program that brought the definition |
| `@see <https://ocaml.org> the site` | A reference to a page |
| `[x + 1]` | Code, displayed as such |
| `{b important}` | Bold text |

## Where to place the comment

The rule: **just above** the definition, with no empty line.

| Position of the `(** ... *)` | What `ocamldoc` produces |
|---|---|
| Stuck above a `let` | The description of this definition |
| Separated from the `let` by an empty line | An isolated text on the page: the definition stays without description |
| Stuck to the very first definition of the file | The description of the module: the definition stays without description |
| Above `let () = ...` | Nothing: this line defines no name |

`let () = ...` performs an action without naming a result: comment it with `(* ... *)`.

The third case is the most surprising. Here is the fix: a header comment, then an empty line.

```ocaml
(** Game settings. *)

(** Speed, in pixels per step. *)
let speed = 3                        (* without the header comment, its entry would be empty *)
```

## Producing the pages: `ocamldoc`

[`ocamldoc`](https://ocaml.org/manual/ocamldoc.html) is installed with OCaml. The commands are typed in a [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), in the folder of `geo.ml`.

```bash
mkdir doc                       # creates the folder that will receive the pages
ocamldoc -html -d doc geo.ml    # -html: web pages; -d: the output folder
```

Then open `doc/index.html` in a browser (the program that displays web pages). The page of the `Geo` module shows for `distance`:

```text
val distance : float * float -> float * float -> float
    Distance between two points. The points are pairs.
    Returns the distance in pixels
```

The first line is the [type](/?c=langages&s=ocaml&p=inference-de-types), which the tool infers on its own: no need to repeat it in the comment.

**The `@param` tags of a function do not appear** on this page: `ocamldoc` accepts them without displaying them. Information essential to the reader therefore also goes in the main text.

| Situation | Behavior |
|---|---|
| The file contains a type error | No page: `ocamldoc` checks the code first |
| The file uses a library (code written by others) | `Error: Unbound module` |
| Same file with `ocamlfind ocamldoc -package lwt ...` | The pages are produced (`lwt`: the library to name) |
| `-man` option instead of `-html` | Pages readable in a terminal |

`ocamlfind` locates the installed libraries. The other official generator, [`odoc`](https://ocaml.github.io/odoc/), reads the same `(** ... *)` comments.

## Spotting a lost comment

The compiler can report a documentation comment it cannot attach to anything, with **warning** 50 (a message that does not block compilation), disabled by default.

```ocaml
let x = 1 (** one *) + 2    (* comment in the middle of a calculation *)
```

```bash
ocamlc -w +50 -c geo.ml    # -w +50: enables the warning; -c: without creating a program
```

The message is `Warning 50 [unexpected-docstring]: unattached documentation comment (ignored)`. It does not report the empty line between a comment and its `let`: that case shows on the generated page.

---

## Pitfalls

| Pitfall | What happens | Fix |
|---|---|---|
| `(*` instead of `(**` | Absent from the documentation | Two stars at the opening |
| Empty line before the `let` | The definition stays without description | Stick the comment |
| No header comment | The first definition's entry goes to the module | Describe the module, then an empty line |
| Saying everything in `@param` | `ocamldoc` does not display it | Put the essentials in the text |
| Comment on `let () = ...` | It does not appear | `(* ... *)` |

## Best practices

- A short first sentence, readable on its own.
- State the unit and shape of the data: pixels, seconds, pair `(x, y)`.
- Report every exception with `@raise`.
- Open the generated page to check that each definition has its description.

## Key Takeaways

| Concept | To remember |
|---|---|
| `(** ... *)` | Documentation comment, stuck above the definition |
| Summary | The first sentence |
| Tags | `@param`, `@return`, `@raise` |
| `ocamldoc -html -d doc file.ml` | Produces the web pages |
| `-w +50` | Reports some lost comments |
