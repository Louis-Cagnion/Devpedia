---
order: 8
---

# Modules

As a program grows, names crowd each other: two `speed`, three `display`. A **module** stores definitions under a common name, as a folder stores files. You have already used one: in `List.length`, `List` is the module of [lists](/?c=langages&s=ocaml&p=listes).

## Creating a module

`module Name = struct ... end` defines a module. Between `struct` and `end`, you write ordinary [`let`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative) bindings. The module name **must start with an uppercase letter**.

```ocaml
module Rules = struct                       (* start of the Rules module *)
  let speed = 3                             (* an integer stored in the module *)
  let advance position = position + speed   (* inside the module, speed is written alone *)
end                                         (* end of the module *)
```

Typed in interactive mode (the `ocaml` command alone, which answers each sentence ending with `;;`), this module gets the following reply.

```text
module Rules : sig val speed : int val advance : int -> int end
```

`sig ... end` is the **signature** of the module: the list of the names it contains with their [type](/?c=langages&s=ocaml&p=inference-de-types). `val speed : int` reads "a name `speed`, an integer"; `int -> int` designates a function that receives an integer and returns one.

```text
Rules
 +-- speed : int
 +-- advance : int -> int
```

## Accessing the content: the dot

Outside the module, a name is written with the module in front, followed by a dot.

```ocaml
let step = Rules.speed            (* 3 *)
let arrival = Rules.advance 10    (* 13 *)
let error = speed                 (* rejected: Error: Unbound value speed *)
```

`Unbound value speed` means "no value bears the name `speed` here": without a prefix, the compiler (the program that checks and translates the code) does not look inside `Rules`.

| Place | Notation | Result |
|---|---|---|
| Inside the module | `speed` | Accepted |
| Outside the module | `Rules.speed` | Accepted |
| Outside the module | `speed` | `Unbound value speed` |

## `open`: writing names without a prefix

`open Rules` makes all the names of the module usable without a prefix, **from that line on**.

```ocaml
open Rules                         (* opens the module *)

let arrival = advance speed        (* 6: advance 3 *)
```

### `open` can shadow a name without warning

A name already defined in the file is **shadowed** (hidden by a new definition of the same name) when the opened module contains that name. There is neither error nor warning with the default settings.

```ocaml
module Rules = struct
  let speed = 3
end

let speed = 1                                     (* the name of the file *)
open Rules                                        (* brings another speed *)

let () = print_endline (string_of_int speed)      (* prints 3, not 1 *)
```

`let () = ...` runs an action at the top level of the file, as explained with [`unit`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative). The principle is that of a second `let speed`: the last definition read wins.

| Order of lines | `speed` is worth |
|---|---|
| `let speed = 1` then `open Rules` | `3`: the module shadows the file's name |
| `open Rules` then `let speed = 1` | `1`: the `let` shadows the module's name |

Shadowing also affects the modules provided with OCaml. `Float`, the module of [floating-point numbers](/?c=donnees&s=representation-des-donnees&p=nombres-flottants), defines its own `abs` (absolute value: the number without its sign).

```ocaml
open Float            (* brings the abs of floating-point numbers *)

let n = abs (-5)      (* rejected: abs now expects a float, not an int *)
```

A **warning** is a message from the compiler that reports suspicious code without rejecting it. The one for this shadowing has number 44 and is disabled by default. The `-w +44` option enables it with `ocamlc`, the command that compiles a file.

```bash
ocamlc -w +44 -o game game.ml   # -w +44: enables the warning; -o: program name
```

On the file of the `speed` example, the message starts with `Warning 44 [open-shadow-identifier]` and ends with `this open statement shadows the value identifier speed (which is later used)`: "this `open` hides the value `speed`, used afterwards". The other numbers are introduced with [warnings](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques).

### Limiting the scope

The **scope** of a name is the part of the code where it is usable. Several notations avoid opening the whole file.

