---
order: 13
---

# Libraries

A **library** groups already compiled functions that any program can reuse without recompiling their source code: this is how, for example, the C standard library works (`printf`, `malloc`...). There are two ways to link a library to a program: statically or dynamically.

The commands of this chapter are typed in a Linux [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal).

## A library of several source files

Our example library, `calc`, fits in two source files. A [header](/?c=langages&s=c&p=headers) announces its functions, and a `main.c` program uses them.

```c
/* calc.h: announces the library's functions */
int twice(int n);                   /* returns 2 times n */
int thrice(int n);                  /* returns 3 times n */
```

```c
/* twice.c: first file of the library */
#include "calc.h"                   /* takes up the announcements */

int twice(int n) { return 2 * n; }
```

```c
/* thrice.c: second file of the library */
#include "calc.h"                   /* takes up the announcements */

int thrice(int n) { return 3 * n; }
```

```c
/* main.c: the program that uses the library */
#include <stdio.h>                  /* for printf */
#include "calc.h"                   /* library announcements */

int main(void)
{
    printf("%d %d\n", twice(7), thrice(7));      /* prints: 14 21 */
    return 0;                                    /* success */
}
```

The rule is the same for both kinds of library: each `.c` is [compiled](/?c=langages&s=c&p=compilation) into an **object file** (`.o`, machine code not yet linked into a program), then **all** the `.o` files are given to the tool that builds the library.

```text
twice.c  ──> twice.o  ──┐
                        ├──> library (.a or .so) ───────┐
thrice.c ──> thrice.o ──┘                               ├──> program
main.c ─────────────────────────────────────────────────┘
```

## Static library (`.a`)

The library code is **copied directly** into the final **executable** (the program file you can run), at [linking time](/?c=langages&s=c&p=compilation).

```bash
mkdir -p obj lib                         # creates the folders for .o files and libraries

# 1. compile each source file into .o
gcc -c twice.c -o obj/twice.o            # -c: stops at the object file
gcc -c thrice.c -o obj/thrice.o

# 2. gather all the .o files into a static archive
ar rcs lib/libcalc.a obj/twice.o obj/thrice.o

# 3. link the program to this library
gcc main.c lib/libcalc.a -o static_program

./static_program                         # prints: 14 21
```

[`ar`](https://sourceware.org/binutils/docs/binutils/ar.html) (*archiver*) assembles one or more `.o` files into a single `.a` **archive** (a file that contains others). The letters `rcs` are its settings:

| Letter | Effect |
|---|---|
| `r` | Adds the `.o` files to the archive, or replaces those already having the same name |
| `c` | Creates the archive without printing the message `ar: creating ...` |
| `s` | Writes the **symbol index**: the list saying which `.o` contains which function (a **symbol** is the name of a function or global variable in a compiled file). The GNU version of `ar`, Linux's, writes it even without this letter |

A `.o` forgotten in the `ar` command is missing from the library: the program that calls its functions cannot be built. With only `twice.o` in the archive, `gcc` stops on ``undefined reference to `thrice'``.

| Advantage | Disadvantage |
|---|---|
| Standalone executable: the library does not need to be installed alongside | Larger executable size |
| No risk that a different version of the library breaks the program later | Updating the library requires recompiling the program |

## Dynamic library (`.so` on Linux, `.dll` on Windows)

The library code stays in a **separate** file, loaded into memory when the program starts (or even while it runs). Several programs can then share a single copy of the library in memory. It is also called a **shared library** (*shared object*, hence `.so`).

```bash
# 1. compile each source into relocatable code, under a different name
gcc -fPIC -c twice.c -o obj/twice.pic.o
gcc -fPIC -c thrice.c -o obj/thrice.pic.o

# 2. gather all the .o files into a shared library
gcc -shared obj/twice.pic.o obj/thrice.pic.o -o lib/libcalc.so

# 3. link the program: -L says where to search, -l says what to search
gcc main.c -Llib -lcalc -o dynamic_program

# 4. at launch, tell the system where to find libcalc.so
LD_LIBRARY_PATH=lib ./dynamic_program        # prints: 14 21
```

| Element | Role |
|---|---|
| `-fPIC` (*Position Independent Code*) | Generates code able to work whatever the memory address where it is loaded: necessary for a shared library, loaded at a different place depending on the program |
| `-shared` | Asks [`gcc`](https://gcc.gnu.org) for a shared library instead of a program |
| `-Llib` | Also searches for libraries in the `lib` folder (`-L.` designates the current folder) |
| `-lcalc` | Links the `calc` library: the `lib` prefix and the suffix (`.so` or `.a`) are implied |
| `LD_LIBRARY_PATH=lib` | [Environment variable](/?c=langages&s=bash&p=variables-denvironnement) that adds the `lib` folder to those searched at launch, here for this command only |

The `.o` files of the static version are compiled without `-fPIC`, those of the shared version with it: they have different names (`twice.o` and `twice.pic.o`). With the same name, one would overwrite the other. In a [makefile](/?c=langages&s=c&p=makefiles), two rules would then write the same file, and `make -j` (several commands in parallel) could run them at the same time.

Without `LD_LIBRARY_PATH` (or an installation in a standard system directory such as `/usr/lib`), the system does not know where to look for `libcalc.so` at launch, and the program refuses to start:

```text
./dynamic_program: error while loading shared libraries: libcalc.so:
cannot open shared object file: No such file or directory
```

| Advantage | Disadvantage |
|---|---|
| Smaller executable | External dependency: the library must be present on the machine running the program |
| A library shared by several programs saves memory | An incompatible library update can break a program without recompilation |

## `-l` when both the `.a` and the `.so` exist

`-lcalc` does not necessarily designate the `.a`. The linker goes through the `-L` folders in order, and stops at the first one containing the library: it takes `libcalc.so` there if it exists, otherwise `libcalc.a`.

| Command (both files are in `lib`) | Linked version |
|---|---|
| `gcc main.c -Llib -lcalc -o program` | The shared one (`.so`): the program depends on it at each launch |
| `gcc main.c lib/libcalc.a -o program` | The static one (`.a`): to get it, you give the **file path** instead of `-l` |

## Seeing the libraries of a program: `ldd`

At launch, a small system program, the **dynamic loader**, finds the shared libraries the executable needs and places them in memory. The [`ldd`](https://man7.org/linux/man-pages/man1/ldd.1.html) command prints this list and the file found for each.

```bash
ldd dynamic_program                        # without folder indication
LD_LIBRARY_PATH=lib ldd dynamic_program    # with the lib folder
ldd static_program                         # the version linked to the .a
```

```text
# 1st command: the library cannot be found
libcalc.so => not found
libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x...)

