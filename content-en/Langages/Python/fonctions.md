---
order: 6
---

# Functions

A Python function is declared using `def`. Functions are **first-class objects**: they can be stored in a variable, passed as arguments to another function, or returned by a function, just like any other value.

## Declaring and Calling a Function

```python
def addition(a, b):
    return a + b

result = addition(2, 3)   # 5
```

## Default Settings

```python
def greet(name, message="Hello"):
    return f"{message} {name}"

greet("John")            # "Hello John"
greet("John", "Hi")      # "Hi John"
```

> **Common pitfall: Never use a mutable object (list, dict) as a default value.** The default value is evaluated **only once**, when the function is defined, not on every call:

```python
def add_to_list(item, items=[]):  # WARNING: This list is SHARED across all calls
    items.append(item)
    return items

add_to_list(1)   # [1]
add_to_list(2)   # [1, 2] -> not [2]! The same default list was reused
```

Best practice:

```python
def add_to_list(item, items=None):
    if items is None:
        items = []   # a NEW list, created with each call
    items.append(item)
    return items
```

## `*args` and `**kwargs`: a variable number of arguments

```python
def total(*numbers):          # *args: groups any excess positional arguments into a tuple
    return sum(numbers)

total(1, 2, 3, 4)   # 10

def display_info(**options):  # **kwargs: groups excess named arguments into a dict
    for key, value in options.items():
        print(f"{key} : {value}")

display_info(name="John", age=25)
```

A **positional** argument is recognized by its place (`add(1, 2)`), a **named** argument by its name (`age=25`). The name `args` or `kwargs` is only a habit: only the stars count.

| Written in the definition | What the function receives | If there is nothing extra |
|---|---|---|
| `*args` | a [tuple](/?c=langages&s=python&p=listes-et-tuples#tuples-immutable-lists) (a non-modifiable sequence) of the excess positional arguments | `()`, an empty tuple |
| `**kwargs` | a [dictionary](/?c=langages&s=python&p=dictionnaires-et-ensembles) (name and value pairs) of the excess named arguments | `{}`, an empty dictionary |

In a call, `*` goes the other way on a list: each element becomes a positional argument.

```python
def volume(length, width, height):
    # multiplies the three dimensions received
    return length * width * height

dimensions = [2, 3, 4]   # a list of three numbers
volume(*dimensions)      # 24 -> equivalent to volume(2, 3, 4)
```

### When to avoid them

If the function expects arguments known in advance, write their names: Python then reports an omission.

```python
# the age is forgotten in both calls
def record(**info):
    return info                     # returns the received dictionary, whatever it is

record(name="John")                 # {'name': 'John'} -> the omission goes unnoticed

def strict_record(name, age):
    return {"name": name, "age": age}  # both pieces of information are required

# TypeError: missing 1 required positional argument: 'age' (a required argument is missing)
strict_record(name="John")
```

### Unpacking an existing dict in a call

`**` also works the other way around: spreading the keys/values of an ORDINARY dict (not necessarily named `kwargs`, nor collected via `**kwargs`) as named arguments of a call:

```python
def introduce(name, age):
    return f"{name} is {age} years old"

info = {"name": "Alice", "age": 30}
introduce(**info)              # equivalent to introduce(name="Alice", age=30)
```

Careful to distinguish: `**kwargs` in a function **definition** COLLECTS excess named arguments into a dict (seen above); `**my_dict` in a **call** does the opposite, it UNPACKS an existing dict to spread it as arguments.

## Keyword-only arguments

A `*` alone in the signature forces everything that follows to be passed by name, never by position:

```python
def create_user(name, *, email, active=True):
    return {"name": name, "email": email, "active": active}

create_user("John", email="john@example.com")   # OK
create_user("John", "john@example.com")         # TypeError: "email" must be named
```

## Lambda Functions

An anonymous function, limited to a single expression (no explicit `return`, no multi-line block):

```python
double = lambda x: x * 2
double(5)   # 10

# Typical use: as an argument to a function that expects a callback
numbers = [5, 2, 8, 1]
sorted_numbers = sorted(numbers, key=lambda x: -x)  # descending order
```

## Scope: where a name exists

The **scope** of a name (of a variable) is the part of the program where that name designates that variable. A name assigned (with `=`, `+=`...) inside a function is **local**: it exists only during the call, in that function. A name assigned outside any function is **global**.

```python
x = 1             # global x, created outside any function

def try_it():
    x = 99        # creates ANOTHER x, local to try_it()

try_it()          # runs the function
print(x)          # 1 -> the outer x has not changed

def modify():
    global x      # in this function, x designates the global x
    x = 99        # so it modifies the outer x

modify()          # runs the function
print(x)          # 99
```

Python decides that a name is local by reading the **whole** function before running it. Reading it before assigning it in the same function therefore raises an [exception](/?c=langages&s=python&p=gestion-des-erreurs) (an error that interrupts the program), `UnboundLocalError` ("local variable without a value"), even if an identical name exists outside.

```python
total = 10             # global total

def add():
    # UnboundLocalError: "+=" assigns total, so total is local and has no value yet
    total += 1

add()                  # the error happens during this call
```

| In the function | The name designates |
|---|---|
| only read, never assigned | the name found outside (enclosing function, then global) |
| assigned somewhere | a local name, throughout the function |
| declared `global x` | the global name |
| declared `nonlocal x` | the name of an enclosing function (see below) |

## Closures and `nonlocal`

A nested function can read the variables of the enclosing function; to **modify** them, `nonlocal` is required:

```python
def counter():
    total = 0

    def increment():
        # Without this, "total += 1" would create a new LOCAL variable inside increment(),
        # instead of modifying the enclosing one
        nonlocal total
        total += 1
        return total

    return increment

count = counter()
count()   # 1
count()   # 2 -> "total" was indeed preserved between calls
```

A **closure** is this nested function that keeps access to the enclosing function's variables, even after the latter has ended. See also [Decorators](/?c=langages-de-programmation&s=python&p=decorateurs), which is directly based on this mechanism.

## Pitfalls

| Pitfall | Consequence | What to do |
|---|---|---|
| A mutable object (modifiable in place: list, dictionary) as a default value | It is shared across all calls, not recreated each time | `None` by default, object created in the function |
| Assigning a global name in a function without `global` | A local name is created, the global does not change | Return the value with `return` |
| Reading a name before assigning it in the same function | `UnboundLocalError` | Pass it as a parameter, or declare it `global` or `nonlocal` |
| `**kwargs` instead of known arguments | An omission goes unnoticed | Name the parameters |

## Best practices

| Best practice | Why |
|---|---|
| `None` as the default value of a mutable parameter, then create the object in the function | Each call has its own object |
| Receive values as parameters and return them with `return`, rather than `global` | The call shows what goes in and what comes out |
| Reserve `*args` and `**kwargs` for cases where the number of arguments really varies | Python reports a forgotten argument |

## Key Takeaways

| | |
|---|---|
| **Key takeaways** | A Python function is a first-class object (storable, passable as an argument). `*args`/`**kwargs` handle a variable number of arguments (tuple and dictionary); `*list` and `**dictionary` unpack them in the call. A name assigned in a function is local to it, unless `global` or `nonlocal`. A closure keeps access to its enclosing function's variables. |
| **Tools you can use** | Default parameters, keyword-only arguments (`*`), lambdas, `global`, `nonlocal`. |
