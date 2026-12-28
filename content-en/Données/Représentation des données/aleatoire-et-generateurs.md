---
order: 5
---

# Randomness and Generators

A processor is a deterministic machine: identical inputs, identical outputs. It therefore cannot produce true randomness. What `random()` functions provide isn't randomness, but a sequence of **computed** numbers that statistically resembles randomness. Hence their exact name: **pseudo**-random number generators (PRNGs).

This distinction isn't a theoretical detail: confusing the two categories of generators is a classic security flaw.

## A PRNG is a deterministic sequence

A PRNG starts from an initial state, the **seed**, and applies a formula to produce each following value. Same seed, same sequence, always, on every machine.

```python
import random

random.seed(42)
print(random.randint(1, 100))   # 82
print(random.randint(1, 100))   # 15

random.seed(42)                 # starting over from the same seed
print(random.randint(1, 100))   # 82 -> identical
```

In [C](/?c=langages-de-programmation&s=c&p=c), `rand()` with no `srand()` implicitly uses seed `1`: a program run again produces **exactly the same sequence**. Hence the habit of seeding with the current time:

```c
srand(time(NULL));   // different seed every second
int roll = rand() % 100;
```

**This determinism is often a feature**, not a flaw:

- **scientific reproducibility**: fixing the seed makes it possible to exactly replay a model's training run (see [Model Training and Gradient Descent](/?c=ia&s=fondamentaux-du-deep-learning&p=entrainement-descente-de-gradient));
- **tests**: a test that uses randomness must be reproducible to be diagnosable;
- **procedural generation**: an entire game world can be regenerated identically from a single seed.

## The predictable-seed pitfall

Seeding with `time(NULL)` has a downside: the time is **known to everyone**. If a session token is drawn from a PRNG seeded with a timestamp, an attacker who roughly knows the creation time only has a few thousand seeds to try to regenerate the whole sequence.

Worse: a classic PRNG is designed to be **fast and well distributed**, not unpredictable. With enough observed values, you can recover the internal state and **predict every subsequent value**. This isn't an implementation weakness, it's outside its design goals.

## Two families not to confuse

| | Classic PRNG | CSPRNG (cryptographic) |
|---|---|---|
| Goal | Speed, good distribution | Unpredictability |
| Predictable? | Yes, from the state | No, even knowing the outputs |
| Seed source | Often the clock | System entropy |
| C | `rand()` | `getrandom()`, `/dev/urandom` |
| [Python](/?c=langages-de-programmation&s=python&p=python) | `random` | `secrets` |
| [PHP](/?c=langages-de-programmation&s=php&p=php) | `rand()`, `mt_rand()` | `random_bytes()`, `random_int()` |
| [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript) | `Math.random()` | `crypto.getRandomValues()` |

**The rule is simple and has no exception: as soon as a value must be unpredictable, use a CSPRNG.** This covers session tokens, CSRF tokens, password reset codes, salts, secret identifiers, keys.

```python
import secrets
token = secrets.token_hex(32)     # unpredictable
```

```php
$token = bin2hex(random_bytes(32));   // not uniqid() or mt_rand()
```

See PHP's [Securing Your Data](/?c=langages-de-programmation&s=php&p=securite) chapter, where CSRF tokens rely precisely on `random_bytes()`.

> Conversely, don't use a CSPRNG to shuffle a display list or simulate a die roll: it's slower and consumes entropy for no benefit.

## Where does real entropy come from?

