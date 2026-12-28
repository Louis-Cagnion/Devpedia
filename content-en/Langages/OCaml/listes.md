---
order: 7
---

# Lists

A **list** is an ordered sequence of values of the same type: a student's grades, the names of a team, the lines of a file. It is the most common container in OCaml. The examples are typed in [`utop` or in a `.ml` file](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative), two ways of trying code introduced in the first chapter.

## Writing a list

A list is written between square brackets, the elements separated by semicolons. Its [type](/?c=langages&s=ocaml&p=inference-de-types) (the family of values it belongs to) reads backwards: `int list` means "list of `int`", `int` being an integer.

```ocaml
let grades = [10; 20; 30]       (* int list: integers *)
let words = ["a"; "b"]          (* string list: string is the type of texts *)
let empty = []                  (* 'a list: empty list, the element type stays free *)
let grid = [[1; 2]; [3]]        (* int list list: a list of lists *)
```

The `'a` reads "any type": an empty list can become a list of anything.

| Notation | Result | Why |
|---|---|---|
| `[10; 20; 30]` | `int list` with three elements | `;` separates the elements |
| `[1, 2, 3]` | `(int * int * int) list` with **a single** element | `,` builds a **tuple** (a bundle of values stuck together, here three) |
| `[1; "two"]` | Rejected by type checking | All elements have the same type |

The second line is the most frequent pitfall when coming from another language: no error appears, but the list does not contain what you think.

## How a list is made

A list is either empty (`[]`), or a **cell** holding two things: an element, called the **head**, and the path to the rest of the list, called the **tail**.

```text
[10; 20; 30]

+----+---+      +----+---+      +----+---+
| 10 | o-+----> | 20 | o-+----> | 30 | o-+----> []
+----+---+      +----+---+      +----+---+
 head  tail
```

The `::` operator (pronounced "cons") builds a cell: it puts an element in front of a list. The `@` operator glues two lists end to end. Neither modifies the starting lists, because [values do not change](/?c=langages&s=ocaml&p=immuabilite-et-fonctions-pures).

```ocaml
let grades = 10 :: 20 :: 30 :: []  (* the same list as [10; 20; 30] *)
let more = 5 :: grades             (* [5; 10; 20; 30]; grades stays [10; 20; 30] *)
let all = grades @ [40; 50]        (* [10; 20; 30; 40; 50] *)
```

| Operation | Meaning | Work required |
|---|---|---|
| `element :: list` | Adds in front | A single cell created, whatever the length |
| `left @ right` | Glues two lists | Copies the whole left list |
| `list :: element` | Does not exist | Rejected: the right side of `::` must be a list |

To build a long list element by element, adding in front with `::` therefore costs far less than repeating `list @ [element]`, which copies everything each time. This chain of cells also exists in C, where it is built by hand: [linked lists](/?c=langages&s=c&p=listes-chainees).

## Reading a list

An element is not accessed by its number as in an **array** (a sequence of numbered cells): `grades.(1)` and `grades[1]` are rejected. You start from the beginning and move cell by cell. The functions of the `List` module do it for us. `List` belongs to the **standard library** (the code delivered with OCaml), and the notation `List.length` reads "the `length` function of the `List` [module](/?c=langages&s=ocaml&p=modules)".

The results in the table refer to `let grades = [10; 20; 30]`.

| Function | Returns | Example | Result |
|---|---|---|---|
| `List.length` | The number of elements | `List.length grades` | `3` |
| `List.hd` | The head | `List.hd grades` | `10` |
| `List.tl` | The tail | `List.tl grades` | `[20; 30]` |
| `List.nth` | The element at a rank, counted from 0 | `List.nth grades 1` | `20` |
| `List.mem` | True if the value is present | `List.mem 20 grades` | `true` |
| `List.rev` | The list reversed | `List.rev grades` | `[30; 20; 10]` |

`List.nth` does not jump directly to the requested rank: it walks the cells one by one. `List.length` walks the whole list.

Some requests have no answer. The function then raises an **exception**: an error signal that stops the program if nothing intercepts it.

```ocaml
let a = List.hd []               (* Exception: Failure "hd". : no head to return *)
let b = List.nth [10; 20; 30] 5  (* Exception: Failure "nth". : rank 5 does not exist *)
```

The safe way is to look at the shape of the list with [`match`](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques), which compares a value with possible shapes. `head :: rest` designates a non-empty list and names its two parts. The [`option`](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques) type (`Some value` or `None`) allows answering "nothing".

```ocaml
let first list =
  match list with
  | [] -> None                          (* empty list: nothing to return *)
  | head :: _ -> Some head              (* _: the tail is not used here *)

let rec sum list =                      (* rec: the function calls itself *)
  match list with
  | [] -> 0                             (* nothing left to add *)
  | head :: rest -> head + sum rest     (* the head, plus the sum of the tail *)

let () = print_endline (string_of_int (sum [10; 20; 30]))  (* prints 60 *)
```

`string_of_int` turns an integer into text, which `print_endline` displays. A function that calls itself is [recursive](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur).

## Anonymous functions

Many functions of `List` receive another function as an argument. For a small action used only once, it is written on the spot, without a name, with `fun`.

