---
order: 1
---

# Functional vs. Imperative Programming

## Running an OCaml file

An OCaml program can be tried in two ways, from a [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal). A **file** (name ending in `.ml`) is run with the `ocaml` command. [`utop`](https://github.com/ocaml-community/utop) is an **interactive mode**: you type a phrase, it answers right away.

| | `ocaml file.ml` | `utop` |
|---|---|---|
| Display of a value | None unless asked, for example with `print_endline` (display a text then go to the next line) | Automatic: `- : int = 2` |
| `;;` | Useless here | Ends the phrase and has it evaluated |

```ocaml
let total = 6 * 7                            (* computes 42, displays nothing *)
let () = print_endline (string_of_int total) (* converts to text, then displays 42 *)
```

An answer such as `val total : int = 42` ("the name `total` denotes the integer 42") is written by `utop`, it is not part of the language: copied into a file, it causes `Error: Syntax error`.

A single `;` is not a `;;`: it announces that another expression follows. Placed after `print_endline "a"` and followed by a new `let` at the start of a line, it gives `Error: Syntax error`.

## Statements vs. expressions

In C, [Python](/?c=langages-de-programmation&s=python&p=python), or [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript), an `if` is a **statement**: it produces no value, it only triggers the execution of one block or another.

```python
# Python: if is a statement, each branch must explicitly assign
if age >= 18:
    message = "adult"
else:
    message = "minor"
```

In OCaml, as in most functional languages, `if` is an **expression**: it directly produces a value, the way a ternary operator would.

```ocaml
let message = if age >= 18 then "adult" else "minor"
```

This idea generalizes to the whole language: an entire block (delimited by `let ... in`) is itself an expression, whose value is that of its last line.

```ocaml
let result =
  let a = 2 in
  let b = 3 in
  a + b            (* result = 5: that's the value of the whole block *)
```

There is therefore no structural distinction between "what produces a value" and "what performs an action": everything produces a value, including `()` (*unit*, the equivalent of `void`) for an expression executed purely for its effect.

## `unit`: the value "nothing useful to return"

`()` is the only value of type `unit`. A function called for its **effect** (what it changes outside its result: displaying, writing a file) returns it. `print_endline` displays the text and returns `()`, not the number of characters written.

```ocaml
let result = print_endline "hello"        (* displays hello; result is () *)
let () = print_endline "done"             (* requires the right side to be of type unit *)
let greet () = print_endline "hi"         (* type: unit -> unit *)
let () = greet ()                         (* () as argument: the call is what displays *)
```

`let () = e` is used to execute `e` while checking that no forgotten result remains: `let () = 5` is rejected (`This expression has type int but an expression was expected of type unit`). The type `-> unit` says that a function returns nothing useful, but nothing about the effect itself.

| | `()` in OCaml | `void` in [C](/?c=langages&s=c&p=c) |
|---|---|---|
| Nature | A real value, of type `unit` | The absence of a value |
| Binding it to a name | Possible: `let x = ()` | Impossible |

## `;` and the scope of an `if`

`a; b` evaluates `a`, then `b`, and is worth `b`: `;` chains effects. In `if c then a else b; d`, the `;` ends the `if`: only `b` belongs to the `else`, and `d` runs in all cases.

```ocaml
let f c =                        (* c: a boolean, true or false *)
  if c then print_string "a"     (* print_string displays without going to the next line *)
  else print_string "b";         (* the ; closes the if *)
  print_string "d"               (* always run: f true displays ad, f false bd *)

let g c =
  if c then print_string "a"
  else (print_string "b";        (* the parentheses keep both in the else *)
        print_string "d")        (* g true displays only a *)

let h c =
  if c then print_string "a"
  else
    let x = "b" in               (* let ... in takes everything that follows, ; included *)
    print_string x;
    print_string "d"             (* in the else: h true displays only a *)
```

| Form in the branch | Parentheses needed? |
|---|---|
| A single expression | No |
| Several expressions separated by `;` | Yes, otherwise what follows leaves the `if` (in a `then`, the following `else` gives `Syntax error`) |
| `else let x = ... in a; b` | No |

An `if` without `else` behaves like `else ()`: its `then` branch must therefore be of type `unit` (`if c then 5` is rejected).

## Binding vs. mutation

`let x = 5` in OCaml doesn't reserve a reassignable memory slot: it's a **binding**, which associates the name `x` with the value `5` for the scope where it's visible. Reusing `let x = ...` doesn't modify anything, it creates a new name that shadows the old one.

```ocaml
let x = 5 in
let x = x + 1 in   (* new binding, does NOT modify the previous x *)
print_int x         (* 6 *)
```

```python
# Python: x is reassigned, the same variable changes value
x = 5
x = x + 1
print(x)   # 6
```

The displayed result is identical, but the mechanism differs: in Python, a single memory slot changed content; in OCaml, a new binding simply took over from the old one in the current scope. OCaml offers an explicit escape hatch for when a genuinely mutable slot is needed, the reference (`ref`), covered in depth in the chapter on immutability and pure functions.

## Multiple parameters and partial application

A function with two parameters is actually a function with **one** parameter that returns another function. Supplying only the first arguments is called **partial application**: you get a function that waits for the next ones.

```ocaml
let times x y = x * y            (* type: int -> int -> int *)
let triple = times 3             (* x is fixed to 3; type: int -> int *)
let twelve = triple 4            (* y is 4: twelve = 12 *)

let divide a b = a / b           (* integer division of a by b *)
let divide_ten = divide 10       (* fixes a, the number divided, not the divisor *)
let five = divide_ten 2          (* 10 / 2 = 5 *)
```

Only the **first** arguments can be fixed this way, in order. A forgotten argument does not cause an error on the spot: you get a function instead of a number, rejected further on.

```ocaml
let divide a b = a / b
let total = divide 10 + 1    (* rejected: divide 10 is a function, not an int *)
```

In [Python](/?c=langages&s=python&p=fonctions), an incomplete call is an error, and the equivalent of `times 3` is requested with [`functools.partial`](https://docs.python.org/3/library/functools.html#functools.partial):

```python
from functools import partial    # standard library tool

def times(x, y):                 # function with two parameters
    return x * y

triple = partial(times, 3)       # fixes x to 3
print(triple(4))                 # 12
"a" + 8080                       # TypeError, only when the line runs
```

## Loops vs. recursion

With no mutable variable by default, a classic loop (which relies on a counter reassigned on every iteration) has no natural place in functional style. The replacement is **recursion**: a function that calls itself, each call carrying the equivalent of one loop iteration.

```ocaml
(* Imperative style: mutable counter, for loop over an array *)
let sum_imperative array =
  let total = ref 0 in
  for i = 0 to Array.length array - 1 do
    total := !total + array.(i)
  done;
  !total

(* Functional style: recursion, no mutable variable *)
let rec sum_functional = function
  | [] -> 0
  | head :: rest -> head + sum_functional rest
```

Both styles coexist in OCaml: `ref`, `for`, and `while` genuinely exist in the language, this isn't a simulation. The chapter on recursion and higher-order functions details why the recursive version stays practical even on large lists.

## Summary

| | Imperative (C, Python, JS...) | Functional (OCaml) |
|---|---|---|
| Basic unit | Statement (no value) | Expression (always produces a value) |
| Variables | Reassignable by default | Immutable bindings by default, explicit mutation via `ref` |
| Repetition | Loops (`for`, `while`) with a mutable counter | Recursion, higher-order functions (`map`, `fold`) |
| Mental model | "What to do, in what order" | "What value, from which other values" |

Neither style is strictly superior: imperative style often fits more naturally with a resource that genuinely changes over time (an interface's state, a network connection), while functional style excels at pure data transformations; the rest of this topic details the concrete reasons for that advantage rather than taking it for granted.

## Pitfalls

| Pitfall | What happens | Remedy |
|---|---|---|
| Taking `let x = x + 1` for a reassignment | The old `x` is not modified, only shadowed in the following scope | Use `ref` if a modifiable box is needed |
| Expecting output from `ocaml file.ml` | No value displays on its own | Call `print_endline` |
| Writing `d` after `else b;` believing it is in the `else` | `d` always runs | Surround `b; d` with parentheses |
| Forgetting an argument | You get a function, and the error appears further on | Read the type announced in the error: an arrow `->` signals a missing argument |
| Believing you fix the second argument by partial application | Only the first ones are fixed | Write a function: `let half a = divide a 2` |

## Best practices

- Choose the style according to the problem: imperative for a state that genuinely changes over time, functional for a pure data transformation.
- Start an effect run at the top level of a file with `let () =`: the compiler checks that no result is forgotten.
- Parenthesize as soon as an `if` branch contains a `;`.

## Key Takeaways

| Notion | To remember |
|---|---|
| Expression | `if` and every `let ... in` block produce a value |
| Binding | `let` creates an immutable binding, not a reassignable variable |
| Repetition | Recursion (`let rec`) replaces the loop with a modifiable counter |
| `unit` | `()` is the value of an expression executed for its effect |
| `;` | It chains two expressions and closes an `if ... else` |
| Partial application | `times 3` is a function that waits for the second argument |
| Running a file | `ocaml file.ml` displays only what the code asks for |
