---
order: 9
---

# Memory Management

Unlike languages such as [PHP](/?c=langages-de-programmation&s=php&p=php) or [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript), which automatically manage memory using a garbage collector, C places the full responsibility for allocating and freeing the memory required by the program on the developer. This is what enables high performance and fine-grained control over resources, at the cost of requiring constant vigilance.

## Stack and Heap

A C program has two main memory areas for its data:

| | Stack | Heap |
|---|---|---|
| Management | Automatic (local variables) | Manual (`malloc` / `free`) |
| Lifespan | The duration of the current block/function | Until an explicit `free()` |
| Size | Limited, set at program startup | Limited by available RAM/swap |
| Speed | Very fast (simply moving a pointer) | Slower (searching for a free location) |

```c
void exemple(void)
{
    int x = 5;            // sur la stack, libéré automatiquement à la fin de la fonction
    int *p = malloc(sizeof(int)); // sur le heap, reste alloué jusqu'à free(p)
    *p = 5;
    free(p);
}
```

## The regions of a process

A [process](/?c=langages&s=c&p=processus) is a running program. Its memory is not limited to the stack and the heap: it is split into **regions**, each with **permissions** (what the processor agrees to do there: read, write, execute the bytes as instructions).

| Region | What is stored there | Lifetime | Permissions |
|---|---|---|---|
| Code (`.text`) | The compiled instructions of the functions | The whole program | Read, execute |
| Read-only (`.rodata`) | Text literals (`"lion"`), `const` globals | The whole program | Read |
| `data` | Globals and `static` variables with a non-zero initial value | The whole program | Read, write |
| `bss` | Globals and `static` variables with no value, or equal to 0: set to zero at launch | The whole program | Read, write |
| Heap | The blocks from `malloc` | From `malloc` to `free` | Read, write |
| Stack | Local variables and parameters | Until the end of the block or function | Read, write |

