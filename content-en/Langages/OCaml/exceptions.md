---
order: 11
---

# Exceptions

What should a division by zero return? No number fits. An **exception** is a signal that interrupts the current computation and travels up to the calling code until someone **catches** it (handles it). If nobody does, the program stops.

## Raising and catching

**Raising** an exception means sending this signal with `raise`. `try ... with` catches it: each line after `with` names an exception and says what to do, as in a [`match`](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques).

```ocaml
let divide a b =
  if b = 0 then raise Division_by_zero            (* interrupts the function here *)
  else a / b                                      (* normal case *)

let () =
  try print_endline (string_of_int (divide 10 0))   (* the watched computation *)
  with Division_by_zero ->                        (* only this exception *)
    print_endline "division impossible"           (* what runs instead *)
```

The program prints `division impossible`. `try` is an [expression](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative): the value of the computation and that of each catch have the same type. `try 1 with Not_found -> "x"` is rejected.

## Propagation

The exception leaves functions one by one, without running the rest of their lines.

```text
let () = try ... with          <- 3. caught here: the program continues
   └─ part                     <- 2. no try: passed through
        └─ divide  (raise)     <- 1. the exception starts
```

| | Returned value | Exception |
|---|---|---|
| Path | To the function that called | To the first `try` that recognizes it |
| Obligation for the caller | Use it or discard it | None, but without catching the program stops |

## The provided exceptions

| Exception | Raised by | Meaning |
|---|---|---|
| `Not_found` | `List.assoc`, `List.find` | The searched element is absent |
| `Failure "text"` | `failwith "text"`, `int_of_string` | An operation failed |
| `Invalid_argument "text"` | `invalid_arg "text"`, `List.nth` with a negative index | Call with a meaningless value |
| `Division_by_zero` | `/` and `mod` with integers | Zero divisor |
| `Match_failure` | An [incomplete `match`](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques) | Forgotten case |

`failwith` and `invalid_arg` never return a value: their type is arbitrary. They therefore suit the last case of a `match` that must return something else.

```ocaml
let f x =
  match x with
  | n when n > 0 -> sqrt (float n)                  (* when: extra condition *)
  | _ -> invalid_arg "f: x must be positive"        (* accepted where a float is expected *)

let () = ignore (f (-1))                            (* ignore: discards the result *)
```

In a file run with the `ocaml` command, the last line prints `Exception: Invalid_argument "f: x must be positive".` and stops the program.

## Declaring your own exceptions

`exception` creates a new signal, whose name starts with an uppercase letter, which can carry a value with `of`.

```ocaml
exception Not_enough_health of int                 (* carries an integer *)

let remove health damage =
  if damage > health then raise (Not_enough_health health)  (* passes the remaining health *)
  else health - damage

let () =
  match remove 10 30 with
  | rest -> Printf.printf "%d left\n" rest         (* normal case; %d: an integer *)
  | exception Not_enough_health h ->               (* a match also catches *)
      Printf.printf "too much damage, health: %d\n" h
```

`Printf.printf` prints a text with placeholders; `\n` goes to the next line. The program prints `too much damage, health: 10`.

| Form | When to use it |
|---|---|
| `try e with ...` | The normal case continues as is |
| `match e with ... \| exception ...` | The successful result also needs processing |

## Exception or `option`?

The [`option`](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques) type stores absence in the result. Several functions exist in both forms.

```ocaml
let () =
  match List.assoc_opt "kiwi" ["apple", 2] with   (* looks for the price of the kiwi *)
  | Some p -> print_endline (string_of_int p)     (* found *)
  | None -> print_endline "unknown"               (* absent: printed here *)
```

| | `option` | Exception |
|---|---|---|
| The type announces failure | Yes (`int option`) | No |
| The compiler forces handling it | Yes | No |
| Suits | A normal absence | A rare error, handled higher up |

A forgotten exception produces **no warning**: a function can raise `Empty` and the program compiles without a word, then stops at run time.