```ocaml
let double = fun n -> n * 2      (* n is the parameter; after ->: what the function does *)
let constant = fun _ -> "hi"     (* _: the received parameter is ignored *)
```

| Notation | Reads as |
|---|---|
| `fun n -> n * 2` | The function that receives `n` and returns `n * 2` |
| `fun _ -> "hi"` | The function that receives a value, ignores it and returns `"hi"` |
| `let double n = n * 2` | The same as the first, with a name |

## `List.iter` or `List.map`

Both apply a function to each element, in order. The difference is what they keep. `List.iter` serves **effects** (what a function does besides returning a result, such as printing) and only returns [`()`, of type `unit`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative). `List.map` gathers the results into a new list.

Here are these two calls in interactive mode (the `ocaml` command alone), where `;;` ends the sentence and the reply follows.

```ocaml
List.iter (fun n -> print_endline (string_of_int n)) [10; 20; 30];;  (* one line per grade *)
(* 10
   20
   30
   - : unit = () *)

List.map (fun n -> n * 2) [10; 20; 30];;   (* each grade doubled, stored in a list *)
(* - : int list = [20; 40; 60] *)
```

The reply `- : unit = ()` means "a nameless value, of type `unit`, worth `()`".

| | `List.iter` | `List.map` |
|---|---|---|
| Type | `('a -> unit) -> 'a list -> unit` | `('a -> 'b) -> 'a list -> 'b list` |
| The given function must return | `()` | Any value |
| Result | `()` | A list of the same length |
| Use | Print, write | Transform |

In a type, `->` separates what a function receives from what it returns, and `'b` is a second arbitrary type. Giving `List.iter` a function that computes, such as `fun n -> n * 2`, is rejected (`This expression has type int but an expression was expected of type unit`). To keep some of the elements (`List.filter`) or reduce them to a single value (`List.fold_left`), see [higher-order functions](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur).

## Comparing: `=` and `==`

OCaml has two equalities. `=` compares the **content** of values. `==` asks whether the two names designate **the same object in memory**, the area where the program keeps its values.

```ocaml
let a = [1]                  (* a first list *)
let b = [1]                  (* a second list, with the same content *)
let c = a                    (* another name for the first, without copying *)

let same_content = a = b     (* true *)
let same_object = a == b     (* false: two lists built separately *)
let same_name = a == c       (* true: c designates the object of a *)
```

| Equality | Opposite | Question asked |
|---|---|---|
| `=` | `<>` | Are the contents the same? |
| `==` | `!=` | Is it the same object? |

`==` serves to discard one precise element among elements that look alike. The example uses a [record](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques), a value made of named fields: here two marbles placed at the same spot.

```ocaml
type marble = { x : int; y : int }     (* a marble: two coordinates *)

let original = { x = 0; y = 0 }
let twin = { x = 0; y = 0 }            (* same content, other object *)
let marbles = [original; twin]

(* List.filter keeps the elements for which the function answers true *)
let without_content = List.filter (fun m -> m <> original) marbles
let without_object = List.filter (fun m -> m != original) marbles

let () = print_endline (string_of_int (List.length without_content))  (* prints 0 *)
let () = print_endline (string_of_int (List.length without_object))   (* prints 1 *)
```

With `<>`, both marbles disappear, because they have the same content. With `!=`, only `original` leaves.

`==` does not suit numbers: `1 == 1` answers `true` because a small integer is not a separate object in memory, which says nothing about other values. `=` also has its limit: comparing two functions raises `Invalid_argument "compare: functional value"`.

---

## Pitfalls

| Pitfall | What happens | Fix |
|---|---|---|
| Writing `[1, 2, 3]` | A list of a single triple, without error | Separate with `;` |
| Calling `List.hd` or `List.nth` without checking | `Failure` exception on a list that is too short | Use `match` |
| Repeating `list @ [element]` | The list is copied at each addition | Add in front with `::`, then `List.rev` once |
| Expecting `::` to modify the list | The old list stays as it is | Name the new list |
| Using `==` to compare contents | `false` between two identical lists | Use `=` |
| Mixing up `!=` and `<>` | `!=` answers `true` for two equal but distinct contents | Reserve `!=` for the "another object" case |

## Best practices

- Handle the empty list first in a `match`: it is the case that gets forgotten.
- Choose `List.map` to get values, `List.iter` to act.
- Use `=` by default, `==` only when object identity matters, and note it in a comment.
- Choose an [array](https://ocaml.org/manual/api/Array.html) when the program often reads by number.
- Consult the [`List` module documentation](https://ocaml.org/manual/api/List.html) before writing your own recursion.

## Key Takeaways

| Concept | To remember |
|---|---|
| List | Ordered sequence of values of the same type: `[10; 20; 30]` is an `int list` |
| Structure | Empty, or a head followed by a tail; `::` adds in front, `@` glues |
| Reading | From the start, with `match` or the `List` functions |
| `fun n -> ...` | An anonymous function; `fun _ -> ...` ignores its parameter |
| `iter` and `map` | `iter` acts and returns `()`; `map` returns a new list |
| `=` and `==` | Content versus object |
