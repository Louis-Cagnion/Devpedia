---
order: 1
---

# Basic Variables and Types

Python is **dynamically typed**: a variable does not have a type declared in advance; it simply takes on the type of the value assigned to it, and can freely change types during the course of the program (unlike [PHP](/?c=langages-de-programmation&s=php&p=php) or [C](/?c=langages-de-programmation&s=c&p=c), where the type of a typed property or variable remains fixed once declared).

## Declare a variable

```python
age = 25           # int
price = 9.99       # float
name = "Devpedia"  # str
active = True      # bool
nothing = None     # equivalent to null/NULL

age = "twenty-five"    # Perfectly valid: `age` becomes a `str` without declaring anything
```

> **Note:** Unlike PHP (`$variable`), Python does not use any special symbol to denote a variable: just a name, in lowercase with underscores by convention (`user_name`, not `userName`).

## Check the type of a variable

```python
type(age)             # <class 'int'>
isinstance(age, int)  # True -> preferred over type() == int in a condition
```

## Operators

```python
a, b = 5, 3   # multiple assignments on a single line

a + b   # 8
a - b   # 2
a * b   # 15
a / b   # 1.6666... -> real division, always a float
a // b  # 1 -> integer division (floor division)
a % b   # 2 -> modulo
a ** b  # 125 -> power

a == b    # False
a != b    # True
a and b   # AND logical (not '&&')
a or b    # Logical OR (not '||')
not a     # Logical "NOT" (not '!')
```

> **Note:** Python uses the keywords `and` / `or` / `not` rather than the symbols `&&` / `||` / `!` found in PHP, [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript), or C.

## `==` vs `is`: value or object?

These two operators are often confused, even though they ask two different questions:

| Operator | Compares | Question asked |
|---|---|---|
| `==` | the **value** | "is their content identical?" |
| `is` | the **identity** | "is it the same object in memory?" |

```python
a = [1, 2, 3]
b = [1, 2, 3]
c = a

a == b  # True  -> same content
a is b  # False -> two distinct lists in memory
a is c  # True  -> c and a refer to the same object
```

This is exactly the distinction between comparison by **value** and comparison by **reference** you find in C with pointers: `*p1 == *p2` (the pointed-to values) versus `p1 == p2` (the addresses). See the C [Pointers](/?c=langages-de-programmation&s=c&p=pointeurs) chapter.

### Why `is None` and not `== None`

To test whether a variable is `None`, the Python convention is `is None`:

```python
if value is None:  # recommended
if value == None:  # to avoid
```

Two reasons:

- `None` is a **singleton**: only one instance of it exists in the whole program. Testing identity is therefore correct by construction, and slightly faster.
- `==` can be **overridden** by a class via `__eq__`. An object can therefore perfectly well answer `True` to `== None` while not actually being `None`, which makes the test unreliable.

This is what explains the `None` sentinel pattern used for mutable default arguments (see the [Functions](/?c=langages-de-programmation&s=python&p=fonctions) chapter).

> The same reasoning applies to `True`/`False`, which are also singletons. In practice you rarely write `is True`: you test `if condition:` directly.

## F-strings: Inserting Variables into Text

```python
name = "John"
age = 25

print(f"{name} is {age} years old")          # John is 25 years old
print(f"In 10 years: {age + 10} years old")  # a real expression, not just a variable
```

F-strings (with the prefix `f` before the quotation marks) are the recommended modern method, replacing `"{} is {} years old".format(name, age)` or concatenation with `+`.

### The `!r` conversion flag

```python
text = ""
# Received: '' -> repr(): shows the quotes, so the empty string is visible
print(f"Received: {text!r}")
# Received:    -> normal insertion: nothing to see, unreadable in a debug message
print(f"Received: {text}")
```

`!r` calls `repr(x)` before insertion (equivalent to `f"{repr(x)}"`): useful in an error message to distinguish `""` (empty string) from `" "` (space), or more generally to see the exact value received rather than its "clean" display. `!s` (`str(x)`, the default behavior) and `!a` (`ascii(x)`, escapes non-ASCII characters) also exist, more rarely useful.

