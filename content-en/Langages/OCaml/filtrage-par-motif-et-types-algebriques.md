---
order: 3
---

# Pattern Matching and Algebraic Types

## Variant types (sum types)

A **variant type** enumerates every possible shape a value can take, each able to carry its own data:

```ocaml
type shape =
  | Circle of float                    (* radius *)
  | Rectangle of float * float          (* width, height *)
  | Triangle of float * float * float    (* three sides *)
```

A value of type `shape` is **exactly one** of these three possibilities, never a mix or anything else, unlike a base class with inheritance (see the [Inheritance and Polymorphism](/?c=langages-de-programmation&s=cpp&p=heritage-et-polymorphisme) chapter, [C++](/?c=langages-de-programmation&s=cpp&p=cpp) section), where the set of possible subclasses stays open: anyone can add a new one elsewhere in the code.

## Pattern matching (`match`)

`match` breaks a value down by its shape, and directly extracts the data it carries:

```ocaml
let area shape =
  match shape with
  | Circle radius -> Float.pi *. radius *. radius
  | Rectangle (width, height) -> width *. height
  | Triangle (a, b, c) ->
      let s = (a +. b +. c) /. 2.0 in
      sqrt (s *. (s -. a) *. (s -. b) *. (s -. c))
```

Compared to a `switch` (see the [Conditions](/?c=langages-de-programmation&s=c&p=conditions) chapter, [C](/?c=langages-de-programmation&s=c&p=c) section), the difference isn't just cosmetic: each branch **extracts** `radius`, or `width` and `height`, directly, with no manual field access (`shape.radius`) or prior type check.

## Exhaustiveness checked at compile time

If a branch is forgotten, the OCaml compiler flags it on its own, with no test needed to catch it:

```ocaml
let incomplete_area shape =
  match shape with
  | Circle radius -> Float.pi *. radius *. radius
  | Rectangle (width, height) -> width *. height
  (* Warning 8: this pattern matching is not exhaustive -- the Triangle case is not covered *)
```

By default this is only a **warning** (the program still compiles), but a serious project generally enables the option that turns this kind of warning into a blocking error, making exhaustiveness a guarantee, not just a suggestion. This is a major structural difference from a `switch`/`if-elif` in C, [PHP](/?c=langages-de-programmation&s=php&p=php), or [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript): a forgotten case there compiles with no warning at all, and only fails at **runtime**, if and only if that exact case ever comes up in production, one of the most expensive silent failures to diagnose, since it only shows up months after the code was written, on an input nobody anticipated. In OCaml, adding a new case to a variant type (`Rhombus of float`) immediately surfaces, right at compile time, **every** `match` in the entire program that needs updating to handle it.

## The other forms of patterns

A **pattern** is the shape written to the left of `->`, against which the value is compared. The pattern `_` accepts anything without giving it a name.

```ocaml
type shape =
  | Circle of float                      (* one number: the radius *)
  | Rectangle of float * float           (* two numbers: width and height *)

let width f =
  match f with
  | Rectangle (w, _) -> w                (* _ ignores the height *)
  | Circle r -> 2.0 *. r                 (* the diameter; *. multiplies floats *)

type switch = Off | On

let summary a b =
  match a, b with                        (* two values matched at once *)
  | On, On -> "both"                     (* one case per pair of values *)
  | Off, Off -> "none"
  | _ -> "only one"                      (* all the other pairs *)

type point = Point of float * float

let sum p =
  let Point (x, y) = p in                (* a pattern is also written in a let *)
  x +. y                                 (* +. adds floats *)
```

The dotted operators are explained with [integers and floats](/?c=langages&s=ocaml&p=inference-de-types). A final `_` has a cost: if a third constructor is added to `switch`, it absorbs it and warning 8 no longer appears. Writing each pair is safer.

### A forgotten case crashes at run time

```ocaml
type color = Red | Green | Orange

let code =
  match Orange with     (* warning 8 at compile time: Orange is not handled *)
  | Red -> 1
  | Green -> 2          (* at run time: Match_failure, which stops the program *)
```

### Each constructor has its number of values

A **constructor** is one of the names of a variant type (`Circle`, `Rectangle`). Its **arity**, the number of values it carries, is fixed: `Rectangle 2.0` is rejected (`The constructor Rectangle expects 2 argument(s), but is applied here to 1 argument(s)`), and so is `Circle` alone.

Giving each constructor its own values avoids passing a function arguments that some cases do not use.

```ocaml
type command =
  | Add of string                      (* one name *)
  | Swap of string * string            (* two names *)
  | Remove of string                   (* one name *)
```

### Naming the type of a page element