## Releasing what was opened

`Fun.protect` runs a cleanup action at the end, whether the computation succeeds or raises an exception.

```ocaml
let () =
  try
    Fun.protect
      ~finally:(fun () -> print_endline "tidied")  (* always executed *)
      (fun () -> raise Exit)                       (* the work, which fails *)
  with Exit -> print_endline "caught afterwards"   (* Exit: a provided exception *)
```

The program prints `tidied` then `caught afterwards`. `~finally:` is a labelled argument, and `fun () -> ...` an [anonymous function](/?c=langages&s=ocaml&p=listes).

## Exceptions and Lwt tasks

An [Lwt task](/?c=langages&s=ocaml&p=lwt-et-evenements) can fail **later**, after leaving the `try`. The latter then sees nothing.

```ocaml
open Lwt.Syntax

let fail_later () =
  let* () = Lwt.pause () in              (* yields once *)
  failwith "failed"                      (* fails after the pause *)

let faulty () =
  try fail_later ()                      (* the try is already left when failing *)
  with Failure m -> print_endline m; Lwt.return ()

let correct () =
  Lwt.catch
    (fun () -> fail_later ())            (* the watched task *)
    (function                            (* function: a match on the argument *)
      | Failure m -> print_endline m; Lwt.return ()
      | e -> Lwt.reraise e)              (* the others keep propagating *)
```

| Notation | Failure after a pause |
|---|---|
| `try ... with` around the call | Not caught |
| [`Lwt.catch`](https://ocsigen.org/lwt/latest/api/Lwt) | Caught |

In the [JavaScript](/?c=langages&s=ocaml&p=client-javascript-avec-js-of-ocaml) produced by `js_of_ocaml`, an exception not caught in a task started by `Lwt.async` prints `Exception during Lwt.async`, and the other tasks continue.

## Comparing with C and C++

| | OCaml | [C++](/?c=langages&s=cpp&p=exceptions) | [C](/?c=langages&s=c&p=appels-systeme-et-descripteurs) |
|---|---|---|---|
| Raise | `raise` | `throw` | No mechanism: special value and `errno` |
| Catch | `try ... with` | `try` / `catch` | Test the returned value |
| Ignored error | The program stops | The program stops | The program continues with a wrong value |

`errno` is a variable where C records the cause of the last error: nothing forces reading it.

---

## Pitfalls

| Pitfall | What happens | Fix |
|---|---|---|
| `with _ -> ...` | Swallows every error, even bugs (program mistakes) | Name the expected exceptions |
| `_` placed before other cases | The following ones are useless (`Warning 11`) | `_` last |
| `try` around an Lwt task | Late failure not caught | `Lwt.catch` |
| `match` after a `->` containing a `try` | The following cases are attached to the `try` | Surround the `try` with parentheses |
| Relying on the compiler | No alert for an uncaught exception | Document it with [`@raise`](/?c=langages&s=ocaml&p=documentation-du-code) |

The parentheses pitfall, in code:

```ocaml
let g x table =
  match x with
  | 0 -> (try List.assoc 1 table with Not_found -> 0)   (* parentheses: the try ends here *)
  | _ -> 2                                              (* case of the match *)
```

## Best practices

- Prefer `option` when absence is a normal case.
- Catch as precisely as possible, where the code knows what to do.
- Clean up with `Fun.protect`.
- To see where an exception started: compile with `ocamlc -g`, then run with the environment variable (a setting passed to the program) `OCAMLRUNPARAM=b`.

## Key Takeaways

| Concept | To remember |
|---|---|
| Exception | Signal that travels up to a catch, otherwise the program stops |
| `raise`, `try ... with` | Raise, catch |
| `exception Name of type` | Declare one |
| `failwith`, `invalid_arg` | Raise `Failure`, `Invalid_argument` |
| `Fun.protect` | Guaranteed cleanup |
| `Lwt.catch` | Catching a task |
