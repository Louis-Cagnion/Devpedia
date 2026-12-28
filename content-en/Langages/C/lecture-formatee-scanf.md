---
order: 24
---

# Formatted Reading: `scanf` and `sscanf`

The chapter on [variadic functions](/?c=langages-de-programmation&s=c&p=fonctions-variadiques) covers `printf`: converting typed values into a formatted string. `scanf` (and its variant `sscanf`) performs the **opposite** operation: extracting typed values from a string, following a given format.

## `sscanf`: Extracting Values from a String

```c
#include <stdio.h>

int jour, mois, annee;
int trouves = sscanf("25/12/2026", "%d/%d/%d", &jour, &mois, &annee);

// trouves is 3: jour=25, mois=12, annee=2026
```

`sscanf` reads the source string by comparing it against the given format: each `%d`/`%s`/`%f`... consumes the corresponding part of the string and writes the converted value to the provided address (hence the `&` before each variable, as with any output pointer in C). Format characters that are **not** a specifier (the `/` here) must appear **exactly as they are** in the source string for parsing to continue.

| Specifier | Expected type | Example source string |
|---|---|---|
| `%d` | `int` | `"42"` |
| `%f` | `float` | `"3.14"` |
| `%c` | `char` (a single character) | `"a"` |
| `%s` | String (`char*`), stops at the first space | `"bonjour"` |

## The Return Value: The Number of Fields Actually Read

`sscanf` returns the **number of successful conversions**, not a simple binary success/failure: essential information, because parsing can stop partway through the format without producing any visible error:

```c
int jour, mois, annee;
int trouves = sscanf("25-12", "%d/%d/%d", &jour, &mois, &annee);

// trouves is 1: jour=25 is read, then the expected "/" does not match the actual "-":
// parsing stops, mois and annee remain UNINITIALIZED
```

> **Pitfall:** ignoring the return value of `sscanf` and directly using the variables that were supposed to be filled. If the format does not fully match the source string, some variables are **never written**: reading them afterward reads an uninitialized value, undefined behavior that may work "by luck" in testing and fail silently elsewhere.
>
> **Best practice:** always compare the return value of `sscanf` to the expected number of fields before using the filled variables, exactly as you would check the return code of any system call (see [the chapter on system calls](/?c=langages-de-programmation&s=c&p=appels-systeme-et-descripteurs)).

## `fscanf`: reading a file according to a format

`fscanf` does the same job as `sscanf`, but reads characters from an open **file**. Its first argument is a `FILE *`, obtained with `fopen` (see [reading files](/?c=langages&s=c&p=lecture-de-fichiers)). Take this `stock.txt` file, whose third line is faulty.

```text
apple 3
pear 12
kiwi many
fig 5
```

The program reads a name then a quantity, as long as **both** conversions succeed.

```c
#include <stdio.h>                        // fopen, fscanf, printf, fclose

int main(void)
{
    FILE *f = fopen("stock.txt", "r");    // "r": open for reading
    char name[16];                        // 15 characters at most, and the '\0'
    int quantity;
    int count;                            // number of successful conversions

    if (!f)                               // cannot open
        return 1;
    while ((count = fscanf(f, "%15s %d", name, &quantity)) == 2)
        printf("%s : %d\n", name, quantity);
    printf("stop: count=%d name=%s quantity=%d\n", count, name, quantity);
    count = fscanf(f, "%15s", name);      // the refused word is still to be read
    printf("rest: %d %s\n", count, name);
    fclose(f);                            // closes the file
    return 0;
}
```

The output shows what happens at the stop.

```text
apple : 3
pear : 12
stop: count=1 name=kiwi quantity=12
rest: 1 many
```

On the faulty line, `name` is filled but `quantity` **is not touched**: it keeps the pear's `12`. The word `many`, not converted, stays in the file for the next read.

| Value returned | Meaning |
|---|---|
| `2` (here) | Both conversions succeeded |
| `1` | Only the first one succeeded |
| `0` | None: the text does not match the format |
| `EOF` (negative constant) | End of file (or read error) before any conversion |

`%s` and `%d` skip spaces **and newlines**: `fscanf` does not see lines. For a file organized by lines, reading a line with `fgets` then analyzing it with `sscanf` isolates errors.

## `%s` Without a Limit: A Buffer Overflow Risk

Unlike `%d`/`%f`, which always write a fixed size, `%s` copies a string of **variable length** into the provided buffer, without ever checking its size:

```c
char nom[16];
// if entree_utilisateur is longer than 15 characters: buffer overflow
sscanf(entree_utilisateur, "%s", nom);
```

> **Pitfall:** the same class of vulnerability already encountered with `printf`'s format strings (see the chapter on [variadic functions](/?c=langages-de-programmation&s=c&p=fonctions-variadiques)): unchecked input that exceeds the buffer size writes outside the memory allocated for it.
>
> **Best practice:** always bound `%s` with an explicit maximum width, `%15s` for a 16-byte buffer (15 characters plus the final `\0`), never a bare `%s` on input whose size isn't guaranteed.

## Reimplementing `sscanf`: A Classic Exercise

Writing your own simplified version of `sscanf` (often named `ft_sscanf` in exercises that require it) is a common exercise for understanding this mechanism from the inside: the function itself must be [variadic](/?c=langages-de-programmation&s=c&p=fonctions-variadiques) (it receives a variable number of output pointers, guided like `printf` by the `%` in the format string), and must walk through the source string and the format string simultaneously, character by character, advancing in one of them only when a format specifier matches.

## Pitfalls

| Pitfall | Consequence | What to do |
|---|---|---|
| Using a variable without checking that it was filled | Uninitialized or stale value | Test the return value |
| `%s` without a width on unchecked input | Buffer overflow | Write `%15s` for 16 bytes |
| Looping while `fscanf` differs from `EOF` | Unconverted text remains to be read: endless loop with `%d` | Loop while the expected count is reached |
| Believing that `fscanf` respects lines | An incomplete line takes words from the next one | `fgets` then `sscanf` |

## Best practices

| Practice | Why |
|---|---|
| Compare the return value with the number of expected fields | The only proof that the variables are filled |
| Bound every `%s` with a maximum width | The buffer does not overflow |

## Key Takeaways

| Topic | To know |
|---|---|
| Principle | Extract typed values according to a format, the opposite of `printf` |
| `sscanf(source, format, ...)` | Reads from a string |
| `fscanf(f, format, ...)` | Reads from an open file |
| Return value | Number of fields actually read, not a simple success or failure; `EOF` at end of input |
| Bounded string | An explicit width, `%15s` |
