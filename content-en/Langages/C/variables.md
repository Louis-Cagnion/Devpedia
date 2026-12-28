---
order: 1
---

# Variables and Data Types

As a reminder, [a variable is a labeled box that holds a value](/?c=bases-de-l-informatique&p=la-variable). In the C language, each variable also has a type that determines:

- The amount of memory allocated.
- The values it may contain.
- The operations that can be performed on it.

Understanding the different types of data is essential for writing efficient programs and gaining a better understanding of memory management.

## Integers (`int`)

The `int` type is used to store positive or negative integers.

```c
int age = 25;
int temperature = -5;
```

The size of an `int` depends on the machine's architecture, but it is generally 4 bytes (32 bits).

## Characters (`char`)

The `char` type is used to store a single character.

```c
char letter = 'A';
char digit = '5';
```

A `char` typically occupies 1 byte of memory and contains the ASCII value of the character.

> **Pitfall:** confusing `'A'` (single quotes) with `"A"` (double quotes). The first is a single `char` (the ASCII value 65); the second is a **string** of two bytes, `'A'` followed by the null character `'\0'` (see the dedicated section below). Writing `char letter = "A";` is a type error, not just a style difference.
>
> **Best practice:** reserve single quotes for a single character, double quotes for a string, even a one-character one.
>
> **Note:** the C standard doesn't specify whether a "bare" `char` (with no explicit `signed`/`unsigned`) is signed or unsigned: that choice depends on the compiler and the architecture. Code that stores something other than text in a `char` (a small numeric value, for example) should specify `signed char` or `unsigned char` rather than assuming either behavior.

## Booleans (`bool`)