A **global** variable is declared outside any function. A [`static`](/?c=langages&s=c&p=headers#static-on-a-local-variable-static-storage-duration) local keeps its value from one call to the next. The following program puts one item in each region.

```c
#include <stdio.h>                         // for printf
#include <stdlib.h>                        // for malloc and free

int counter = 5;                           // global with a value: data
int total;                                 // global with no value: bss
const int maximum = 7;                     // constant global: read-only

int main(void)                             // the instructions of main: code
{
    static int calls;                      // static with no value: bss
    static int start = 9;                  // static with a value: data
    int local = 3;                         // stack
    const char *text = "lion";             // the pointer: stack; "lion": read-only
    char copy[] = "lion";                  // stack: the 5 bytes are copied there
    int *block = malloc(sizeof *block);    // the pointer: stack; the int it targets: heap

    if (!block)                            // malloc failed
        return 1;
    *block = counter + total + maximum + calls + start + local;
    printf("%s %s %d\n", text, copy, *block);  // lion lion 24
    free(block);                           // end of life of the heap block
    return 0;                              // success
}
```

What the compiled file already contains, and what is only built at run time, is detailed in [when a value exists](/?c=langages&s=c&p=api-abi-et-lecture-d-un-binaire#when-a-value-exists).

### Modifying a text literal crashes

`char copy[] = "lion"` creates an array of your own, on the stack. `char *s = "lion"` copies nothing: `s` points to the text stored in the read-only region.

```c
#include <stdio.h>                         // for printf and fflush

int main(void)
{
    char *literal = "lion";                // address of the read-only text
    char copy[] = "lion";                  // modifiable copy on the stack

    copy[0] = 'z';                         // allowed
    printf("%s\n", copy);                  // zion
    fflush(stdout);                        // display right away, before the crash
    literal[0] = 'z';                      // forbidden write: the program is stopped
    printf("%s\n", literal);               // never reached
    return 0;                              // never reached
}
```

`gcc -Wall -Wextra` says nothing, and execution stops with a `Segmentation fault` error (memory access denied). Declaring `const char *literal` turns this crash into a compile error.

## Variable-Length Arrays (VLA)

A VLA (Variable-Length Array, [C99](https://en.wikipedia.org/wiki/C99)) is an array declared like an ordinary local variable (`int tab[n];`), but whose size `n` is an expression only known at runtime, not a compile-time constant. Unlike `malloc()` (see below), it stays on the stack: no `free()` needed, its memory is released automatically at the end of the block that contains it.

```c
void example(int n)
{
    int tab[n]; // size decided at call time, not at compilation

    for (int i = 0; i < n; i++)
        tab[i] = i;
} // tab disappears here, like any local variable -- no free() needed
```

### Pitfall 1: parameter order

When a VLA is a function parameter, its size (`n`) must be declared **before** it in the parameter list:

```c
void build(int n, int tab[n]); // correct: n already exists when tab is declared
void build(int tab[n], int n); // compile error: n is unknown at this point
```

The compiler reads parameters left to right: by the time it needs to compute `tab`'s size, `n` must already have been seen.

### Pitfall 2: `T (*)[n]` is not `T **`

A two-dimensional VLA passed as a parameter, like `uint16_t mask[n][n]`, does **not** convert to a plain pointer to a pointer (`uint16_t **`). It converts to a pointer to an array of `n` elements: `uint16_t (*)[n]`.

| | `T (*)[n]` (VLA parameter) | `T **` (array of pointers) |
|---|---|---|
| Memory | One contiguous block of `n * n` elements | `n` separate blocks, each allocated independently |
| Declaration | `void f(int n, T tab[n][n])` | `void f(T **tab)` |
| Access `tab[i][j]` | Offset computed within the single block | Dereference `tab[i]`, then access within its own block |

Mixing up the two types gives an explicit compile error (`conflicting types`, or `makes pointer from integer without a cast`): the compiler refuses to pass a `T **` where a `T (*)[n]` is expected, and vice versa.

### Other limitations to know

| Limitation | Detail |
|---|---|
| No failure check | Unlike `malloc()` (see below), an oversized VLA doesn't return `NULL`: it causes a stack overflow, undefined behavior, without warning |
| Fixed size after declaration | Unlike `realloc()` (see below), a VLA can't be resized once declared |
| Availability | Made optional by [C11](https://en.wikipedia.org/wiki/C11_(C_standard_revision)): a strictly conforming compiler may refuse to support them (check the `__STDC_NO_VLA__` macro) |

See also [Pointers](/?c=langages-de-programmation&s=c&p=pointeurs); understanding that chapter is a prerequisite for this one.

## Allocating Memory Dynamically

`malloc()` allocates a block of raw memory on the heap, the size of which is expressed in bytes:

```c
int *tab = malloc(5 * sizeof(int)); // réserve la place pour 5 entiers

if (tab == NULL) {
    // malloc a échoué (mémoire insuffisante) -> tab vaut NULL, à toujours vérifier
    return;
}

for (int i = 0; i < 5; i++) {
    tab[i] = i * 10;
}
```

> **Note:** `malloc()` **does not** **reset** the allocated memory; it may contain any residual values ("garbage"). `calloc(number, taille)` does the same thing as `malloc(number * taille)`, but also sets all bytes to zero.

```c
int *tab = calloc(5, sizeof(int)); // 5 entiers, tous initialisés à 0
```

## Resizing a block: `realloc()`

```c
int *tab = malloc(3 * sizeof(int));
// ... on a besoin de plus de place ...
int *nouveauTab = realloc(tab, 6 * sizeof(int));

if (nouveauTab == NULL) {
    // realloc a échoué : l'ancien bloc "tab" est toujours valide, ne pas le perdre
    free(tab);
    return;
}
tab = nouveauTab; // le bloc a pu être déplacé ailleurs en mémoire
```

`realloc()` preserves the existing content (truncated if the new size is smaller), but may move the block in memory if necessary: that's why we never reassign `tab` directly before verifying that `realloc()` did not return `NULL`.

## Reading an Unknown Amount of Data: the Doubling Buffer

A **buffer** is a memory area that receives data while it is being processed. To read a file whose size is unknown, the buffer has to grow as the reading goes on. Two strategies compete, and the time gap is huge (see the chapter on [complexity and Big-O notation](/?c=fondamentaux&s=algorithmes&p=complexite-et-notation-big-o) for the `O(n)`, `O(n²)` notation used below):

| | Grow on every line read | Double when the buffer is full |
|---|---|---|
| Principle | `realloc()` of one more line on every turn | `realloc()` of **twice** the capacity, only when the capacity is reached |
| Total bytes copied (n = file size) | 1 + 2 + 3 + … + n, about n²/2: **quadratic**, `O(n²)` | 1 + 2 + 4 + … + n, less than 2n: **linear**, `O(n)` |
| Measured on a 2.8 MB file | 51 s | 0.06 s |

Doubling is said to be **amortized O(n)**: a single growth is expensive, but it is rare, and its cost spread over all the bytes read stays constant per byte.

```c
#include <stdint.h>                          // SIZE_MAX: the largest value of a size_t
#include <stdio.h>
#include <stdlib.h>

// Reads the whole stream f; returns a '\0'-terminated text (to release with free), NULL on failure
char *read_all(FILE *f)
{
    size_t capacity = 4096;                  // bytes reserved
    size_t size = 0;                         // bytes already read
    char *buffer = malloc(capacity);
    if (!buffer)
        return NULL;
    for (;;) {
        if (size + 1 == capacity) {          // full (1 byte kept for the '\0'): double
            if (capacity > SIZE_MAX / 2) {   // capacity * 2 would overflow a size_t
                free(buffer);
                return NULL;
            }
            char *bigger = realloc(buffer, capacity * 2);
            if (!bigger) {                   // failure: the old block is still to be freed
                free(buffer);
                return NULL;
            }
            buffer = bigger;
            capacity *= 2;
        }
        // fread reads up to N bytes from the stream and returns how many it really read
        size_t got = fread(buffer + size, 1, capacity - size - 1, f);
        if (got == 0)
            break;                           // end of file or read error
        size += got;
    }
    if (ferror(f)) {                         // ferror: true if the read failed
        free(buffer);
        return NULL;
    }
    buffer[size] = '\0';
    return buffer;
}
```

To read line by line rather than by blocks, see [file reading](/?c=langages-de-programmation&s=c&p=lecture-de-fichiers).

### Three performance and memory-reading pitfalls

| Pitfall | Why | Fix |
|---|---|---|
| `realloc()` does not zero the new area | The added bytes hold leftovers from the previous use of that memory, not zeros (like `malloc()`) | `memset(bigger + old_size, 0, added)` right after a successful `realloc()`, or never read those bytes before writing them |
| `strlen()` in a loop condition | `strlen()` counts the characters by walking the text up to the `'\0'`: called on every turn, it makes n turns of n comparisons, a hidden `O(n²)` | Compute the length **once** before the loop |
| Copying "at most n characters" by walking the whole text | A `strndup` that starts with `strlen(s)` reads 2 MB to copy only 10; repeated on every line, it becomes quadratic again | `strnlen(s, n)` (POSIX, the standard of Unix-like systems) stops after `n` bytes |

```c
// Pitfall: strlen() rereads the whole text on every turn
for (size_t i = 0; i < strlen(s); i++)
    process(s[i]);

// Correct: length computed only once
size_t length = strlen(s);
for (size_t i = 0; i < length; i++)
    process(s[i]);

// Copy of at most n characters, without reading the rest of the text
char *dup_bounded(const char *s, size_t n)
{
    size_t len = strnlen(s, n);              // stops after n bytes, even without a '\0'
    char *copy = malloc(len + 1);
    if (!copy)
        return NULL;
    memcpy(copy, s, len);
    copy[len] = '\0';
    return copy;
}
```

> **Measure rather than guess:** to know whether code is quadratic, double the input size. If the time is multiplied by 2, it is linear; if it is multiplied by 4, it is quadratic. Take this measurement on the normally compiled version with the compiler's optimizations (the `-O2` option), never on an executable instrumented by a memory-error detection tool, which changes the timings.

## Free Up Memory: `free()`

Each successful `malloc()` / `calloc()` / `realloc()` must correspond to exactly one `free()`, when the block is no longer needed:

```c
int *p = malloc(sizeof(int));
*p = 42;
free(p);
// p contient toujours l'ancienne adresse ("dangling pointer") : il ne faut plus l'utiliser
p = NULL; // bonne pratique : empêche une utilisation accidentelle après libération
```

## A String Array: Terminate It Before Filling It

A string array (`char **`) is an array of pointers, each pointing to a string allocated with `malloc`. By convention, it ends with a `NULL` pointer, like the `argv` array of [`main`](/?c=langages&s=c&p=argc-et-argv): a function `free_array` frees it by walking the cells **up to the first `NULL`**. The example below splits a text into words (like the `split` function of a classic exercise):

```c
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

void	set_fail_at(long k);

/* Frees a NULL-terminated array of strings: each string, then the array. */
static void	free_array(char **tab)
{
	if (!tab)
		return ;
	for (size_t i = 0; tab[i]; i++)
		free(tab[i]);
	free(tab);
}

/* Number of words (runs of characters other than a space) in s. */
static size_t	count_words(const char *s)
{
	size_t	n = 0;

	while (*s)
	{
		while (*s == ' ')
			s++;
		if (*s)
			n++;
		while (*s && *s != ' ')
			s++;
	}
	return (n);
}

/* Copies the next word of *s into a new block and advances *s past it. */
static char	*copy_word(const char **s)
{
	size_t	len;
	char	*word;

	while (**s == ' ')
		(*s)++;
	len = strcspn(*s, " ");
	word = malloc(len + 1);
	if (!word)
		return (NULL);
	memcpy(word, *s, len);
	word[len] = '\0';
	*s += len;
	return (word);
}

char	**split_words(const char *s)
{
	size_t	n = count_words(s);
#ifdef FIXED
	char	**tab = calloc(n + 1, sizeof *tab);     /* every cell set to NULL */
#else
	char	**tab = malloc((n + 1) * sizeof *tab);  /* uninitialized cells */
#endif

	if (!tab)
		return (NULL);
	for (size_t i = 0; i < n; i++)
	{
		char	*word = copy_word(&s);

		if (!word)
		{
			free_array(tab);                        /* walks up to the first NULL */
			return (NULL);
		}
		tab[i] = word;                              /* cell i is only written here */
	}
#ifndef FIXED
	tab[n] = NULL;                                  /* terminator set only at the end */
#endif
	return (tab);
}

int	main(void)
{
	char	**tab;
	long	k;

	setvbuf(stdout, NULL, _IONBF, 0);
	for (k = 1; k <= 10; k++)
	{
		set_fail_at(k);
		tab = split_words("one two three");
		if (tab)
			break ;
		printf("k=%ld: failure handled\n", k);
	}
	set_fail_at(-1);
	printf("k=%ld: %s %s %s\n", k, tab[0], tab[1], tab[2]);
	free_array(tab);
	return (0);
}
```

The defect is in `split_words`. `malloc` zeroes nothing: the array's cells contain whatever the memory held before. When the copy of a word fails, cell `tab[i]` has not been written yet (`tab[i] = word` comes after the test), and `free_array`, which stops at the first `NULL`, **reads this uninitialized cell**: unless it happens to be `NULL`, `free` receives a random address.

To run this failure path, we make the k-th allocation fail with `--wrap` (see [Sanitizers and Allocation Tests](/?c=qualite-performance-et-outils&s=qualite-et-architecture-du-code&p=sanitizers-et-tests-d-allocation#injecting-allocation-failures)). Here `calloc` is also redirected, because the fix uses it:

```c
#include <stdlib.h>

void	*__real_malloc(size_t size);
void	*__real_calloc(size_t n, size_t size);

static long	g_calls;                            /* calls to malloc/calloc since the start */
static long	g_fail_at = -1;                     /* call to make fail (-1: none) */

void	set_fail_at(long k)
{
	g_calls = 0;
	g_fail_at = k;
}

void	*__wrap_malloc(size_t size)
{
	if (++g_calls == g_fail_at)
		return (NULL);
	return (__real_malloc(size));
}

void	*__wrap_calloc(size_t n, size_t size)
{
	if (++g_calls == g_fail_at)
		return (NULL);
	return (__real_calloc(n, size));
}
```

```bash
W="-Wl,--wrap=malloc -Wl,--wrap=calloc"   # variable: the two redirection options
# faulty version, with and without ASan
gcc -g -fsanitize=address $W split.c wrap.c -o split_asan
gcc -g $W split.c wrap.c -o split_plain
# fixed version
gcc -g -fsanitize=address $W -DFIXED split.c wrap.c -o fixed_asan
valgrind -q ./split_plain
```

Measured (`gcc` 12.4):

| Run | Faulty version | Fixed version (`-DFIXED`) |
|---|---|---|
| No tool | **no symptom**: `k=1` to `k=4: failure handled`, then `k=5: one two three`, code 0 | identical |
| ASan | `k=1: failure handled`, then `ERROR: AddressSanitizer: SEGV on unknown address`: `free_array` (line 13) called by `split_words` (line 69) reads a high address | `k=1` to `k=4: failure handled`, `k=5: one two three`, code 0 |
| valgrind | `Conditional jump or move depends on uninitialised value(s)` in `free_array` (line 12) | no report |

Without a tool, the faulty version looks correct: the heap is fresh, therefore zero here, and the uninitialized read happens to land on `NULL`. On a heap where memory has already been used, the cell holds an old address. ASan fills fresh memory with a non-zero pattern, which turns luck into a reproducible crash.

Two fixes, neither related to the amount of memory:

| Fix | Principle | Measured |
|---|---|---|
| `calloc((n + 1), sizeof *tab)` instead of `malloc` | Every cell is `NULL` at the start: `free_array` stops at the first unfilled cell | Code 0 under ASan, no report under valgrind |
| Write the cell before testing it: `tab[i] = copy_word(&s); if (!tab[i]) ...` | The failing cell is `NULL` (the result of `malloc`), the ones before are valid strings | Same harness: no report under ASan, valgrind and without a tool |

The general principle: **at every moment, every cell the cleanup may read must be either a valid string or `NULL`**. Another way to get there is to use no sentinel and pass the cleanup the number of cells already filled (`free_n(tab, i)`), at the cost of one more parameter.

> **Pitfall:** setting the terminator `tab[n] = NULL` only **after** the filling loop: it protects the walk of a complete array, not that of an interrupted one.
>
> **Pitfall:** forgetting the `+ 1` for the final `NULL` cell (`malloc(n * sizeof *tab)`): the terminator is written one cell past the end of the block, a [buffer overflow](/?c=langages&s=c&p=memoire#the-four-classic-memory-bugs).
>
> **Best practice:** allocate an array of pointers with `calloc`, so that an interrupted array can be freed without a special case.

## Many Small Objects: Arena Allocation

Calling `malloc()` for each of millions of small objects is costly: each call takes time, and the objects end up scattered in memory. An **arena** stores all these objects **one after another in a single large array**, grown by doubling with `realloc()`, and each object is designated by its **position** in that array.

```c
#include <stdlib.h>
#include <string.h>

typedef struct {
    int    *data;                            // a single large array for everything
    size_t  size;                            // cells used
    size_t  capacity;                        // cells reserved
} t_arena;

// Stores n integers one after another in the arena; returns their position, or (size_t)-1
size_t arena_add(t_arena *a, const int *values, size_t n)
{
    size_t capacity = a->capacity ? a->capacity : 1024;
    while (a->size + n > capacity)
        capacity *= 2;                       // doubling: few reallocs overall
    if (capacity != a->capacity) {
        int *grown = realloc(a->data, capacity * sizeof(int));
        if (!grown)
            return (size_t)-1;               // failure: the arena stays intact
        a->data = grown;
        a->capacity = capacity;
    }
    memcpy(a->data + a->size, values, n * sizeof(int));
    a->size += n;
    return a->size - n;                      // a position, not a pointer
}
```

The [`memcpy()`](#copying-and-filling-bytes-memcpy-and-memset) function copies the `n` integers into the arena in a single block.

| | One `malloc()` per object | Arena |
|---|---|---|
| Number of allocations | One per object | A handful (the array doubles in size) |
| Location in memory | Scattered | Contiguous: the processor reads neighboring objects in one go |
| Freeing | One `free()` per object | A single `free()` for everything |
| Removing an object | `free()` | Leaves a hole: you must **compact** yourself (shift everything) |

> **Pitfall:** keep a **position**, not a pointer, because `realloc()` can move the whole array elsewhere in memory: a pointer to the old location would become invalid (see [Resizing a block](#resizing-a-block-realloc)), whereas a position stays correct.

## The Four Classic Memory Bugs

| Bug | Cause | Consequence |
|---|---|---|
| **Memory leak** | A block of *memory* `malloc` is never `free()` | The amount of memory used by the program increases but never decreases |
| **Use-after-free** | The program dereferences a pointer after it has been "`free()`" | Undefined behavior: corrupted data, crash, or worse, it silently "works" |
| **Double free** | `free()` called twice on the same pointer | Memory manager corruption, often resulting in a delayed crash that is difficult to trace |
| **Buffer overflow** | Writing beyond the size actually allocated for a buffer | Corruption of adjacent memory, and an open door to arbitrary code execution (see below) |

```c
int *p = malloc(sizeof(int));
free(p);
free(p); // double free: undefined behavior
```

> **Note:** These bugs do not always cause an immediate, visible crash, which is what makes them difficult to detect. A tool like [**Valgrind**](https://valgrind.org) (`valgrind ./my_program`) runs the program and reports memory leaks and invalid accesses in detail, along with the line of code responsible. Compile-time sanitizers (`-fsanitize=address`) do the same: see [Sanitizers and Allocation Tests](/?c=qualite-performance-et-outils&s=qualite-et-architecture-du-code&p=sanitizers-et-tests-d-allocation).

## Buffer overflow: a bug with security consequences

Unlike the three previous bugs (which corrupt the program's own memory, with no outside intent), a buffer overflow is often **the result of input controlled by an attacker**: which historically makes it one of the most exploited security flaws in C/[C++](/?c=langages-de-programmation&s=cpp&p=cpp).

```c
char buffer[16];
strcpy(buffer, user_input); // NO check at all on the size of user_input
```

If `user_input` exceeds 16 bytes, `strcpy()` keeps writing past `buffer`'s bounds, into the memory that immediately follows on the stack, which may hold other local variables, or the current function's **return address** (the spot the program must resume at after the `return`). An attacker who precisely controls the written content can, in the worst case, overwrite this return address with one of their choosing, hijacking the program's execution flow toward code they control (*stack smashing*).

> **Note:** this is the same principle as an [SQL injection](/?c=langages-de-programmation&s=php&p=securite) or a [Bash command injection](/?c=shells&s=bash&p=variables): uncontrolled input that alters the **structure** of what will run, instead of staying passive data.

### Protecting against it

```c
strcpy(buffer, input);                       // dangerous: no limit at all
strncpy(buffer, input, sizeof(buffer) - 1);  // bounded to the buffer's actual size
// strncpy doesn't guarantee termination if the source is too long
buffer[sizeof(buffer) - 1] = '\0';

// bounded reading right from input, rather than fixing it up afterward
fgets(buffer, sizeof(buffer), stdin);
```

| Risky function | Bounded alternative |
|---|---|
| `strcpy()` | `strncpy()` (watch out for termination, see above) |
| `strcat()` | `strncat()` |
| `sprintf()` | `snprintf()` (truncates rather than overflowing) |
| `gets()` | `fgets()` (`gets()` was in fact removed from the C standard as of [C11](https://en.wikipedia.org/wiki/C11_(C_standard_revision)), precisely for this reason) |

> **Note:** bounding the size only solves half the problem: you also need to check that the truncated data stays coherent for the rest of the program (a filename cut halfway by `strncpy` remains a syntactically valid filename, just an incorrect one). The right reflex is to always know, at every write, the destination buffer's actual size; never assume an input will respect an expected size without checking it.

### The BSD `strlcpy`/`strlcat` Family

Originally from BSD (not standard C, but available on macOS/\*BSD, and easy to reimplement yourself, as the `libft` library does with `ft_strlcpy`/`ft_strlcat`), these functions fix `strncpy`/`strcat`'s weak spot: detecting truncation.

```c
// ALWAYS null-terminates, unlike strncpy
size_t needed = strlcpy(buffer, input, sizeof(buffer));

if (needed >= sizeof(buffer))
{
    // input was truncated: needed is the size the full copy would have taken
}
```

`strlcpy()`/`strlcat()` always return the size the source (or concatenated) string would need if the buffer had been big enough, never the number of bytes actually written: comparing this value to `sizeof(buffer)` detects a truncation, which `strncpy()`/`strcat()` don't let you do directly.

## `sizeof`

`sizeof` is not a function but an operator evaluated at compile time: it returns the size in bytes of a type or variable, which is essential for correctly calculating the amount of memory to allocate:

```c
sizeof(int);       // generally 4
sizeof(char);      // always 1, by definition of the C standard
sizeof(int) * 10;  // size needed for 10 integers -> pass this to malloc()
```

See also [Pointers](/?c=langages-de-programmation&s=c&p=pointeurs); understanding that chapter is a prerequisite for this one.

## Copying and Filling Bytes: `memcpy()` and `memset()`

These two functions from `<string.h>` work on **raw bytes**, without knowing the type of the data:

```c
#include <stdint.h>
#include <stdio.h>
#include <string.h>

int main(void)
{
    int arr[5];
    memset(arr, 0, sizeof arr);              // sets the 20 bytes to 0: 5 integers at 0
    int copy[5];
    memcpy(copy, arr, sizeof arr);           // copies the 20 bytes of arr into copy
    memset(arr, 1, sizeof arr);              // pitfall: each BYTE is 1
    printf("%d\n", arr[0]);                  // 16843009 (0x01010101), not 1

    float f = 1.0f;
    uint32_t bits;
    memcpy(&bits, &f, sizeof bits);          // reads the 4 bytes of the float as they are
    printf("%08X\n", bits);                  // 3F800000: how 1.0 is encoded in memory
    return 0;
}
```

| Function | Role | Pitfall |
|---|---|---|
| `memset(p, v, n)` | Sets each of the n bytes to the value `v` | `v` fills **bytes**, not integers: only 0 (and -1) give the same value in an `int` |
| `memcpy(dst, src, n)` | Copies n bytes from `src` to `dst` | Overlapping areas: undefined behavior, use `memmove()` |

The last use, reading the bits of a `float` as an integer (*type punning*), has a tempting but **forbidden** version: `*(uint32_t *)&f`. Accessing an object through a pointer of another type breaks C's **strict aliasing** rule (undefined behavior, which the optimizer can exploit). `memcpy()` is the safe way, and the compiler replaces it with a simple 4-byte move.

## Pitfalls

| Pitfall | Consequence | What to do |
|---|---|---|
| Memory leak (never calling `free`) | The memory used only keeps growing | One `free` per allocation |
| *Use-after-free*, double `free` | Undefined behavior | Set the pointer to `NULL` after `free` |
| Buffer overflow | Neighboring memory overwritten, security flaw | Bounded functions |
| VLA too large | Stack overflow, with no detectable failure (unlike `malloc`) | `malloc` for a large size |
| Confusing `T (*)[n]` (VLA as a parameter) and `T **` | Compile error | Keep the same type on both sides |
| Growing a buffer one element at a time | Quadratic time | Double the capacity |
| `strlen()` in a loop condition | Quadratic time | Compute it beforehand |
| Reading `realloc()` bytes never written | Leftover values | `memset` the new area |
| Cleaning up an interrupted array of strings with uninitialized slots | `free` of a random address | `calloc` |
| Writing into a text literal (`s[0] = 'x'`) | `Segmentation fault` | `const char *`, or an array |

## Best practices

| Practice | Why |
|---|---|
| Always check that `malloc`/`realloc` did not return `NULL` | They can fail |
| Set a pointer to `NULL` right after its `free()` | Prevents accidental reuse |
| Prefer `fgets`/`strncpy`/`snprintf` to `gets`/`strcpy`/`sprintf` | The former are bounded |
| Use `strlcpy`/`strlcat` | Their return value reveals a truncation |
| Allocate an array of pointers with `calloc` | If interrupted, it can still be freed |

## Key Takeaways

| Topic | What to know |
|---|---|
| Responsibility | The developer alone manages dynamic memory (heap) |
| Allocate and free | `malloc`/`calloc`/`realloc`, then `free`; `sizeof` for the size |
| Stack | Local variables, VLAs included: managed automatically |
| VLA (`int tab[n]`) | Size chosen at run time, without `free()` |
| Regions | Code, read-only, `data`, `bss`, heap, stack, each with its permissions |
| Copy and fill | `memcpy` and `memset`, on bytes |
| Many small objects | An arena |
| Detect errors | Valgrind, `-fsanitize=address` |