# 2nd command: it is found in lib
libcalc.so => lib/libcalc.so (0x...)
libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x...)

# 3rd command: libcalc does not appear, its code is in the program
libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x...)
```

These are excerpts: `ldd` adds two lines (`linux-vdso`, provided by the kernel, and `ld-linux`, the loader itself). `libc.so.6` is the C standard library, and `0x...` replaces a memory address that changes from one launch to another.

## Reading what a library provides: `nm`

[`nm`](https://sourceware.org/binutils/docs/binutils/nm.html) lists the symbols of a compiled file. It is a check independent of the program that uses the library.

```bash
nm lib/libcalc.a           # symbols of each .o of the archive
nm -D lib/libcalc.so       # -D: symbols the shared library makes available
```

```text
# nm lib/libcalc.a
twice.o:                   # one block per .o of the archive
0000000000000000 T twice

thrice.o:
0000000000000000 T thrice

# nm -D lib/libcalc.so (excerpt)
00000000000010f9 T twice
000000000000110b T thrice
```

| Element | Meaning |
|---|---|
| First column | Position of the function in the file (it varies with the machine) |
| `T` | Function **defined** here: its code is in the file |
| `U` (*undefined*) | Function used but defined elsewhere: `nm dynamic_program` shows `U twice`, `nm static_program` shows `T twice` |
| `w` | Lines added by `gcc` in the output of `nm -D`: ignore them here |

## Updating a library without recompiling the program

Test: a function `version()` returns 1. You build both libraries and both programs, then rebuild **only the libraries** with version 2. A **fingerprint** (a fixed-size summary computed from a file's content, see [hashing](/?c=securite&s=fondamentaux&p=mots-de-passe-et-hachage)) proves that the programs did not change.

```c
/* version.c: the library, version 1 */
int version(void) { return 1; }
```

```c
/* show.c: the program that queries the library */
#include <stdio.h>                              /* for printf */

int version(void);                              /* announces the function */

int main(void)
{
    printf("version %d\n", version());          /* prints the version seen */
    return 0;                                   /* success */
}
```

```bash
# builds both libraries in version 1
gcc -c version.c -o version.o
ar rcs libversion.a version.o
gcc -fPIC -c version.c -o version.pic.o
gcc -shared version.pic.o -o libversion.so

# builds both programs
gcc show.c libversion.a -o show_static
gcc show.c -L. -lversion -o show_dynamic

# records the fingerprint of both programs
sha256sum show_static show_dynamic > fingerprints.txt

# switches the source to version 2 (sed replaces text in the file)
sed -i 's/return 1/return 2/' version.c

# rebuilds only the libraries
gcc -c version.c -o version.o
ar rcs libversion.a version.o
gcc -fPIC -c version.c -o version.pic.o
gcc -shared version.pic.o -o libversion.so

