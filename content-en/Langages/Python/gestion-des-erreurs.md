---
order: 7
---

# Error Handling

Python signals an error by raising an **exception**, which interrupts the program's normal execution unless it is caught by a block `try` / `except`, a mechanism similar to modern [PHP](/?c=langages-de-programmation&s=php&p=php) exceptions (`throw` / `catch`).

## Reading a call trace

When an exception is not caught, Python stops and displays a **traceback**: the list of function calls that led to the error.

```python
def average(grades):
    # divides the sum of the grades by their number
    return sum(grades) / len(grades)

def show(grades):
    print(average(grades))   # calls average()

show([])                     # empty list: len() is 0
```

Displayed output (the path depends on your machine):

```text
Traceback (most recent call last):          <- "most recent call last"
  File "/home/alice/averages.py", line 8, in <module>     <- 1st call, outside any function
    show([])                     # empty list: len() is 0
    ^^^^^^^^
  File "/home/alice/averages.py", line 6, in show         <- then inside show()
    print(average(grades))   # calls average()
          ^^^^^^^^^^^^^^^                                 <- the part at fault
  File "/home/alice/averages.py", line 3, in average      <- most recent call
    return sum(grades) / len(grades)                      <- the line that failed
           ~~~~~~~~~~~~^~~~~~~~~~~~~
ZeroDivisionError: division by zero                       <- exception type and message
```

The `<-` arrows are annotations added here, Python does not display them.

| To read, in this order | What you find there |
|---|---|
| The last line | The type of the exception and its message |
| The `File` block just above | The file, the number and the text of the line that failed |
| The previous blocks, going up | Who called this function, then who called the caller |

## `try` / `except`

```python
try:
    result = 10 / 0
except ZeroDivisionError:
    print("Cannot divide by zero")
```

## Catching Multiple Types of Exceptions

```python
try:
    number = int(input("Enter a number: "))
    result = 10 / number
except ValueError:
    print("That is not a valid number")
except ZeroDivisionError:
    print("Cannot divide by zero")
except Exception as error:   # "catch everything else" -> place this LAST
    print(f"Unexpected error: {error}")
```

> **Note:** Intercepting `Exception` too broadly (or worse, a bare, untyped `except:`) hides programming errors that should instead cause the program to crash so they can be corrected: this should be reserved for cases where a failure is truly expected and is already handled immediately afterward.

## `else` and `finally`

```python
try:
    file = open("data.txt")
except FileNotFoundError:
    print("File not found")
else:
    print("File opened successfully")    # executed ONLY if no exception
    file.close()
finally:
    # executed IN ALL CASES, whether there is an exception or not
    print("Attempt finished")
```

`finally` is typically used to release a resource (close a file, a connection, etc.) regardless of whether an error occurred.

## The modes of `open()`

`open(path)` (seen above) opens in **read** mode by default. A second argument specifies the opening mode:

| Mode | Means | If the file already exists |
|---|---|---|
| `"r"` | Read (default) | Reads its content |
| `"w"` | Write | **OVERWRITES** all existing content |
| `"a"` | Append | Writes to the END, without erasing anything |
| `"x"` | Exclusive creation | Fails with `FileExistsError` |

```python
with open("log.txt", "a", encoding="utf-8") as f:
    f.write("New line\n")   # added at the end, previous content stays intact
```

> **Pitfall:** confusing `"w"` and `"a"` silently loses a file's existing content (`"w"` overwrites it upon opening, even before writing anything). Reserve `"w"` for a file you deliberately want to replace.

> **Note:** a file opened with `"a"` meant to stay open for a program's whole lifetime (e.g. a log file) usually skips `with`, since the resource must NOT be released after a single block: `with` remains preferable in every other case.

## Throwing Your Own Exceptions

```python
def calculate_age(birth_year):
    if birth_year > 2026:
        raise ValueError("Birth year cannot be in the future")
    return 2026 - birth_year
```

## Create a custom exception

```python
class InsufficientBalanceError(Exception):
    pass

def withdraw(balance, amount):
    if amount > balance:
        message = f"Balance of {balance}€ insufficient to withdraw {amount}€"
        raise InsufficientBalanceError(message)

    return balance - amount

try:
    withdraw(100, 150)
except InsufficientBalanceError as error:
    print(error)
```

A custom exception inherits from `Exception` (or a more specific subclass), which allows it to be distinguished from others in a targeted `except`, rather than relying on a generic error message.

