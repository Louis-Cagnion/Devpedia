---
order: 9
---

# Lwt tasks and browser events

Ten characters move on screen while the player grabs one with the mouse. Yet an OCaml program writes only one line at a time: **Lwt** lets it carry out several activities by cutting them into small steps. This chapter shows how to start them, pause them, and wait for a gesture from the player.

## The setting: OCaml in the browser

The **browser** is the program that displays web pages (Firefox, Chrome). It does not run OCaml, but another language, [JavaScript](/?c=langages&s=javascript&p=javascript). The [`js_of_ocaml`](https://ocsigen.org/js_of_ocaml/) tool therefore translates the OCaml program into JavaScript.

| Name | Role |
|---|---|
| **Library** | Code already written by others, which the program uses |
| [`Lwt`](https://ocsigen.org/lwt/) | Task library |
| `js_of_ocaml` | Translator from OCaml to JavaScript |
| `js_of_ocaml-lwt` | The Lwt functions specific to the browser: pauses and events |
| [`opam`](https://opam.ocaml.org) | The tool that installs OCaml libraries |

The following commands are typed in a [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), in the folder containing the `page.ml` file.

```bash
opam install lwt js_of_ocaml js_of_ocaml-lwt   # installs the three libraries
# translates page.ml into an intermediate file, page.byte
ocamlfind ocamlc -package js_of_ocaml-lwt -linkpkg -o page.byte page.ml
js_of_ocaml page.byte -o page.js               # translates this file into JavaScript
```

`ocamlfind` locates the libraries named after `-package`, and `-linkpkg` joins them to the result. The web page, written in [HTML](/?c=langages&s=html&p=html), then loads `page.js`. It is made of **elements**: a text, a button, an image.

```html
<div id="box">Catch me</div>         <!-- an element of the page, named box -->
<script src="page.js"></script>      <!-- loads the program, after the element -->
```

In the browser, `print_endline` writes in the **console**, a panel of the developer tools (`F12` key) reserved for program messages.

## A single thread for all tasks

A **thread** of execution ([thread](/?c=langages&s=c&p=threads)) is a sequence of instructions executed one after the other. A web page has only one, as explained with [JavaScript](/?c=langages&s=javascript&p=asynchrone).

An Lwt **task** is an activity managed by the library, not by the system (the software that runs the machine). Lwt means *light-weight threads*: a task costs little to create, whether there are ten or ten thousand. All share the same thread.

| | System thread | Lwt task |
|---|---|---|
| Who chooses when to switch | The system, at any time | The task, when it pauses |
| Running at the same instant | Possible | Never in a page |

It is like a lone cook in front of several pots: he stirs one, and while it simmers, moves on to the next.

```text
single thread: [A: step 1][B: step 1]  free  [A: step 2][B: step 2]   free
                        ↑                  ↑
              A then B pause: the thread is given back
```

## Starting a task and pausing it

```ocaml
open Js_of_ocaml_lwt                   (* gives access to Lwt_js *)
open Lwt.Syntax                        (* enables the let* notation *)

let rec walk name step =               (* rec: the function calls itself *)
  if step > 3 then Lwt.return ()       (* end: an already finished task *)
  else (
    print_endline (name ^ ": step " ^ string_of_int step);   (* ^ glues two texts *)
    let* () = Lwt_js.sleep 0.2 in      (* pause of 0.2 second *)
    walk name (step + 1))              (* the rest, after the pause *)

let () =
  Lwt.async (fun () -> walk "A" 1);    (* starts A without waiting for its end *)
  Lwt.async (fun () -> walk "B" 1);    (* starts B in turn *)
  print_endline "both are started"
```

`fun () -> ...` is an anonymous function, which [`Lwt.async`](https://ocsigen.org/lwt/latest/api/Lwt) takes care of calling. `let rec` introduces [recursion](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur), which replaces the loop here. This program prints:

```text
A: step 1
B: step 1
both are started
A: step 2
B: step 2
A: step 3
B: step 3
```

`A` advances to its first pause, then `Lwt.async` hands control back to the next line, which starts `B`. The two walks seem simultaneous, while they alternate very short steps separated by pauses.

### `unit` and `unit Lwt.t`

[`()`, of type `unit`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative), is the value "nothing useful". `unit Lwt.t` is a task that **will produce** `()` later. The difference is that between a dish and the ticket that will let you collect it.

| Notation | Type | Meaning |
|---|---|---|
| `()` | `unit` | The value, right away |
| `Lwt.return ()` | `unit Lwt.t` | An already finished task |
| `Lwt_js.sleep 0.2` | `unit Lwt.t` | A task finished in 0.2 second |

`let* x = task in rest` waits for the end of `task`, stores its result in `x`, then runs `rest`. The `rest` must also be a task.

```ocaml
let pause () =
  let* () = Lwt_js.sleep 0.2 in   (* waits for the end of the pause *)
  print_endline "done"            (* rejected: this is a unit, not a task *)
```

The compiler (the program that checks and translates the code) replies `This expression has type unit but an expression was expected of type 'a Lwt.t`. You must add `; Lwt.return ()` to the last line. Here, `'a` means "any [type](/?c=langages&s=ocaml&p=inference-de-types)".

| Construction | Rule |
|---|---|
| `a; b` | Runs `a` (a `unit`) then `b`; the whole has the type of `b` |
| `if c then x else y` | `x` and `y` have the same type: two tasks, or two values |
| `if c then x` without `else` | Is worth `else ()`: `x` must be a `unit` |
| `let* () = task in rest` | `rest` is a task |

## Pitfall: the task that never yields

Lwt never interrupts a task: it keeps the thread until a real wait. Here is the walk without a pause.

```ocaml
let rec walk () =
  print_endline "one step";  (* no wait between two turns *)
  walk ()                    (* starts again immediately, endlessly *)
```

The loop does not stop: the other tasks are never created or resumed, and the browser can no longer draw the page. It looks frozen.

| Notation | Is control given back? |
|---|---|
| `let* () = Lwt_js.sleep 0.2 in` | Yes, for 0.2 second |
| `let* () = Lwt.return () in` | No: the task is already finished, the rest continues immediately |
| `Lwt_js.sleep 0.2;` without `let*` | No: the pause is created, but nobody waits for it |

The last notation compiles, with the warning `Warning 10 [non-unit-statement]: this expression should have type unit`: do not neglect it.

## Stopping a task

A recursive loop stops when one of its branches does not call itself again and returns `Lwt.return ()`, like `walk` after the third step. [`Lwt.cancel`](https://ocsigen.org/lwt/latest/api/Lwt) stops it from outside.

```ocaml
let rec count n =
  print_endline ("turn " ^ string_of_int n);
  let* () = Lwt_js.sleep 0.2 in      (* point where stopping can act *)
  count (n + 1)                      (* no ending branch *)

let () =
  let task = count 1 in              (* starts the counter and keeps the task *)
  Lwt.async (fun () ->
    let* () = Lwt_js.sleep 0.5 in    (* lets 0.5 second pass *)
    Lwt.cancel task;                 (* cancels the task *)
    print_endline "counter stopped";
    Lwt.return ())
```

The result is `turn 1`, `turn 2`, `turn 3`, then `counter stopped`. The Lwt documentation advises avoiding `Lwt.cancel` when a stopping condition in the task is enough.

## Waiting for an event: `Lwt_js_events`

An **event** is a fact the browser signals: mouse button pressed (`mousedown`), released (`mouseup`), mouse moved (`mousemove`). How they work is detailed with [JavaScript](/?c=langages&s=javascript&p=dom-et-evenements). The [`Lwt_js_events`](https://ocsigen.org/js_of_ocaml/latest/api/js_of_ocaml-lwt/Js_of_ocaml_lwt/Lwt_js_events) [module](/?c=langages&s=ocaml&p=modules) turns them into tasks.

| Function | What it does | Stops on its own? |
|---|---|---|
| `mousedown element` | Waits for the next press | Yes, after one event |
| `mouseup element` | Waits for the next release | Yes, after one event |
| `mousemoves element f` | Calls `f` at each movement | No, never |

The final `s` changes everything: without it, a single wait; with it, a loop. While `f` is running, `mousemoves` ignores new movements.

### Following a drag

A **drag** consists of pressing, moving the mouse, then releasing. A **flag** (a true or false slot) remembers whether the button is pressed. It is stored in a [reference](/?c=langages&s=ocaml&p=immuabilite-et-fonctions-pures): `:=` modifies it, `!` reads it.

```ocaml
open Js_of_ocaml                       (* gives access to Dom_html, the page objects *)
open Js_of_ocaml_lwt                   (* gives access to Lwt_js_events *)
open Lwt.Syntax

let pressed = ref false                (* the flag: button released at the start *)

let rec follow_presses element =
  let* _ = Lwt_js_events.mousedown element in            (* _: event ignored *)
  pressed := true;                                       (* raises the flag *)
  let* _ = Lwt_js_events.mouseup Dom_html.document in    (* on the whole page *)
  pressed := false;                                      (* lowers the flag *)
  follow_presses element                                 (* waits for the next press *)

let setup element =
  Lwt.async (fun () -> follow_presses element);
  Lwt.async (fun () ->                                   (* a single loop *)
    Lwt_js_events.mousemoves Dom_html.document (fun _event _loop ->
      if !pressed then print_endline "dragging";         (* acts if the button is pressed *)
      Lwt.return ()))                                    (* the function returns a task *)

let () = setup (Dom_html.getElementById "box")           (* the element of the page *)
```

`_event` and `_loop` are the two values `mousemoves` gives to the function: the description of the event and the loop itself. The leading underscore signals they are not used.

`Dom_html.document` designates the whole page. The mouse can leave the element during the drag: a release outside it would never reach its listening, the flag would stay raised and the element would stay stuck to the mouse.

### Event or timer?

| Need | Wait | Example |
|---|---|---|
| A player's gesture, at an unpredictable moment | An event | Press, release |
| A job at regular intervals, without the player | `Lwt_js.sleep` | Characters walking |

An element removed from the page receives no more gestures: the task waiting for its event stays suspended forever. It consumes nothing, and only `Lwt.cancel` stops it from outside.

### The alternative: the callback function

You can also give the browser a function it will call at each event (a *callback*), registered only once.

```ocaml
let register element =
  ignore                                        (* discards the returned identifier *)
    (Dom_html.addEventListener
       element                                  (* the listened element *)
       Dom_html.Event.mousedown                 (* the event type *)
       (Dom_html.handler (fun _ ->              (* the callback function *)
          pressed := true;
          Js._true))                            (* keeps the usual behavior *)
       Js._false)                               (* ordinary listening, without "capture" *)
```

[Capture](/?c=langages&s=javascript&p=dom-et-evenements) is another listening phase, not needed here.

| | Chain of `let*` | Callback function |
|---|---|---|
| "Where are we?" | The line currently waiting | A variable to keep up to date |
| Press then release | A single function, in order | Several functions |
| After each gesture | Restart by recursion | Nothing to restart |

## Pitfall: stacking listeners

Each wait registers its own **listener** (a function the browser notifies) on the target. `mousedown` removes its own when the event arrives. But two pending waits both react to the same press.

```ocaml
let rec faulty element =
  let* _ = Lwt_js_events.mousedown element in
  Lwt.async (fun () ->                  (* a new loop at EVERY press *)
    Lwt_js_events.mousemoves element (fun _ _ ->
      if !pressed then print_endline "dragging";   (* silent, but alive *)
      Lwt.return ()));
  faulty element
```

After three presses, three loops listen to movements. The `if` only makes them mute, without stopping them.

| Presses | `faulty` version | `setup` version |
|---|---|---|
| 1 | 1 loop | 1 loop |
| 3 | 3 loops | 1 loop |
| 100 | 100 loops | 1 loop |

## A setting shared by several tasks

A reference defined at file level is common to all tasks. Whoever modifies it changes its rate of evolution.

```ocaml
let speed = ref 1.0                 (* shared setting, a floating-point number *)

let rec speed_up n =
  if n > 3 then Lwt.return ()       (* three turns, then end *)
  else (
    speed := !speed +. 0.1;         (* +.: addition of floating-point numbers *)
    let* () = Lwt_js.sleep 0.1 in
    speed_up (n + 1))
```

| Who runs `speed_up 1` | Final value of `speed` |
|---|---|
| A single dedicated task | 1.3 |
| Two characters | 1.6 |
| Ten characters | 4.0 |

For a pace independent of the number of characters, give the setting to a single task.

Likewise, checking a condition in a loop with a tiny pause tests it a very large number of times for a single useful result. To count a duration, start the task at the very spot where the state changes.

```ocaml
let freeze () =
  print_endline "frozen";           (* the state change happens here *)
  Lwt.async (fun () ->
    let* () = Lwt_js.sleep 10.0 in  (* the duration starts from this change *)
    print_endline "thawed";
    Lwt.return ())
```

| Method | Precision | Cost |
|---|---|---|
| Task started at the change | The requested duration | A single wait |
| Check every N seconds | Up to N seconds of offset | One test per turn |

---

## Pitfalls

| Pitfall | What happens | Fix |
|---|---|---|
| Loop without a wait | The page freezes | `let* () = Lwt_js.sleep ... in` at each turn |
| `Lwt_js.sleep` without `let*` | No pause | Handle warning 10 |
| Ending a task with a `unit` | Type error | Finish with `Lwt.return ()` |
| `mouseup` listened on the element | Release missed outside it | Listen on `Dom_html.document` |
| `mousemoves` restarted at each press | Loops stack up | Start it once per element |
| Shared setting modified by each task | It evolves all the faster | Give it to a single task |

## Best practices

- Plan for each recursive loop a wait and, if it must end, a stopping branch.
- Wait for an event for a gesture, and time for a regular job.
- Set up the listening loops in a single place, run once per element.
- Read the compiler warnings before testing in the page.

## Key Takeaways

| Concept | To remember |
|---|---|
| Lwt task | Lightweight activity; all share the page's single thread |
| `unit Lwt.t` | A task that will produce `()` later |
| `let*` | Waits for a task, then runs the rest |
| `Lwt.async` | Starts a task without waiting for its end |
| `Lwt_js.sleep` | Pauses only the task and yields |
| `mousedown`, `mouseup` | Wait for an event, once |
| `mousemoves` | Endless loop: start it only once |
