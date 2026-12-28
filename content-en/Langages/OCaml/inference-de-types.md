---
order: 5
---

# Type Inference

## Static, but with no annotations

OCaml is **statically typed**: every expression has a type fixed once and for all, checked before execution even begins, as in [C](/?c=langages-de-programmation&s=c&p=c) (see the [Variables and Data Types](/?c=langages-de-programmation&s=c&p=variables) chapter). Unlike C, this type almost never needs to be written explicitly:

```ocaml
let add x y = x + y
(* the compiler deduces on its own: add : int -> int -> int *)
```

Using `+` (reserved for integers in OCaml; `+.` is float addition) is enough for the compiler to deduce that `x` and `y` are `int`s, and therefore that `add` also returns one. No annotation was written, and yet the typing is just as strict as in C: calling `add 1 "two"` is an error caught at compile time, never at runtime.

## How inference proceeds

The mechanism (the [Hindley-Milner algorithm](https://en.wikipedia.org/wiki/Hindley%E2%80%93Milner_type_system)) starts from each expression and sets up constraints on the types of its sub-expressions, then solves the whole constraint system for the entire program:

```ocaml
let double x = x + x
(* '+' requires: x is int, and the result is int *)
(* -> double : int -> int *)

let apply_twice f x = f (f x)
(* f must accept the type it returns -- no constraint fixes WHICH ONE *)
(* -> apply_twice : ('a -> 'a) -> 'a -> 'a *)
```

The second example illustrates **parametric polymorphism**: `'a` means "some type, to be determined based on the call", the same idea as a [C++](/?c=langages-de-programmation&s=cpp&p=cpp) template (see the [Templates](/?c=langages-de-programmation&s=cpp&p=templates) chapter), but resolved automatically by inference rather than declared explicitly at each use (`template<typename T>`).

## Integers and floats: no automatic conversion

An **integer** (`int`) has no part after the decimal point; a [**float**](/?c=donnees&s=representation-des-donnees&p=nombres-flottants) (`float`) is a floating-point number, written with a dot (`3.0` or `3.`). OCaml never goes from one to the other on its own, and each type has its operators: the float ones carry a dot.

| Operation | Integers | Floats |
|---|---|---|
| Addition, subtraction | `+`, `-` | `+.`, `-.` |
| Multiplication, division | `*`, `/` | `*.`, `/.` |
| Absolute value (the number without its sign) | `abs` | `abs_float` |

`0.2 /. 0.85` is accepted; `0.2 / 0.85` is rejected (`This expression has type float but an expression was expected of type int`), like `1 + 2.0`.

```ocaml
let a = float_of_int 3         (* integer to float: 3. *)
let b = float 3                (* same function, shorter name: 3. *)
let c = int_of_float 3.7       (* float to integer, part after the point cut off: 3 *)
let d = sqrt 9.0               (* square root: 3., because 3. times 3. gives 9. *)
let e = 3.0 ** 2.0             (* power, here 3 squared: 9. *)
let f = hypot 3.0 4.0          (* longest side of a right triangle with sides 3 and 4: 5. *)
let g = abs (-5)               (* 5; the parentheses are mandatory *)
let h = abs_float (-2.5)       (* 2.5 *)
```

Without the parentheses, `abs -5` reads as "`abs` minus 5", a subtraction between a function and an integer, and the compiler rejects it.

## Compared to dynamic typing and gradual typing

| | C | [Python](/?c=langages-de-programmation&s=python&p=python) (annotations) | OCaml |
|---|---|---|---|
| Checking | At compile time | Optional: never, or via an [external checker](/?c=langages-de-programmation&s=python&p=typage-avec-annotations) (`mypy`) | At compile time, systematically |
| Annotation required | Always (`int x`) | Optional | Never (inferred) |

Python (see the [Typing with Annotations](/?c=langages-de-programmation&s=python&p=typage-avec-annotations) chapter) lets you add type hints after the fact, checked by a separate tool that remains optional: the program runs even if these annotations are wrong or missing. In OCaml, there's no "unchecked" mode: a program whose types don't line up simply doesn't compile, and can therefore never reach execution with a type inconsistency.

## A safety net, not a verbosity tax

The common assumption about statically typed languages is that they require writing more: true in C, where every variable carries its type. Inference decouples the two: the rigor of static typing (type errors caught before execution, even in code never run during testing) without the typing overhead usually associated with it.

## When to write a type yourself

You can **annotate** a parameter, that is, write its type after `:`. This adds no check when the function body already imposes that type. The annotation becomes useful when nothing imposes it.

```ocaml
let area (w : int) (h : int) = w * h   (* useless annotations: * already imposes int *)
let short_area w h = w * h             (* same type: int -> int -> int *)

let first a b = a                      (* nothing is imposed: 'a -> 'b -> 'a *)
let text = first "x" "y"               (* accepted: "x" *)

let first_int (a : int) b = a          (* type: int -> 'a -> int *)
let rejected = first_int "x" "y"       (* rejected: "x" is not an int *)
```

The moment of rejection depends on how the file is launched:

| Command | Effect of a type error on line 2 |
|---|---|
| `ocaml file.ml` | Line 1 runs, then line 2 is rejected and does not run |
| `ocamlc file.ml` (the compiler, which produces a program) | No usable program is produced: nothing runs |

---

## Pitfalls

| Pitfall | What happens | Remedy |
|---|---|---|
| Believing that a language without annotations is typed at run time | OCaml checks all types before executing, without exception | Read the types the compiler announces |
| Mixing integer and float (`1 + 2.0`) | Rejected by the compiler | Convert with `float_of_int` or `int_of_float`, and use the dotted operators |
| Writing `abs -5` | Read as a subtraction, rejected | Write `abs (-5)` |
| Adding annotations to "secure" a body that already imposes the type | No extra check | Annotate only when the type would stay too general |
| With `ocaml file.ml`, believing a type error prevents everything | The previous lines have already run | Compile before launching when a partial execution would be a problem |

## Best practices

- Let the compiler infer types rather than annotating them systematically.
- Annotate occasionally: to document a complex signature, or restrict a function that is too general.

## Key Takeaways

| Notion | To remember |
|---|---|
| Typing | Static and inferred without annotation (Hindley-Milner algorithm): rigor without the typing cost |
| Parametric polymorphism | `'a`: a function valid for any type, resolved automatically |
| Integers and floats | No automatic conversion; distinct operators (`+` and `+.`) |
| Annotation | Optional; useful when the body imposes nothing |