### Writing a brace: `{{` and `}}`

In an f-string, braces `{ }` surround an expression to compute. To display a brace, you **double** it. An ordinary string (without `f`) on the contrary keeps both braces as they are.

```python
age = 25

print(f"{{age}} is {age}")     # {age} is 25 -> "{{" and "}}" give a single brace
print(f"{{{age}}}")            # {25} -> a written brace, then the value, then another
print("{{age}}")               # {{age}} -> no f: nothing is transformed
```

A lone brace in an f-string (`f"}"`) is rejected before execution, with a `SyntaxError` (writing error). The `.format()` method, mentioned above, also reads `{{` as a single brace.

## Immutability of Strings

Just like in PHP, a Python string is **immutable**: any "modification" actually creates a new string; it never modifies the original one in memory.

```python
text = "hello"
text.upper()      # returns "HELLO", DOES NOT MODIFY the text
print(text)       # always "hello"

text = text.upper()  # You need to reassign it to "save" the change
```

## Joining a list into a string: `str.join()`

```python
words = ["Python", "is", "readable"]

" ".join(words)   # "Python is readable"
", ".join(words)  # "Python, is, readable"
"".join(words)    # "Pythonisreadable" -> empty separator: nothing between elements
```

> **Pitfall:** the order is reversed compared to the intuition from other languages: it's the SEPARATOR that calls `.join()`, never the list (`", ".join(words)`, not `words.join(", ")`). `.join()` also requires that every element already be a string; joining a list of numbers raises a `TypeError` without a prior conversion (`", ".join(str(n) for n in numbers)`).

## Splitting text into lines: `str.splitlines()`

```python
text = "line1\nline2\r\nline3"

# ["line1", "line2", "line3"]     -> recognizes both \n AND \r\n, no \n left in the result
text.splitlines()
text.split("\n")   # ["line1", "line2", "line3\r"]    -> "\r" stays stuck to "line3"
```

`.splitlines()` recognizes both `\n` (Unix line endings) and `\r\n` (Windows) as a separator, never leaving a line-break character in the result: more reliable than `.split("\n")` on text whose origin (and therefore line-ending convention) isn't guaranteed, for example a file downloaded or generated on another machine.

## Summary of Basic Types

| Type | Example | PHP Equivalent |
|---|---|---|
| `int` | `25` | `int` |
| `float` | `9.99` | `float` |
| `str` | `"text"` | `string` |
| `bool` | `True` / `False` | `bool` |
| `None` | `None` | `null` |

See also the chapters on lists/tuples and dictionaries/sets for composite data structures.

## Pitfalls

| Pitfall | Consequence |
|---|---|
| Confusing `==` and `is` | Two objects with identical content are not necessarily the same object in memory |
| Calling `text.upper()` without reassigning | `text` does not change: a string is immutable |
| `words.join(", ")` instead of `", ".join(words)` | It is the separator that calls `.join()` |
| `.split("\n")` on text with Windows line endings | A `\r` stays stuck to the lines |
| A brace not doubled to display it in an f-string | It is read as the start or end of an expression |

## Best practices

| Best practice | Why |
|---|---|
| `is None` rather than `== None` | `==` can be overridden by a class |
| F-strings rather than concatenation to insert a variable | More readable |
| `{value!r}` in an error message | You see the exact value received |
| `.splitlines()` to split a text into lines | Works with `\n` and `\r\n` |

## Key Takeaways

| | |
|---|---|
| **Key takeaways** | Python is dynamically typed: a variable takes on the type of its value, with no prior declaration, and can change type. `==` compares value, `is` compares identity (the same object in memory). In an f-string, `{{` and `}}` display a brace. |
| **Tools you can use** | `type()`/`isinstance()`, f-strings for interpolation, `is None` to test for a missing value. |