The operating system collects physical events that are hard to predict: precise intervals between keystrokes and hardware interrupts, thermal noise, and on recent processors a dedicated instruction ([`RDRAND`](https://en.wikipedia.org/wiki/RDRAND)). It feeds an entropy pool with this, exposed on Linux via [`/dev/urandom`](https://man7.org/linux/man-pages/man4/urandom.4.html).

This is where a CSPRNG draws its seed, and it's what makes it unpredictable: the seed itself follows no formula.

## The modulo bias

A subtle but real mistake: bringing a draw into a range with `%` **unbalances** the probabilities when the generator's range isn't a multiple of the interval.

```c
// rand() returns 0..32767, i.e. 32768 values
int roll = rand() % 3;   // 0..2
```

32768 isn't divisible by 3: the values `0` and `1` come up 10,923 times, the value `2` only 10,922 times. The bias here is negligible, but it becomes significant when the requested range approaches the generator's range.

The fix is to **reject** draws that fall in the excess zone, or more simply to use a function that does it for you:

```python
random.randint(0, 2)      # handles the uniform distribution
secrets.randbelow(3)      # same, cryptographic version
```

The same reasoning applies to `Math.random()` in JavaScript or `mt_rand()` in PHP: prefer the dedicated function over an improvised `%`.

## `Random.int` in OCaml: the bound is excluded

In [OCaml](/?c=langages&s=ocaml&p=ocaml), [`Random.int n`](https://ocaml.org/manual/api/Random.html) returns an integer from `0` to `n - 1`: the **bound** `n` is never drawn. `Random.int 100` therefore has 100 possible values, from 0 to 99. `n` must be greater than 0 (`Random.int 0` raises the [exception](/?c=langages&s=ocaml&p=exceptions) `Invalid_argument "Random.int"`) and less than 2³⁰.

To get "true" in a given percentage of cases, you have to count the values that pass the test:

| Test | Values that pass | Actual chance |
|---|---|---|
| `Random.int 100 <= 2` | 0, 1, 2 | 3% |
| `Random.int 100 < 2` | 0, 1 | 2% |
| `Random.int 100 + 1 <= 2` (`+ 1` shifts the draw to 1 to 100) | 1, 2 | 2% |

A **simulation** checks it: you repeat the draw a large number of times and count the successes. This file is run with the command [`ocaml`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative#running-an-ocaml-file):

```ocaml
let () =                                          (* program entry point *)
  Random.init 42;                                 (* 42 is the seed *)
  let runs = 100_000 in                           (* _ separates thousands: 100000 *)
  let loose = ref 0 and strict = ref 0 in         (* two mutable counters (ref) at 0 *)
  for _ = 1 to runs do                            (* repeats 100000 times *)
    if Random.int 100 <= 2 then incr loose;       (* incr adds 1 to the counter *)
    if Random.int 100 < 2 then incr strict        (* second test, on another draw *)
  done;                                           (* end of the loop *)
  (* %d takes an integer, \n starts a new line, ! reads the value of a counter *)
  Printf.printf "<= 2 : %d\n< 2  : %d\n" !loose !strict
```

```text
<= 2 : 2925
< 2  : 2023
```

Over 100,000 draws, `<= 2` succeeds about 3,000 times and `< 2` about 2,000. The exact counts change with the seed.

## Two draws in a row: the second chance is not the one you write

A **[probability](/?c=fondamentaux&s=mathematiques&p=les-probabilites-de-base)** is the chance that an event happens. Suppose two results, A and B, that must each come out 10% of the time. You draw for A, then, **only if A failed**, you draw for B with another 10%.

```text
100 trials
 |-- 10 : A succeeds (we stop)
 `-- 90 : A fails, we draw for B
         |-- 10 % of 90 =  9 : B succeeds  (9 % of the total, not 10 %)
         `-- the rest   = 81 : nothing
```

The second draw only covers the remaining 90%. For B to come out 10% **of the total**, it must take 10 chances out of 90: `Random.int 90 + 1 <= 10`.

```ocaml
(* Counts how many times the SECOND draw succeeds, over [runs] trials. *)
let seconds values runs =
  let hits = ref 0 in                                           (* counter at 0 *)
  for _ = 1 to runs do                                          (* one turn per trial *)
    if Random.int 100 + 1 <= 10 then ()                         (* A succeeds: nothing to do *)
    else if Random.int values + 1 <= 10 then incr hits          (* else draw for B *)
  done;
  !hits                                                         (* returned value *)

let () =
  Random.init 42;                                               (* fixed seed *)
  Printf.printf "100 values : %d\n" (seconds 100 100_000);      (* B draws among 100 values *)
  Printf.printf "90 values  : %d\n" (seconds 90 100_000)        (* B draws among 90 values *)
```

```text
100 values : 9146
90 values  : 9900
```

| Second draw | Calculation | Expected | Measured over 100,000 trials |
|---|---|---|---|
| Among 100 values | 90% × 10/100 | 9% | 9.1% |
| Among 90 values | 90% × 10/90 | 10% | 9.9% |

> **Best practice:** when in doubt about a probability, measure it with a small file run separately, outside the project, rather than working it out in your head.

## Capped growth: `min` against one step too many

Same family of mistake, without randomness: a size grows by 10% at each step up to a limit. Testing the limit **before** multiplying lets the last step go past it. The function `min a b`, which returns the smaller of two values, caps it.

```ocaml
let limit = 200.0                                         (* 200 pixels, floating number *)

(* Grows [size] up to the limit; returns the final size and the number of steps. *)
let rec grow size step capped =
  if size >= limit then (size, step)                      (* limit reached: stop *)
  else
    let next = size *. 1.1 in                             (* *. multiplies floats *)
    grow (if capped then min limit next else next) (step + 1) capped

let () =
  let size, step = grow 50.0 0 false in                   (* start at 50, no cap *)
  Printf.printf "without min: %.1f px in %d steps\n" size step;  (* %.1f: one decimal *)
  let size, step = grow 50.0 0 true in                    (* same start, with cap *)
  Printf.printf "with min   : %.1f px in %d steps\n" size step
```

```text
without min: 208.9 px in 15 steps
with min   : 200.0 px in 15 steps
```

`let rec` declares a function that calls itself ([recursion](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur)). At the fourteenth step, the size is about 189.9: it is below the limit, so it is multiplied once more and reaches 208.9. `min limit next` brings it back to 200.

---

## 📋 Summary

| | |
|---|---|
| **Key takeaways** | A classic PRNG is a deterministic sequence (same seed = same sequence): useful for tests and reproducibility, but never for a value that must stay secret. A CSPRNG draws its seed from system entropy, which makes it unpredictable. |
| **Tools you can use** | `secrets`/`random_bytes()`/`crypto.getRandomValues()` (CSPRNG) vs. `random`/`rand()`/`Math.random()` (classic PRNG). |
| **Pitfalls to avoid** | Using a classic PRNG (or a predictable seed like the clock) for a session token, a salt, or any value that must stay secret. Writing `Random.int 100 <= 2` for 2% (it is 3%). Believing that a second draw made only after the first one fails keeps the same chance over the total. Testing a limit before multiplying, without `min`. |
| **Best practices** | Systematic CSPRNG as soon as a value must be unpredictable; use a dedicated function (`randint`, `randbelow`) rather than an improvised `%` to bring a draw into a range. Measure a doubtful probability by simulation. |