```ocaml
let a = Rules.(advance speed)                  (* names opened inside the parentheses: 6 *)
let b = let open Rules in advance speed        (* opened in the whole expression: 6 *)

module R = Rules                               (* R: a short name for the same module *)
let c = R.advance 0                            (* 3 *)
```

| Notation | Scope of the opened names | When to use it |
|---|---|---|
| `Rules.speed` | No opening | By default |
| `Rules.( ... )` | Between the parentheses | A formula repeating the prefix |
| `let open Rules in ...` | The expression following `in` | The body of a function |
| `module R = Rules` | No opening: short prefix | A long module name |
| `open Rules` | All the rest of the file | A module designed to be opened |

## A file is a module

Each `.ml` file forms a module by itself, bearing its name with an uppercase letter: the content of `rules.ml` is reached through `Rules`. No `struct ... end` is needed.

The `rules.ml` file contains the definitions.

```ocaml
let speed = 3                                (* will be read as Rules.speed *)
let advance position = position + speed      (* will be read as Rules.advance *)
```

The `game.ml` file, in the same folder, uses them.

```ocaml
let () = print_endline (string_of_int (Rules.advance 10))   (* prints 13 *)
```

They are compiled together from a [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal). The file depended upon goes **first**.

```bash
ocamlc -o game rules.ml game.ml  # compiles both files into the game program
./game                           # runs the program: prints 13
```

| Command | Result |
|---|---|
| `ocamlc -o game rules.ml game.ml` | The `game` program is produced |
| `ocamlc -o game game.ml rules.ml` | `Error: Unbound module Rules`: not yet compiled when `game.ml` is read |
| `ocaml game.ml` | `Error: Unbound module Rules`: this command does not go and fetch `rules.ml` |

Compilation also writes intermediate files next to the sources (`.cmi` and `.cmo`), which can be deleted: they will be recreated.

## Module, C `struct`, Python `import`

The word `struct` also exists in C, with another meaning. A [C `struct`](/?c=langages&s=c&p=variables#structures-struct) describes the shape of a piece of data; an OCaml module stores definitions.

| | OCaml module | C `struct` |
|---|---|---|
| Contains | Values, functions, types, other modules | Fields (the slots of a piece of data) |
| Access | `Rules.speed` | `rules.speed`, on a variable of that type |
| Writing without prefix | `open` | No equivalent |

What resembles the C `struct` in OCaml is the [record](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques), a type with named fields. On the Python side, `open` is close to [`from module import *`](/?c=langages&s=python&p=modules-et-environnements), which can also replace names without saying so.

---

## Pitfalls

| Pitfall | What happens | Fix |
|---|---|---|
| Writing a module name without a prefix | `Unbound value` | Write `Rules.speed` |
| Naming a module in lowercase | `Error: Syntax error` | Start with an uppercase letter |
| `open` after a `let` of the same name | The file's name is silently shadowed | Prefix, or enable warning 44 |
| `open Float` for a single function | `abs` changes type | `Float.name`, or a local opening |
| Compiling the files out of order | `Unbound module` | Put first the file used by the others |

## Best practices

- Write the prefix by default: the reader sees where each name comes from.
- Prefer `Rules.( ... )` or `let open` to an `open` of the whole file.
- Store definitions on the same topic together, in a module named after that topic.
- Read the [official documentation on modules](https://ocaml.org/manual/moduleexamples.html) to go further: hand-written signatures and parameterized modules.

## Key Takeaways

| Concept | To remember |
|---|---|
| Module | Definitions stored under an uppercase name: `module Rules = struct ... end` |
| Access | `Rules.speed`; `speed` alone is unknown outside the module |
| `open` | Names without prefix, but silent shadowing possible |
| Local opening | `Rules.( ... )` and `let open Rules in` |
| File | `rules.ml` is the `Rules` module |
| Signature | `sig ... end` lists the names and their types |