sha256sum -c fingerprints.txt              # OK for both programs
./show_static                              # prints: version 1
LD_LIBRARY_PATH=. ./show_dynamic           # prints: version 2
```

[`sha256sum`](https://www.gnu.org/software/coreutils/manual/html_node/sha2-utilities.html) computes the fingerprint, and `-c` compares it again; [`sed`](/?c=langages&s=bash&p=traitement-de-texte) modifies the source. Both programs stayed identical, byte for byte. The static one carries its copy of the old function; the dynamic one reads the new one in the `.so`.

## API and ABI: what can break on update

| Acronym | What it designates | Examples |
|---|---|---|
| **API** (*Application Programming Interface*) | What the **source code** promises | Function names, parameter types, field names |
| **ABI** (*Application Binary Interface*) | What the **compiled binary** assumes | Position of each field of a [structure](/?c=langages&s=c&p=variables) (in bytes from its start), type sizes, **calling convention** (the rule saying where to put the arguments and result, notably in which processor [registers](/?c=securite&s=securite-offensive&p=bas-niveau-execution-dun-programme)) |

Example: a `rectangle` library returns the width of a rectangle.

```c
/* rectangle.h, version 1 */
struct Rectangle {
    int width;                                  /* at the start of the structure */
    int height;                                 /* right after */
};
int width_of(const struct Rectangle *r);        /* returns the width */
```

```c
/* rectangle.c: the library */
#include "rectangle.h"

int width_of(const struct Rectangle *r) { return r->width; }
```

```c
/* plan.c: the program */
#include <stdio.h>                              /* for printf */
#include "rectangle.h"

int main(void)
{
    /* each field is filled by its name: 7 as width, 3 as height */
    struct Rectangle r = { .width = 7, .height = 3 };

    printf("width: %d\n", width_of(&r));        /* asks the library */
    return 0;                                   /* success */
}
```

Version 2 adds a `margin` field before `width` in `rectangle.h`. Only the library is rebuilt:

```bash
gcc -shared -fPIC rectangle.c -o librectangle.so     # library, version 1
# -Wall -Wextra: enables warnings
gcc -Wall -Wextra plan.c -L. -lrectangle -o plan     # program
LD_LIBRARY_PATH=. ./plan                             # prints: width: 7

# adds "int margin;" on a line before "int width;" in the header
sed -i 's/^    int width;/    int margin;\n    int width;/' rectangle.h

gcc -Wall -Wextra -shared -fPIC rectangle.c -o librectangle.so   # version 2
LD_LIBRARY_PATH=. ./plan                             # prints: width: 3
```

The program stored the width at the start of the structure; the new library looks for it 4 bytes further (the size of `margin`), where it stored the height. The API did not break: a recompiled `plan.c` prints 7 again. The ABI broke: the program not recompiled gives a wrong result, **without any error** or warning.

## Pitfalls

| Pitfall | Consequence | What to do |
|---|---|---|
| Forgetting `LD_LIBRARY_PATH` (or a system install) | The program refuses to start, unable to find the dynamic library | Check with `ldd` |
| Believing `-lcalc` takes the `.a` | The program depends on the `.so` if it is in the same folder | Give the path of the `.a` |
| Forgetting a `.o` in `ar` or `gcc -shared` | A function is missing (`undefined reference`) | Give all the `.o` files, check with `nm` |
| Same `.o` name with and without `-fPIC` | One overwrites the other | `twice.o` and `twice.pic.o` |
| Adding a field to a public structure of a `.so` | Wrong results in non-recompiled programs, without message | Recompile the programs that use it |
| Running `ldd` on an executable of doubtful origin | According to the [`ldd` manual](https://man7.org/linux/man-pages/man1/ldd.1.html), code from that file may be executed | `objdump -p file \| grep NEEDED` ([`objdump`](https://sourceware.org/binutils/docs/binutils/objdump.html) prints the content of a binary, [`grep`](/?c=langages&s=bash&p=traitement-de-texte) keeps the lines of requested libraries) |

## Best practices

| Practice | Why |
|---|---|
| Choose static for a standalone executable with no dependency to manage | Nothing to install beside the program |
| Choose dynamic when several programs share the same library | Saves memory and executable size |
| Check the library with `nm`, the program with `ldd` | You see what is provided and what is requested |
| After a change of structure or signature (types of parameters and result), recompile everything that uses the library | The ABI may have changed with nothing reporting it |

## Key Takeaways

| | Static (`.a`) | Dynamic (`.so`) |
|---|---|---|
| Copied into the executable? | Yes | No (loaded separately, and shareable between programs) |
| When is it linked? | At compile time (linking) | At program startup (or during its execution) |
| Library update | Requires recompiling the program | The program benefits from the update without recompilation, if the ABI does not change |
| Building | `gcc -c`, then `ar rcs` | `gcc -fPIC -c`, then `gcc -shared` |

To link: `-L` gives the folder, `-l` the library name. `ldd` lists the shared libraries of a program, `nm` the symbols of a compiled file. The API is the promise of the source code, the ABI that of the binary.
