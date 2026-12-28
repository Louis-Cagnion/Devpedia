---
order: 18
---

# Factoring: naming a rule written in several places

**Factoring** means writing once what was copied, then using it from every place that needs it. This chapter deals with the most discreet case: a **condition** (the question that makes the program choose between two paths, see [conditions in Python](/?c=langages&s=python&p=conditions)) copied from one end of the code to the other. The copying of whole instructions is handled by [indexed structures](/?c=qualite-performance-et-outils&s=qualite-et-architecture-du-code&p=eviter-la-repetition-structures-indexees), that of data by [the single source of truth](/?c=qualite-performance-et-outils&s=qualite-et-architecture-du-code&p=source-unique-de-verite).

## The defect: one rule, two copies

A shop offers free delivery in France from 50 euros. The same condition is written in the cart page and in the invoice calculation. The threshold then drops to 40 euros, and only one copy is changed. Here is `shop.py`, a [Python](/?c=langages&s=python&p=python) program:

```python
def cart(total, country):
    if total >= 40 and country == "FR":             # threshold changed here
        return "free delivery"
    return "paid delivery"


def invoice(total, country):
    fee = 5                                         # delivery fee, in euros
    if total >= 50 and country == "FR":             # old threshold forgotten
        fee = 0
    return total + fee


print(cart(45, "FR"))                               # what the page announces
print(invoice(45, "FR"))                            # what the customer pays
```

```text
free delivery
50
```

The page announces free delivery, the 45 euro invoice asks for 50. Python shows no error: each copy is valid code.

## The fix: a function bearing the name of the rule

A [function](/?c=langages&s=python&p=fonctions) is a block of instructions given a name, so it can be run from several places. The condition is written there once, and each place **calls** it by name.

```python
def free_delivery(total, country):
    """Tells whether the order is delivered without fee."""
    return total >= 40 and country == "FR"          # the rule, written only once


def cart(total, country):
    if free_delivery(total, country):
        return "free delivery"
    return "paid delivery"


def invoice(total, country):
    fee = 5                                         # delivery fee, in euros
    if free_delivery(total, country):
        fee = 0
    return total + fee


print(cart(45, "FR"))
print(invoice(45, "FR"))
```

```text
free delivery
45
```

| | Copied condition | Named condition |
|---|---|---|
| Lines to change when the threshold changes | One per copy, all to be found | A single one |
| What the code says at the point of use | `total >= 40 and country == "FR"`: a calculation to interpret | `free_delivery(total, country)`: the program's rule |
| Forgetting a copy | Two contradictory behaviors, no error | Impossible: there is only one copy |

## When to do it

The criterion is not the size of the code, but **the number of places to change when the rule changes**. A short condition copied three times deserves a function, even if the program does not get shorter.

| Situation | Name the condition? | Reason |
|---|---|---|
| The same rule is tested in several places | Yes | A rule change must reach them all |
| A long condition, in a single place | Possible | The name makes it readable, with no copy at stake |
| Two conditions identical **by chance** (two different rules are worth 40 today) | No | They will change separately: merging them would tie two unrelated rules |

To find the copies, a text search in the project is often enough, with [`grep`](/?c=langages&s=bash&p=traitement-de-texte) or the code editor's search:

```bash
grep -n "total >=" shop.py          # -n: prints the number of each found line
```

```text
2:    if total >= 40 and country == "FR":             # threshold changed here
9:    if total >= 50 and country == "FR":             # old threshold forgotten
```

The search covers the common start of the condition: searching for `total >= 40` would not have shown the copy left at 50.

## In OCaml, the function is written before its use

In [OCaml](/?c=langages&s=ocaml&p=ocaml), a name is only known from the line that follows its definition. The common function therefore goes **before** its first use in the file.

```ocaml
let cart total =                                    (* use placed too early *)
  if free_delivery total then "free" else "paid"

let free_delivery total = total >= 40               (* definition: too low *)

let () = print_endline (cart 45)                    (* prints the result *)
```

```text
Error: Unbound value free_delivery
```

*Unbound value* means "name unknown at this spot". Moving the definition up, the program works:

```ocaml
let free_delivery total = total >= 40               (* defined first *)

let cart total =
  if free_delivery total then "free" else "paid"

let () = print_endline (cart 45)                    (* prints: free *)
```

## Pitfalls

| Pitfall | Consequence | Fix |
|---|---|---|
| Changing only one of the copies | Two parts of the program apply two rules, with no error message | A single function |
| Giving a name that describes the calculation (`total_above_40`) | The name becomes wrong as soon as the threshold changes | Name the rule: `free_delivery` |
| Creating the function and leaving an old copy | The forgotten copy keeps the old rule | Search for all copies, then rerun the search after the fix |
| Merging two conditions that look alike without saying the same thing | Changing one changes the other | Two functions, one per rule |

## Best practices

- Name a rule as soon as it is tested in a second place.
- Choose a name that reads well in the `if`: `if free_delivery(total, country)`.
- Check the result with a [unit test](/?c=tests&p=tests-unitaires) (a test that calls a single function) just below and just above the threshold.

## Key Takeaways

| | |
|---|---|
| **To remember** | A condition written in several places is named in a function, called everywhere: a single line to change when the rule changes, and the name states the program's rule. |
| **Usable tools** | A function, `grep -n` or the editor's search to find the copies, a unit test to check the rule. |
| **Pitfalls to avoid** | Changing a single copy; leaving a copy after the fix; merging two different rules; in OCaml, calling the function before defining it. |
| **Best practices** | Count the places to change rather than the lines saved. |