Since the [C99](https://en.wikipedia.org/wiki/C99) standard, the language provides the `bool` type via the `stdbool.h` library.

```c
#include <stdbool.h>

bool isConnected = true;
bool isAdmin = false;
```

A boolean represents a logical value:

- `true`
- `false`

Before C99, it was common to use integers (`0` for false, a non-zero value for true).

> **Pitfall:** assuming a `bool` faithfully stores any integer assigned to it. `bool b = 5;` does not store `5`: any non-zero value is reduced to `1` (`true`) on assignment. Comparing `b == 5` afterward is therefore false, a result that surprises anyone expecting to get the original value back.
>
> **Best practice:** never reuse a `bool` as if it could still hold its original numeric value; stick to `true`/`false` once a variable is declared `bool`.

> **Note:** older C code (pre-C99, or code that doesn't include `stdbool.h`) still uses a plain `int` to represent a boolean. Reading such code requires keeping the same convention in mind: `0` is false, any other value is true, including negative values.

## Floating-point numbers

C offers several types for representing decimal numbers:

```c
float price = 9.99f;
double pi = 3.1415926535;
```

- `float`: single precision (32 bits)
- `double`: double precision (64 bits)

These types store an **approximation**, not an exact value: `0.1 + 0.2` does not equal exactly `0.3`. This behavior isn't specific to C: it comes from the IEEE 754 standard imposed by the processor, and shows up identically in [Python](/?c=langages-de-programmation&s=python&p=python), [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript), or [PHP](/?c=langages-de-programmation&s=php&p=php) (see the [Floating-Point Numbers](/?c=representation-des-donnees&p=nombres-flottants) chapter for an explanation of the encoding).

> **Pitfall:** comparing two floats with `==`, expecting `0.1 + 0.2 == 0.3` to be true. Because of the approximation, this test silently fails most of the time: no error, just an unexpected result.
>
> **Best practice:** compare two floats by their difference (`fabs(a - b) < epsilon`, a chosen tolerance), never by strict equality; see the [correct way to compare them](/?c=representation-des-donnees&p=nombres-flottants) for details.

Similarly, the range of integer values and their behavior on overflow follow from the number of bits allocated: see [Integers, Bits, and Overflow](/?c=representation-des-donnees&p=entiers-et-debordements).

## Strings

The C language does not have a native "string" type. A string is represented by an array of characters terminated by the null character (`\0`).

```c
char name[] = "Devpedia";
```

In memory:

```text
D e v p e d i a \0
```

A string is therefore simply a sequence of characters stored contiguously.

> **Pitfall:** confusing `sizeof(name)` with the actual length of the text. Here, `sizeof(name)` equals `9` (8 characters plus the `\0`), computed at **compile time** from the size of the array. But as soon as this same array is passed to a function, it behaves like a plain pointer (see the [equivalent pitfall with arrays](/?c=langages-de-programmation&s=c&p=boucles)): `sizeof` then returns the size of a pointer (often `8`), not that of the string.
>
> **Best practice:** use `sizeof` only on an array still declared as such in the current scope; use `strlen()` (which walks the string up to the `\0`) to get its actual length in any other context, especially inside a function that receives it as a parameter.

See also [Memory Management](/?c=langages-de-programmation&s=c&p=memoire) for the functions to prefer (`strncpy`, `snprintf`...) to never write past a string's actually allocated size.

### Two adjacent literals are joined

A string **literal** is a text written directly in the code, between double quotes. Two literals that follow each other, separated only by spaces or line breaks, are merged into one at compile time, which allows a long text to be split over several lines.

```c
#include <stdio.h>

int main(void)
{
    // a single string: "Hello world"
    const char *message = "Hello "
                          "world";

    printf("%s\n", message);
    return 0;
}
```

The `+` operator, on the other hand, does not **concatenate** (put end to end) two strings: `"Hel" + "lo"` is rejected by the compiler (`invalid operands to binary +`), because each text stands there for the address of its first character, and two addresses cannot be added. To join strings while the program runs, `snprintf` writes them one after the other into an array: `snprintf(buffer, sizeof(buffer), "%s%s", start, end);`.

### Searching and Comparing a String: `strcmp`, `strchr`, `strrchr`, `strstr`

```c
#include <string.h>

int strcmp(const char *s1, const char *s2);
char *strchr(const char *s, int c);
char *strrchr(const char *s, int c);
char *strstr(const char *haystack, const char *needle);
```

| Function | Role | Returns |
|---|---|---|
| `strcmp(s1, s2)` | Compares two strings character by character | `0` if equal; a negative or positive value otherwise, depending on which one precedes the other in ASCII order |
| `strchr(s, c)` | Searches for the **first** occurrence of character `c` in `s` | A pointer to that occurrence, or `NULL` if absent |
| `strrchr(s, c)` | Searches for the **last** occurrence of character `c` in `s` | A pointer to that occurrence, or `NULL` if absent |
| `strstr(haystack, needle)` | Searches for the first occurrence of the **substring** `needle` in `haystack` | A pointer to the start of that occurrence, or `NULL` if absent |

```c
if (strcmp(name, "admin") == 0) {
    printf("Welcome, administrator.\n");
}

char *at = strchr("user@example.com", '@');
if (at != NULL) {
    printf("Domain: %s\n", at + 1);
}

char *slash = strrchr("/home/louis/photo.jpg", '/');
if (slash != NULL) {
    printf("File name: %s\n", slash + 1);
}

if (strstr("Hello world", "world") != NULL) {
    printf("Substring found.\n");
}
```

> **Pitfall:** `strcmp()` doesn't return a boolean. `if (strcmp(a, b))` is true when the strings are **different** (non-zero result) -- the opposite of what a name starting with "str**cmp**are" intuitively suggests. Forgetting the `== 0` is a classic source of inverted logic.
>
> **Pitfall:** confusing `strchr()` (first occurrence) with `strrchr()` (last occurrence). To extract a file name from a full path, only `strrchr(path, '/')` gives the right result: `strchr()` would stop at the first `/` encountered, far too early in a multi-level path.

### Converting a String to a Number: `atof`, `atoi`

```c
#include <stdlib.h>

double atof(const char *s);
int atoi(const char *s);
```

| Function | Converts to | Example |
|---|---|---|
| `atof(s)` | `double` | `atof("3.14")` -> `3.14` |
| `atoi(s)` | `int` | `atoi("42")` -> `42` |

> **Pitfall:** neither `atof()` nor `atoi()` reports an invalid string. `atoi("abc")` returns `0`, exactly like `atoi("0")`: there's no way to distinguish a successful conversion to zero from a failed conversion. For input that needs validation (user data, command-line argument), prefer `strtol()`/`strtod()`: same conversions, but they indicate where the reading stopped, which lets you detect a failure.

## Pointers

Pointers are one of the most important features of the C language.

They're used to store the memory address of a variable.

```c
int age = 25;
int *ptr = &age;
```

Here:

- `age` holds a value.
- `ptr` holds the memory address of `age`.

Pointers are used to:

- Manipulate memory directly.
- Pass data to functions.
- Build complex data structures.

This is only a glimpse: see the dedicated [Pointers](/?c=langages-de-programmation&s=c&p=pointeurs) chapter for pointer arithmetic, passing by address, and the pitfalls involved (uninitialized pointer, untested `NULL`...).

## Structures (`struct`)

Structures let you group several pieces of data into a single object.

```c
struct User
{
    int id;
    char name[50];
};
```

They're often used to represent complex entities.

> **Pitfall:** comparing two structures with `==`. C doesn't allow this for a `struct` (compilation error), and even a byte-by-byte comparison (`memcmp`) can get it wrong: the compiler often inserts invisible padding bytes between fields to satisfy each type's memory alignment, and their content isn't guaranteed to be identical between two instances that are otherwise equal.
>
> **Best practice:** compare a structure field by field explicitly (`a.id == b.id && strcmp(a.name, b.name) == 0`), never by overall equality or by `memcmp` on the whole structure.

## Unions (`union`)

A `union` is written like a `struct`, but its fields (its **members**) are not stored one after another: they share **the same memory location**. Like a single locker where you store either a book or a pair of shoes, never both.

```text
struct { int integer; float real; }       union { int integer; float real; }

| integer (4 bytes) | real (4 bytes) |  | integer OR real (4 bytes) |
```

The diagram shows the difference: two locations for the structure, only one for the union.

```c
#include <stdio.h>                       // for printf

union Value {
    int integer;                         // 4 bytes
    float real;                          // 4 bytes
    char text[8];                        // 8 bytes: the biggest member
};

int main(void)
{
    union Value u;                       // a single area for the three members

    printf("%zu\n", sizeof u);           // 8: the size of the biggest (%zu displays a sizeof)
    u.real = 1.0f;                       // writes 4 bytes with the encoding of a float
    printf("%08X\n", (unsigned)u.integer); // 3F800000: same bytes read as an int
    u.integer = 0x41424344;              // 0x: number written in hexadecimal (base 16)
    u.text[0] = 'z';                     // overwrites the first byte of integer
    printf("%08X\n", (unsigned)u.integer); // 4142437A: 44 became 7A ('z')
    return 0;                            // success
}
```

`%08X` displays an integer in [hexadecimal](/?c=langages&s=c&p=operateurs-binaires#hexadecimal-one-digit-for-4-bits) on 8 digits. The `'z'` replaced the last digit displayed because the test machine stores the [least significant byte first](/?c=donnees&s=representation-des-donnees&p=organisation-en-memoire#byte-order-endianness).

| Action on a union | Effect |
|---|---|
| `sizeof` of the union | At least the size of the biggest member |
| Writing a member | Overwrites bytes of the other members |
| Reading a member other than the last one written | **Reinterprets** the same bytes with another type: no conversion |

A union does not remember which member was written. So you need a field next to it, often an **`enum`** (a list of names representing integers), which says which one is valid.

```c
#include <stdio.h>                       // for printf

enum Kind { INTEGER, REAL };             // two names: INTEGER is 0, REAL is 1

struct Number {
    enum Kind kind;                      // says which member of v is valid
    union {
        int integer;                     // valid if kind is INTEGER
        float real;                      // valid if kind is REAL
    } v;
};

static void display(struct Number n)     // static: function private to this file
{
    if (n.kind == INTEGER)               // check the label before reading
        printf("integer %d\n", n.v.integer);
    else
        printf("real %.1f\n", n.v.real); // %.1f: one digit after the decimal point
}

int main(void)
{
    struct Number a = { .kind = INTEGER, .v.integer = 42 };  // fields designated by name
    struct Number b = { .kind = REAL, .v.real = 2.5f };

    display(a);                          // integer 42
    display(b);                          // real 2.5
    return 0;                            // success
}
```

## Block scope and shadowing

A **block** is the code placed between two braces `{ }`. The **scope** of a variable is the part of the code where its name exists: from its declaration to the closing brace of its block. Outside it, the compiler answers that the name is not declared (`undeclared`).

An inner block can declare a variable with the same name as an outer variable. The new one **shadows** the old one until the end of the block: it is a second variable, not a modification of the first.

```c
#include <stdio.h>                       // for printf

int main(void)
{
    int total = 10;                      // outer variable

    if (total > 0) {                     // start of an inner block
        int total = 99;                  // new variable: shadows the first one
        printf("%d\n", total);           // 99
    }                                    // the second variable disappears here
    printf("%d\n", total);               // 10: the first one never changed
    return 0;                            // success
}
```

`-Wall -Wextra` (the options that ask the [compiler for warnings](/?c=langages&s=c&p=compilation)) do not report this shadowing. The `-Wshadow` option does:

```bash
gcc -Wall -Wextra -Wshadow scope.c
# warning: declaration of ‘total’ shadows a previous local
```

## Pitfalls

| Pitfall | Consequence | What to do |
|---|---|---|
| Confusing `'A'` and `"A"` | A character on one side, a 2-byte string on the other | Single quotes for a character |
| Expecting a `bool` to hold the assigned value | `bool b = 5;` contains `1` | Stick to `true`/`false` |
| Comparing two floats with `==` | Wrong result with no message | Compare their difference |
| `sizeof` on an array received by a function | Size of a pointer, not of the string | `strlen()` |
| Comparing two `struct` with `==` or `memcmp` | Compile error, or different padding bytes | Field by field |
| Testing `strcmp()` like a boolean | Inverted logic | Write `== 0` |
| Confusing `strchr()` and `strrchr()` | First occurrence instead of the last | Choose according to the direction searched |
| `atof()`/`atoi()` on invalid input | Silent `0` | `strtod()`/`strtol()` |
| Reading a `union` member other than the one written | The bytes are reinterpreted | Keep a label field |
| Redeclaring a name in an inner block | The outer variable does not change | Compile with `-Wshadow` |

## Best practices

| Practice | Why |
|---|---|
| Choose the narrowest type that covers the expected values | Rather than a systematic `int`/`double` |
| Compare floats by difference, strings with `strcmp`, structures field by field | Direct equality misleads or does not compile |
| Prefer `strtol()`/`strtod()` for input to validate | They report failure, `atoi()`/`atof()` do not |
| Accompany a `union` with an `enum` | You know which member to read |
| Add `-Wshadow` to the compilation | Shadowing becomes visible |

## Key Takeaways

Each C variable has a fixed type that determines its size in memory, the possible values and the allowed operations.

| Type | Description |
|--------|-------------|
| `bool` | Logical value (C99, `stdbool.h`) |
| `char` | Character |
| `int` | Integer |
| `float` | Decimal number |
| `double` | High-precision decimal number |
| `char[]` | String |
| `struct` | Custom set of data |
| `union` | Several members on the same location |
| `pointer` | Memory address |

The tools to know are grouped here.

| Need | Tool |
|---|---|
| A real boolean type | `stdbool.h` |
| Size of a type, at compile time | `sizeof` |
| Length of a string, at runtime | `strlen()` |
| Compare or search within a string | `strcmp()`, `strchr()`, `strrchr()`, `strstr()` |
| Convert a string to a number | `atof()`, `atoi()` |

Mastering these types is essential before moving on to more advanced concepts such as linked lists, binary trees, threads, or process management (see the chapters dedicated to each of these topics).

