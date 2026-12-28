---
order: 11
---

# The Compilation Process

Unlike [PHP](/?c=langages-de-programmation&s=php&p=php) or [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript), which are interpreted directly at runtime, a C program must be **compiled into machine code** before it can be run. This compilation process occurs in four distinct stages, which are generally hidden behind a single command ([`gcc`](https://gcc.gnu.org) `main.c -o program`), but it is helpful to understand them separately in order to troubleshoot certain errors.

## The Four Steps

```text
main.c --[1. preprocessor]--> main.i --[2. compilation]--> main.s --[3. assembly]--> main.o --[4. linking]--> program
```

### 1. The Preprocessor

Processes everything that begins with `#` **before** the compiler sees the code: replaces `#include` with the actual contents of the included file, replaces the macros `#define`, and resolves `#ifdef` / `#ifndef`. The result is a single, "flattened" source file with no `#` directives remaining.

```bash
gcc -E main.c -o main.i
```

### 2. The Compilation Itself

Translates the source code (C) into **assembly language**, a language that is still human-readable but very close to the processor's instructions.

```bash
gcc -S main.i -o main.s
```

### 3. Assembly

Translates the assembly language into **binary machine code**, which is compiled into an `.o`. This file already contains executable instructions, but is not yet a complete program: calls to external functions (such as `printf`) have not yet been resolved.

```bash
gcc -c main.s -o main.o
```

### 4. *Linking*

Compiles one or more `.o` files together and resolves references to functions defined elsewhere (in other `.o` files, or in [libraries](/?c=langages-de-programmation&s=c&p=bibliotheques)) to produce a complete final executable.

```bash
gcc main.o -o program
```

## Why Separate Compilation and Linking?

A project with multiple source files can compile each `.c` into `.o` independently, and then link only the files that have changed: faster than a full recompilation every time a change is made. This is exactly what a [**Makefile**](/?c=langages-de-programmation&s=c&p=makefiles) automates:

```bash
gcc -c fichier1.c -o fichier1.o
gcc -c fichier2.c -o fichier2.o
gcc fichier1.o fichier2.o -o program
```

### Several sources in one `-c` command

`gcc -c` accepts several `.c` files at once and writes one `.o` per source into the current folder. The `-o` option, which names a single output file, is then refused.

```bash
gcc -c file1.c file2.c                  # writes file1.o and file2.o
gcc -c file1.c file2.c -o x.o           # refused: one name for two object files
```

```text
gcc: fatal error: cannot specify '-o' with '-c', '-S' or '-E' with multiple files
```

To store the `.o` files in a folder, write one command per source with `-o`, or compile everything at once then move the `.o` files. In both cases the folder must exist beforehand: `gcc` does not create it.

```bash
mkdir -p obj                            # creates the folder (no error if it already exists)
gcc -c file1.c -o obj/file1.o           # one command per source
gcc -c file2.c -o obj/file2.o
```

## Choosing the compiler and the standard: `cc`, `CC`, `-std`

`gcc` and [Clang](https://clang.llvm.org) (command `clang`) are two different compilers: they share most of their options, but do not always judge code the same way. `cc` is not a third compiler: it is a generic name, a **link** (a shortcut to another file) that designates one of the two depending on the system.

```bash
# command -v cc: the path of cc; readlink -f: follows links to the real file
# $(...): replaces the parenthesis with the output of the command it contains
readlink -f "$(command -v cc)"
```

```text
/usr/bin/x86_64-linux-gnu-gcc-12
```

Here (an Ubuntu machine), `cc` is therefore `gcc`.

### The `CC` variable

By convention, build tools read the compiler name from the `CC` variable. [`make`](/?c=langages&s=c&p=makefiles) gives it the value `cc` by default. A [`configure`](/?c=langages&s=bash&p=commandes-de-base#understanding-a-configure-failure-config-log) script reads it too; without it, it tries a compiler of its choice, which may be missing on a machine where few tools are installed.

```bash
CC=gcc ./configure             # CC is gcc for this command only
CC='gcc -std=c99' ./configure  # the quotes keep the option with the name
make CC=clang                  # replaces the Makefile's CC, for this run
```

A compiler name absent from the machine gives a message naming it, such as `make: c99: No such file or directory`: you then choose an installed compiler with `CC`.

### The language standard: `-std`

The C language is defined by successive **standards** (C90, C99, C11, C17, C23): each one sets what a program is allowed to write. The `-std=` option chooses the one the compiler applies. Without it, it follows its default standard, which depends on its version: code accepted on one machine may be refused on another.

```c
/* loop.c: i is declared in the for, which C99 allows and C90 does not */
#include <stdio.h>

int main(void)
{
    for (int i = 0; i < 3; i++)        /* prints 0, 1 and 2 */
        printf("%d\n", i);
    return 0;
}
```

```bash
gcc -std=c99 -c loop.c        # accepted
gcc -std=c90 -c loop.c        # error: declaration forbidden before C99
clang -std=c90 -c loop.c      # simple warning: the object file is produced
```

| Writing | What is applied |
|---|---|
| `-std=c99` | The C99 standard |
| `-std=gnu99` | C99 plus the **GNU extensions** (additions specific to GCC, outside the standard) |
| No option | The compiler's default standard, with GNU extensions |

The default standard can be read in the `__STDC_VERSION__` macro, which the compiler defines itself.

```bash
# -dM -E: lists the defined macros; "-": reads standard input, empty here thanks to echo
echo | gcc -dM -E -x c - | grep STDC_VERSION
```

```text
#define __STDC_VERSION__ 201710L
```

`201710L` denotes C17 (`199901L` denotes C99). The chosen standard can also **refuse** code accepted without option, and conversely, because the list of reserved words (those that cannot be given as a name) changes with it.

| Line of code | Accepted by | Refused by |
|---|---|---|
| `int true = 1;` | `clang` without option | `clang -std=c2x` (C23, under the name it has in this version): `true` is reserved there |
| `int asm = 1;` | `gcc -std=c99` | `gcc` without option: `asm` is a reserved word of the GNU extensions |

> **Pitfall:** `-std=c99` also removes the functions that are not part of the C standard. `strdup` (copy of a text) is then no longer declared by `<string.h>`: `gcc` warns `implicit declaration of function 'strdup'`. `-std=gnu99` keeps it.

## At launch: the dynamic loader

A program linked to [dynamic libraries](/?c=langages&s=c&p=bibliotheques) needs, at each launch, the **dynamic loader** (`ld.so`), which places them in memory: see [the fifth step](/?c=langages&s=c&p=api-abi-et-lecture-d-un-binaire#the-fifth-step-loading). It is an ordinary program: the [kernel](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage) (the central program of the system) launches it according to the path written in the executable, and you can also call it by hand.

```bash
# -l: shows the executable's layout; grep keeps the loader line
readelf -l program | grep -i interpr
/lib64/ld-linux-x86-64.so.2 ./program     # runs program by calling the loader yourself
```

```text
      [Requesting program interpreter: /lib64/ld-linux-x86-64.so.2]
```

Three mechanisms with close names or roles are to be distinguished.

| Mechanism | When | What it finds or loads |
|---|---|---|
| Dynamic loader (`ld.so`) | At each program launch | The required libraries |
| [Boot loader](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage#from-the-button-to-the-kernel) (GRUB) | Once, when the machine is powered on, launched by the BIOS or UEFI | The kernel |
| [`PATH`](/?c=langages&s=bash&p=variables-denvironnement#path-how-the-shell-finds-a-command) variable | When you type a command | The program to run, **never** its libraries |

Adding the folder of a `.so` to `PATH` therefore changes nothing: for libraries, the variable is `LD_LIBRARY_PATH`.

## Optimization Levels (`-O0` to `-O3`, `-Os`)

Once the program compiles, `gcc`/[Clang](https://clang.llvm.org) can rewrite the machine code produced at step 2 to make it faster, without changing its observable behavior. This is controlled with the `-O` option:

| Level | Effect |
|---|---|
| `-O0` | No optimization (default behavior): fast compilation, machine code that follows the source step by step -- the easiest to follow in a debugger |
| `-O1` | Basic optimizations, modest gain, compilation still fast |
| `-O2` | Recommended level for production: inlining, dead code elimination, loop unrolling (see below), without blowing up binary size |
| `-O3` | Pushes `-O2` further (aggressive vectorization, wider inlining): gain sometimes marginal depending on the program, bigger binary, longer compilation |
| `-Os` | Optimizes for binary size rather than speed (useful in embedded environments, limited disk space) |

Three common techniques explain the gain:

- **Inlining**: a small function's body is copied directly at each call site, avoiding the cost of an actual function call (context save, jump, return).
- **Dead code elimination**: any computation whose result is never used is stripped from the final binary.
- **Loop unrolling**: a loop's body is duplicated several times to reduce the number of loop iterations (and thus condition checks), at the cost of a bigger binary.

```bash
gcc -O2 main.c -o programme
```

> **Pitfall:** inlining can surface a warning invisible at `-O0`. Example: a function that returns `-1` on error, whose result is later used to compute a size passed to `malloc()`. At `-O0`, the compiler sees two separate functions and can't connect the two values. Once inlined by `-O2`, it sees the whole computation at once and can detect that `malloc()` would receive a negative size (hence gigantic once converted to `size_t`) -- flagged by `-Walloc-size-larger-than=` (included in `-Wall -Wextra`, see [Makefiles](/?c=langages-de-programmation&s=c&p=makefiles)), which becomes a hard error if `-Werror` is active. Code with no warning at `-O0` can therefore fail to compile at `-O2`: always test compilation at the optimization level actually used in production, not just `-O0`.

## Targeting the Processor (`-march=native`) and Compiling with Threads (`-pthread`)

By default, the compiler produces a program that runs on **every** processor of the same family, including the oldest: it forbids itself recent instructions. `-march=native` allows it to use every instruction of the processor **of the machine that compiles**.

```bash
gcc -O2 -march=native -c count.c    # count.c: return __builtin_popcount(x);
```

| Compilation | Code produced for `__builtin_popcount(x)` (checked with `objdump -d`) |
|---|---|
| `gcc -O2` | A call to a helper function that counts the bits in several steps |
| `gcc -O2 -march=native` | A single processor instruction, `popcnt` |

> **Pitfall:** a program compiled with `-march=native` can stop with the error `Illegal instruction` on a machine with an older processor. Keep it for programs that run on the machine where they are compiled (computation, measurements), never for a distributed executable.

For a program that uses [threads](/?c=langages&s=c&p=threads), pass `-pthread` **at compilation and at linking**:

```bash
gcc -Wall -pthread -o program program.c
```

| Option | Effect |
|---|---|
| `-pthread` | Defines the settings threads need (the `_REENTRANT` macro) **and** adds the thread library at linking |
| `-lpthread` | Only adds the library, without the compilation settings |

Since version 2.34 of Linux's C library (glibc), the thread functions are part of the C library itself: a program often links even without any option. `-pthread` remains the portable way to compile, also valid on older systems.

## Multiple Files and Inlining: Translation Unit, `static inline`, `-flto`

A **translation unit** is a `.c` file as step 2 sees it: its own code, plus everything its `#include`s copied into it at step 1. The compiler handles **one unit at a time**: it never sees the contents of the project's other `.c` files.

Direct consequence for [inlining](#optimization-levels-o0-to-o3-os): the compiler can only copy a function's body if it sees it. A function defined in another `.c` remains a real call, even at `-O3`.

```c
/* square.h */
int square(int x);                    // declaration only: the body is elsewhere

/* square.c */
#include "square.h"
int square(int x) { return x * x; }   // the definition, in another unit

/* main.c */
#include <stdio.h>
#include "square.h"
int main(void) {
    long sum = 0;
    for (int i = 0; i < 1000; i++)
        sum += square(i);             // main.c only sees the declaration
    printf("%ld\n", sum);             // prints 332833500
    return 0;
}
```

Three ways to get inlining despite the split into files, checked with [`objdump -d`](https://sourceware.org/binutils/docs/binutils/objdump.html) on the final executable:

| How it is compiled | `call square` in `main`? | Principle |
|---|---|---|
| `square.c` and `main.c` compiled separately (`-O2`) | Yes | Each unit is optimized alone: the call remains |
| `static inline int square(int x) { return x * x; }` written in `square.h` | No | The body is copied into every unit that includes the [header](/?c=langages&s=c&p=headers) |
| `-flto` at compilation **and** at linking | No | *Link-Time Optimization*: the `.o` files keep an intermediate form of the code, and linking optimizes the whole program at once |
| `-flto` forgotten for `main.c` only | Yes | A unit compiled without `-flto` only contains machine code: nothing left to re-optimize |

```bash
gcc -O2 -flto -c main.c -o main.o       # -flto when compiling EACH file
gcc -O2 -flto -c square.c -o square.o
gcc -O2 -flto main.o square.o -o prog   # ... and when linking
```

| Method | Advantage | Drawback |
|---|---|---|
| Everything in a single `.c` | No option to remember | Long file, hard to read |
| `static inline` in a header | Works with any compilation | Only for small functions; one copy per unit that uses it |
| `-flto` | Inlining across all files, without changing the code | Slower linking; forgetting it on a single file goes unnoticed |

> **Pitfall:** an ordinary function (without `static`) defined in a header included by two `.c` files causes the `multiple definition of 'square'` error at linking: each unit contains a public copy. And `inline` alone, without `static`, follows subtle rules in C (you also need a non-`inline` definition in exactly one `.c`): `static inline` is the safe form.

**What it changes in practice.** The [SAT solver](/?c=fondamentaux&s=algorithmes&p=solveurs-sat-et-cdcl) of the project these measurements come from went from a single 1,424-line file to 7 `.c` files. The functions called at every computation step (hundreds of millions of times per grid) all stayed in the same unit, or became `static inline` in the headers. Result: no slowdown (even 2.7% faster), and `-flto` brought nothing more (+0.9% compared with the single file, and even 3.8% slower than the split alone). Splitting a program therefore costs nothing, provided what calls itself very often stays together: [measure](/?c=qualite-performance-et-outils&s=performance&p=mesurer-avant-d-optimiser) before and after the split.

## Profile-Guided Optimization (PGO)

At compile time, `gcc` does not know which branches of an `if` will be taken most often: it guesses. **Profile-Guided Optimization** (PGO) replaces that guess with real counts, measured on a trial run, to lay out the code better: the frequent paths in one piece, the rare paths set aside.

```text
branch.c --[gcc -fprofile-generate]--> branch (instrumented, counts its passes)
branch   --[training run]--> branch.gcda (the profile: the counts)
branch.c + branch.gcda --[gcc -fprofile-use]--> branch (optimized from the counts)
```

```c
#include <stdio.h>
#include <stdlib.h>
int main(int argc, char **argv) {
    int n = argc > 1 ? atoi(argv[1]) : 1000, small = 0, large = 0;
    for (int i = 0; i < n; i++) {
        if (i % 100 == 0) large++;    // rare branch: once in 100
        else small++;                 // frequent branch
    }
    printf("%d small, %d large\n", small, large);
    return 0;
}
```

```bash
gcc -O2 -fprofile-generate branch.c -o branch   # 1. instrumented version
./branch 1000000                                # 2. training: writes branch.gcda on exit
gcc -O2 -fprofile-use branch.c -o branch        # 3. recompilation from the profile
```

The options are described in the [GCC documentation](https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html). On the SAT solver mentioned above, PGO gained 3.4%, with exactly the same work done (same computation counters): a modest gain, but free once automated in a [Makefile](/?c=langages&s=c&p=makefiles).

| Pitfall | What happens | Remedy |
|---|---|---|
| Different output name between steps 1 and 3 (`-o branch_instr`, then `-o branch`) | The profile is named `branch_instr-branch.gcda`, step 3 looks for `branch.gcda`: a mere **warning** `profile count data file not found`, and the program is compiled **without** PGO | Same output name (or same `.o` files) at both steps, and check that this warning is absent |
| Sources modified after training | `coverage-mismatch` error: the profile no longer matches the code | Redo the three steps after every change |
| Program ended by `_exit()`, killed by a signal, or child process leaving through `_exit()` | No `.gcda` written: the profile is saved by the normal exit ([`exit()` or `return` in `main`](/?c=langages&s=c&p=exit-et-codes-de-retour)), which `_exit()` bypasses | Train on a run that ends normally (in the solver: as a single process, without the parallel mode's [child processes](/?c=langages&s=c&p=processus)) |
| Training on the same data as the speed measurement | The program is optimized for the test itself: overestimated gain | Train on inputs other than those used for measuring |

## The Stack Canary (`-fstack-protector`)

A [buffer overflow](/?c=securite&s=securite-offensive&p=corruption-memoire#the-buffer-overflow-writing-past-the-reserved-space) on the stack can overwrite the address the function must return to. The **canary** is a secret value that the compiler places between the local arrays and that address, then checks just before returning: if it changed, the program stops immediately (the name comes from the canaries miners carried to detect gas before it was too late).

```c
#include <stdio.h>
__attribute__((noinline)) static void copy(const char *text) {
    char buffer[8];                   // 8 bytes reserved on the stack
    for (int i = 0; text[i]; i++)     // copy without checking the length
        buffer[i] = text[i];
    printf("copied: %.8s\n", buffer);
}
int main(int argc, char **argv) {
    copy(argc > 1 ? argv[1] : "short");
    return 0;
}
```

With a 40-character argument (the buffer only holds 8):

| Compilation | Output | Exit code |
|---|---|---|
| `gcc -O2` (default of Ubuntu's GCC: `-fstack-protector-strong`) | `copied: AAAAAAAA` then `*** stack smashing detected ***: terminated` | 134: deliberate stop ([signal](/?c=langages&s=c&p=signaux-unix#common-signals) `SIGABRT`, 128 + 6) |
| `gcc -O2 -fno-stack-protector` | `copied: AAAAAAAA` then a crash | 139: segmentation fault (`SIGSEGV`, 128 + 11), later and less clearly |

The cost: a few instructions in every function that has a local array (`objdump -d` shows the read of the secret value, `mov %fs:0x28`, its comparison on return, and the call to `__stack_chk_fail`). On the SAT solver, `-fno-stack-protector` gained about 1%.

> **Pitfall:** with `strcpy()` instead of the loop, the message becomes `*** buffer overflow detected ***`, even with `-fno-stack-protector`. That is **another** Ubuntu protection, [`_FORTIFY_SOURCE`](https://man7.org/linux/man-pages/man7/feature_test_macros.7.html), which at `-O2` replaces the well-known copy functions with checked versions. Removing the canary therefore does not remove every protection, and a hand-written copy is covered by the canary alone.

| Situation | Canary |
|---|---|
| Program that reads outside data (received files, network, user input) | Keep it, always |
| Computation program whose inputs are already validated, where every percent counts | Removing it is acceptable, **after** measuring the gain |

## Checking at compile time: `_Static_assert`

An ordinary check (`if`, `assert`) runs **while the program runs**: an inconsistent value is discovered late, sometimes never. `_Static_assert(condition, "message");` (C11) checks a condition **during compilation**: if it is false, compilation stops with the message and no program is produced. It costs nothing at run time, since it generates no code.

| Tool | Checks | Condition about | If the condition is false |
|---|---|---|---|
| `if` + error message | at run time | any values | message, failure path planned by the program |
| `assert(c)` (`<assert.h>`) | at run time, removed by the `-DNDEBUG` option (explained below) | any values | abrupt program stop |
| `_Static_assert(c, "m")` | at compile time | **constants** only | compilation refused |

The condition must be an **integer constant expression**: computable by the compiler without running the program (written numbers, `sizeof`, `#define` constants).

**Typical case: constants overridable with `-D`.** The `gcc` option `-DNAME=value` defines a macro as if the file began with `#define NAME value`. A project uses it to tune limits without touching the code; an `#ifndef` ("if not defined") provides the default value. Nothing then guarantees that the supplied values stay consistent with each other:

```c
#ifndef ZOOM_MIN                  /* if the command line did not define it... */
# define ZOOM_MIN 1               /* ...default value */
#endif
#ifndef ZOOM_MAX
# define ZOOM_MAX 10
#endif

_Static_assert(ZOOM_MIN < ZOOM_MAX, "ZOOM_MIN must be lower than ZOOM_MAX");
```

```text
$ gcc -std=c11 -DZOOM_MIN=20 main.c
main.c:10:1: error: static assertion failed: "ZOOM_MIN must be lower than ZOOM_MAX"
```

Without this check, nothing signals the mistake: a `clamp` (bounding a value between a minimum and a maximum) written `fminf(fmaxf(x, ZOOM_MIN), ZOOM_MAX)` with a minimum of 20 and a maximum of 10 **always returns 10**, whatever `x` is (measured with `x = 5`). The message names the faulty constant and the expected relation.

`_Static_assert` is also used to check an assumption about the machine, for example `_Static_assert(sizeof(int) >= 4, "int too small");`, so that a program compiled on an unexpected platform fails at compile time rather than at run time. In C11, `static_assert` (without the leading underscore) also exists, through `#include <assert.h>`; since C23 (`-std=c2x` on `gcc` 13), it is a keyword and the message is optional.

**Floating-point constants: a warning to silence in that spot only.** A `float` comparison (`NEAR_PLANE < FAR_PLANE`) is not an *integer* constant expression: `gcc` accepts it, but the `-Wpedantic` option ("pedantic": warn about anything the C standard does not strictly allow) reports it:

```text
warning: expression in static assertion is not an integer constant expression [-Wpedantic]
```

A `#pragma` directive is an instruction given to the compiler (like `#pragma once`, see [Header files](/?c=langages-de-programmation&s=c&p=headers)). Three `#pragma GCC diagnostic` lines limit the silence to the assertion:

```c
#pragma GCC diagnostic push                       /* saves the warnings state */
#pragma GCC diagnostic ignored "-Wpedantic"       /* turns this one off from here */
_Static_assert(NEAR_PLANE > 0.0f && NEAR_PLANE < FAR_PLANE, "inconsistent near/far planes");
#pragma GCC diagnostic pop                        /* restores: the rest of the file stays checked */
```

`push` and `pop` frame the silence: turning off `-Wpedantic` for the whole file would hide real problems elsewhere. These directives are recognized by `gcc` and `clang` (not by Microsoft's compiler, which has its own syntax).

> **Pitfall:** `_Static_assert` cannot test a value read at run time (function argument, variable, user input): for those, an `if` with an error message is still needed.

## When an `snprintf` can truncate: `-Wformat-truncation`

`snprintf(buffer, size, format, ...)` never writes more than `size` bytes: it does not overflow, but it **truncates silently** if the result is longer. The compiler can often predict it: the `-Wformat-truncation` warning (level 1, included in `-Wall`) fires when it proves that the result **can** exceed the buffer. It knows the maximum length of a `%s` when a **precision** bounds it: `%.200s` writes at most 200 characters.

```c
#include <stdio.h>

int main(int argc, char **argv)
{
	char path[64];                                  /* 64 bytes, '\0' included */

	if (argc < 3)
		return 1;
	snprintf(path, sizeof path, "%.200s/shaders/%.200s", argv[1], argv[2]);
	puts(path);
	return 0;
}
```

```text
$ gcc -Wall -c main.c
main.c:9:38: warning: '%.200s' directive output may be truncated writing up to 200 bytes into a region of size 64 [-Wformat-truncation=]
note: '__builtin___snprintf_chk' output between 10 and 410 bytes into a destination of size 64
```

With two arguments of 100 characters, the program keeps only 63 characters of the path (the 64th byte is the final `\0`): without the warning nothing signals it, and the program then opens a file that is not the one requested. The warning quantifies the worst case: `200 + 9 + 200` characters plus the `\0`, that is 410 bytes for a 64-byte buffer.

**Size the buffer for the worst case, not for the usual case.** The size is computed by adding the maximum of each field (each bounded by its precision), the fixed text, and 1 for the `\0`:

| Piece of the format | Bytes at most |
|---|---|
| `%.200s` (directory) | 200 |
| `/shaders/` (fixed text) | 9 |
| `%.200s` (name) | 200 |
| final `\0` | 1 |
| **Total** | **410** |

```c
#define DIR_MAX 200
#define NAME_MAX_LEN 200

/* worst-case size: 200 + 9 + 200 + '\0' */
char path[DIR_MAX + sizeof "/shaders/" + NAME_MAX_LEN];

snprintf(path, sizeof path, "%.*s/shaders/%.*s", DIR_MAX, argv[1], NAME_MAX_LEN, argv[2]);
```

`sizeof "/shaders/"` is 10: it already counts the `\0`. The named constants serve both the buffer and the precisions (`%.*s` takes the precision as an argument), so they can no longer drift apart. The same program then produces no warning at all.

| Not to do | Why |
|---|---|
| Add `-Wno-format-truncation` to silence the warning | The truncation remains: only the signal disappears |
| Enlarge the buffer "at random" (`char path[256]`) | Nothing proves that 256 is enough: redo the sum of the maxima |
| Ignore the value returned by `snprintf` | It gives the length that would have been written: `n >= sizeof path` means truncated |

When lengths are not bounded at compile time (a path read from outside), the warning cannot prove anything: test the return value (`n < 0 || (size_t)n >= sizeof path`) and refuse with a message that names the value that is too long. Level 2 (`-Wformat-truncation=2`, see the [GCC documentation](https://gcc.gnu.org/onlinedocs/gcc/Warning-Options.html)) extends the analysis to cases where the length is unknown; it is noisier. For `snprintf` itself, see [Memory management](/?c=langages-de-programmation&s=c&p=memoire).

## Compilation Errors vs. Linking Errors

Knowing at which stage an error occurs helps diagnose it:

| Typical message | Affected step | Common cause |
|---|---|---|
| `error: expected ';' before...` | Compilation | Syntax error in the source code |
| `fatal error: xxx.h: No such file or directory` | Preprocessor | [Header file](/?c=langages-de-programmation&s=c&p=headers) not found |
| `undefined reference to 'ma_fonction'` | Linking | Function declared but never defined/linked (`.o` file or missing library) |

## Pitfalls

| Pitfall | Consequence | What to do |
|---|---|---|
| Confusing a compilation error with a linking error (`undefined reference`) | You look for a syntax mistake while a function is never linked | Read the message: it indicates the step concerned |
| Testing only at `-O0` | A warning hidden by non-inlined functions appears at `-O2`, and blocks compilation with `-Werror` | Compile at the production optimization level |
| Forgetting `-flto` on a single file | The optimization disappears for it, without error | Pass `-flto` to each compilation and to linking |
| Changing the output name between the two PGO compilations | Program compiled without PGO, with a simple warning | Keep the same output name |
| Removing the canary from a program that reads outside data | An overflow is no longer stopped by this protection | Keep it |
| Leaving constants overridable with `-D` without checking their consistency | A `clamp` whose minimum exceeds its maximum always returns the maximum | `_Static_assert` |
| Turning off `-Wpedantic` for a whole file | Real problems are hidden | `push` and `pop` around the only lines concerned |
| Testing with `_Static_assert` a value known only at run time | The condition is not a constant | An `if` with an error message |
| Relying on the compiler's default standard | The same code passes here and fails elsewhere | Write `-std=` |
| Putting the folder of a `.so` in `PATH` | The library remains unfindable | `LD_LIBRARY_PATH`, `-rpath` or system installation |

## Best practices

| Practice | Why |
|---|---|
| Compile each `.c` into `.o` separately on a multi-file project | Only what changed is recompiled before relinking |
| Write `-std=` in the compilation commands | The applied standard no longer depends on the machine |
| Test at the optimization level actually used in production | Some warnings only appear at that level |
| Keep functions called very often in the same unit (or as `static inline`) | Inlining stays possible |
| Measure before and after any split or option change | Gain or loss cannot be guessed |
| Check constants and assumptions about the machine at compile time, with a message naming the faulty constant | The error appears before the first launch |
| Limit a `#pragma GCC diagnostic ignored` with `push` and `pop` | The rest of the file stays checked |

## Key Takeaways

| Notion | To know |
|---|---|
| Four steps | Preprocessor, compilation (assembly), assembly (machine code, `.o`), linking (executable); `gcc -E`, `-S` and `-c` show them one by one |
| Compiler and standard | `cc` designates `gcc` or `clang`; the `CC` variable chooses it; `-std=` sets the C standard |
| Loading | `ld.so`, launched with the program, loads the libraries; `PATH` does not concern it |
| Optimization | `-O0` to `-O3` and `-Os`, at the compilation step; `-march=native` targets the processor of the compiling machine |
| Threads | `-pthread`, at compilation and linking |
| Translation unit | One seen at a time: without `static inline` or `-flto`, a function from another `.c` is never inlined |
| PGO | `-fprofile-generate`, trial run, then `-fprofile-use` |
| Stack canary | Stops a program whose local buffer overflowed |
| `_Static_assert(condition, "message")` | Checks a constant condition at compile time (C11), at no run-time cost; `-DNAME=value` tunes the constant |
| Local warnings | `#pragma GCC diagnostic push`, `ignored`, `pop` |
| Checking the generated code | `objdump -d` |