[Tyxml](https://ocsigen.org/tyxml/) builds web pages in OCaml with checked types; [Eliom](https://ocsigen.org/eliom/) is a web framework (a ready-made application base) that uses it. In a type declaration, a `div` element (a block of a page) is written without `[> ... ]`:

```ocaml
open Eliom.Content                      (* makes the short name Html available *)

type area = {                           (* a record: named values *)
  box : Html_types.div Html.elt;        (* accepted *)
}
```

| Writing or mixing | Result |
|---|---|
| `[> Html_types.div ] Html.elt` in a `type` | `Error: A type variable is unbound in this type declaration`: this form, displayed for an expression, contains a type left open |
| A `Tyxml.Html.elt` where an `Eliom.Content.Html.elt` is expected | Rejected: they are two different types for the compiler |

## The `option` type, a structural alternative to `null`

`option` is itself a variant type, already defined in the standard library:

```ocaml
type 'a option = None | Some of 'a
```

```ocaml
let find_user id =
  if id = 42 then Some "Alice" else None

match find_user 42 with
| Some name -> print_endline name
| None -> print_endline "User not found"
```

The difference from `None` in [Python](/?c=langages-de-programmation&s=python&p=python) (see the [Variables](/?c=langages-de-programmation&s=python&p=variables) chapter for `is None`) is that the compiler **forces** the `None` case to be handled: the type of a function that might find nothing is explicitly `string option`, never just `string`. It's therefore impossible to forget to check for a missing value without the compiler flagging it, where a [`NullPointerException`](https://docs.oracle.com/en/java/) or a `TypeError: 'NoneType' object is not subscriptable` in Python only shows up at runtime, on the exact code path that forgot it.

### Keeping the best candidate of a series

To remember the best value seen so far, you store an `option` in a [reference](/?c=langages&s=ocaml&p=immuabilite-et-fonctions-pures) (`ref`, a modifiable box). `None` means "no value yet".

```ocaml
let best = ref None                        (* no annotation needed *)

let propose name score =
  match !best with                         (* ! reads the content of the box *)
  | None -> best := Some (name, score)     (* first candidate: taken without comparison *)
  | Some (_, previous) ->
      if score > previous then best := Some (name, score)  (* better: we replace *)

let () = propose "Ana" 5                   (* Some ("Ana", 5) *)
let () = propose "Bob" 8                   (* Some ("Bob", 8) *)
let () = propose "Cid" 3                   (* unchanged *)
```

The first `propose` fixes the type of the box: `(string * int) option ref`. With an empty series, it stays `None`.

| Point | Explanation |
|---|---|
| An `int option` never replaces an `int` | `Some 8 + 1` is rejected, even though the value is there: a `match` that handles `None` is needed |
| `option` only protects what it wraps | A value linked to the score (here the name) goes in the same `Some`, otherwise you must remember to update it at the same time |
| Variant: starting from a very large or very small marker (`min_int`, the smallest `int`) | It works, but the "nothing found" case does not show in the type |

## Compiler warnings

A **warning** reports suspicious code without blocking compilation. Each has a number. Some are disabled by default, and the problem then stays invisible.

| Number | Reports | With `ocamlc` alone |
|---|---|---|
| 8 | A non-exhaustive `match` | Enabled |
| 26 | An unused local variable | Enabled |
| 27 | An unused parameter or pattern | Disabled |
| 32 | A value never used and not exported by the file | Disabled |
| 33 | An unused `open` (`open` lets you write the names of a module, a group of names, without a prefix) | Disabled |

The [environment variable](/?c=langages&s=bash&p=variables-denvironnement) (a setting passed to launched programs) [`OCAMLPARAM`](https://ocaml.org/manual/comp.html) adds options to every compiler call, including those made by [`make`](/?c=langages&s=c&p=makefiles), a tool that chains a project's build commands:

```bash
# _ : empty value before the settings; w=+26+... : enables these warnings
OCAMLPARAM="_,w=+26+27+32+33" make
```

A project may enable other settings than those in the table. To deliberately ignore a value, name it `_` or start its name with an underscore (`_height`).

---

## Pitfalls

| Pitfall | What happens | Remedy |
|---|---|---|
| Leaving a non-exhaustive `match` as a simple warning | `Match_failure` at run time when the forgotten case arrives | Turn warning 8 into an error (option `-w @8`) |
| Ending with `_` for convenience | A new constructor is absorbed without warning | List the cases |
| Relying on the absence of warnings | 27 and 33 are disabled with `ocamlc` alone | Enable them |
| Updating an `option` without the value that goes with it | The two contradict each other | Put them in the same `Some` |

## Best practices

- Enable the option that turns a non-exhaustive `match` into a compile error.
- Use `option` rather than a value that could be missing with no type signaling it.
- Give each constructor only the values its case needs.
- Prefix with `_` a value deliberately ignored.

## Key Takeaways

| Notion | To remember |
|---|---|
| Variant type | It enumerates every possible shape of a value: `type ... = \| ...` |
| `match ... with` | It breaks a value down and extracts its data |
| Exhaustiveness | A forgotten case is reported before execution |
| `option` | `Some` or `None`: replaces `null` and forces you to handle absence |
| Patterns | `_`, pairs (`match a, b with`) and `let` accept patterns too |