## Chaining an Exception with `raise ... from`

When a function catches a technical exception and raises a different, more meaningful one for the caller (a "business" error), `raise ... from` keeps a trace of the original cause:

```python
class ConfigurationError(Exception):
    pass

def load_configuration(path):
    try:
        with open(path) as file:
            return file.read()
    except FileNotFoundError as error:
        raise ConfigurationError(f"Configuration not found: {path}") from error

try:
    load_configuration("config.ini")
except ConfigurationError as error:
    print(error)              # business message, readable by the caller
    print(error.__cause__)    # original FileNotFoundError, still accessible
```

The caller can catch only `ConfigurationError` (without knowing about `FileNotFoundError`), while still keeping, via `__cause__`, the full technical exception for debugging.

| Form | What is kept | Message shown in the traceback |
|---|---|---|
| `raise New(...)` (no `from`, inside an `except`) | Implicit chaining (`__context__`) | "During handling of the above exception, another exception occurred" |
| `raise New(...) from error` | Explicit chaining (`__cause__`) | "The above exception was the direct cause of the following exception" |
| `raise New(...) from None` | Nothing: the original cause is erased | No trace of the original exception |

> **Pitfall:** `raise ... from None` removes the original exception from the traceback, including in logs. Reserve it for cases where the technical detail truly adds nothing for the caller; when in doubt, keep `from error` rather than cutting the trace.

## Checking an assumption with `assert`

`assert condition, message` does nothing if the condition is true, and raises `AssertionError` with the message if it is false. It is used to check what the program assumes to be always true (an **internal assumption**) and to write [tests](/?c=tests&p=tests-unitaires).

```python
def average(grades):
    # assumption: the calling code never provides an empty list
    assert len(grades) > 0, "empty list of grades"
    return sum(grades) / len(grades)

average([])   # AssertionError: empty list of grades
```

**Never to check external input** (typed input, file, network): Python run with the `-O` option ("optimize"), or with the [environment variable](/?c=langages&s=python&p=modules-et-environnements) `PYTHONOPTIMIZE=1` (a setting passed to the program by the system), **removes** all `assert`s. The constant `__debug__` is then `False`, as opposed to `True` ordinarily.

```bash
python3 program.py                     # the asserts are executed
python3 -O program.py                  # the asserts are removed
# same effect as -O, for this command only
PYTHONOPTIMIZE=1 python3 program.py
```

For input, write a test that always stays active:

```python
def read_age(text):
    age = int(text)           # ValueError if the text is not a number
    if age < 0:               # check kept even with -O
        raise ValueError("age cannot be negative")
    return age                # the age is valid
```

## `with` Context Manager

`with` ensures that a resource is properly released, **even if an exception occurs**; a file opened with `with` always closes automatically when the block ends:

```python
with open("data.txt") as file:
    content = file.read()
# file.close() is called automatically here, regardless of whether everything went well or not
```

> **Note:** This relies on the special methods `__enter__` and `__exit__` (see [Object-Oriented Programming](/?c=langages-de-programmation&s=python&p=poo)): any custom class can define these two methods to be used with `with` (e.g., to manage opening and closing a network or database connection).

## Pitfalls

| Pitfall | Consequence |
|---|---|
| Catching `Exception` (or a bare `except:`) too broadly | Programming errors are hidden instead of crashing the program so they can be fixed |
| Opening in `"w"` instead of `"a"` | The existing content is lost |
| `raise ... from None` | The original exception disappears from the traceback |
| Checking external input with `assert` | The check disappears with `-O` or `PYTHONOPTIMIZE=1` |

## Best practices

| Best practice | Why |
|---|---|
| Catch the most precise exception type possible | Other errors stay visible |
| Use `with` for any resource to close or release | It is, even after an error |
| Chain with `raise ... from error` to turn a technical error into a business error (meaningful for the program's domain) | The original cause is kept |
| Read the traceback starting with the last line | It names the error |
| `assert` for internal assumptions and tests, `if ... raise ValueError(...)` for input | Input checking always stays active |

## Key Takeaways

| | |
|---|---|
| **To remember** | `try`/`except`/`else`/`finally` structures error handling. `with` guarantees a resource is released even if an exception occurs, via `__enter__`/`__exit__`. A traceback goes from the oldest call to the most recent and ends with the type and message of the exception. `assert` can be removed by `-O`. |
| **Usable tools** | Custom exceptions (inherit from `Exception`), `with`, `raise`, `assert`. |
