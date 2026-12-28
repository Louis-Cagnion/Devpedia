---
order: 32
---

# API versus ABI, and reading a binary

A compiled program never rereads the source code: it follows choices written in its **bytes** (a byte is a group of 8 bits, each worth 0 or 1). This chapter shows what these choices impose when a [library](/?c=langages&s=c&p=bibliotheques) changes, then how to read them in a compiled file (a **binary**).

The commands are typed in a Linux [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal). The outputs come from an x86-64 machine (the common PC processor) with [GCC](https://gcc.gnu.org): addresses and some instructions may differ on yours.

## Two contracts: the API and the ABI

The libraries chapter [introduces API and ABI](/?c=langages&s=c&p=bibliotheques#api-and-abi-what-can-break-on-update). The **API** is the contract of the C **text**, written in the [header file](/?c=langages&s=c&p=headers) (`.h`). The **ABI** is the contract of the **bytes**, between two already compiled pieces.

Take `int triple(int n);`. A **register** is a named storage slot inside the processor.

| Question | API answer (the `.h`) | ABI answer (the bytes) |
|---|---|---|
| How is the function designated? | The name `triple` | The **symbol** `triple`, the name recorded in the compiled file |
| Where is the argument passed? | Between the parentheses | In the `edi` register |
| Where is the result read? | The value of the expression `triple(14)` | In the `eax` register |
| What is an `int`? | An integer | 4 bytes |
| Where is a field of a [`struct`](/?c=langages&s=c&p=variables)? | At its name: `p.x` | At a fixed number of bytes from the start of the structure |

The registers and sizes in the right-hand column are those of Linux on x86-64, fixed by a document called the [psABI](https://gitlab.com/x86-psABIs/x86-64-ABI). Another system or processor chooses others.

## Swapping two fields: a wrong result, with no message

A small library reads the `x` field of a point. It is **dynamic** (`.so`): its code stays in a separate file, loaded when the program starts.

```c
/* point.h, version 1 */
struct Point {
    int x;                              /* first field: bytes 0 to 3 */
    int y;                              /* second field: bytes 4 to 7 */
};
int read_x(const struct Point *p);      /* returns the x field */
```

```c
/* point.c: the library */
#include "point.h"                      /* reuses the structure */

int read_x(const struct Point *p) { return p->x; }   /* p->x: x field of the targeted point */
```

The `*` means that `p` is a [pointer](/?c=langages&s=c&p=pointeurs): it holds the address (the number of the memory slot) of the point.

```c
/* main.c: the program */
#include <stdio.h>                               /* for printf */
#include "point.h"

int main(void)
{
    struct Point p = { .x = 10, .y = 20 };       /* fields filled by name */

    printf("x = %d\n", read_x(&p));              /* &p: the address of p */
    return 0;                                    /* success */
}
```

We build, run, then record the [fingerprint](/?c=securite&s=fondamentaux&p=mots-de-passe-et-hachage) of the program (a digest of its content, which changes if a single byte changes).

```bash
gcc -Wall -Wextra -fPIC -shared point.c -o libpoint.so   # the library, version 1
gcc -Wall -Wextra main.c -L. -lpoint -o prog             # the program
LD_LIBRARY_PATH=. ./prog                                 # prints: x = 10
sha256sum prog > fingerprint.txt                         # records the fingerprint
```

`-Wall -Wextra` asks for warnings; the other options are explained in [libraries](/?c=langages&s=c&p=bibliotheques#dynamic-library-so-on-linux-dll-on-windows). Version 2 only swaps the order of the two fields.

```c
/* point.h, version 2 */
struct Point {
    int y;                              /* now at bytes 0 to 3 */
    int x;                              /* now at bytes 4 to 7 */
};
int read_x(const struct Point *p);      /* identical prototype */
```

We rebuild **the library only**, then, in a second step, the program.

```bash
gcc -Wall -Wextra -fPIC -shared point.c -o libpoint.so   # the library, version 2
LD_LIBRARY_PATH=. ./prog                                 # prints: x = 20 (wrong)
sha256sum -c fingerprint.txt                             # prog: OK (unchanged)

gcc -Wall -Wextra main.c -L. -lpoint -o prog             # same main.c, new point.h
LD_LIBRARY_PATH=. ./prog                                 # prints: x = 10
```

None of these commands prints an error or a warning. The bytes explain why: [`objdump`](https://sourceware.org/binutils/docs/binutils/objdump.html) (detailed below) shows the instructions the program contains, and [`grep`](/?c=langages&s=bash&p=traitement-de-texte) filters the lines.

```bash
# instructions of main that store the two values (DWORD = 4 bytes)
# the | sign sends the output to grep, which keeps only the lines containing DWORD
objdump -M intel --disassemble=main prog | grep DWORD
```

```text
# program compiled with point.h version 1
    11a4:  c7 45 f0 0a 00 00 00   mov    DWORD PTR [rbp-0x10],0xa
    11ab:  c7 45 f4 14 00 00 00   mov    DWORD PTR [rbp-0xc],0x14

# program recompiled with point.h version 2
    11a4:  c7 45 f0 14 00 00 00   mov    DWORD PTR [rbp-0x10],0x14
    11ab:  c7 45 f4 0a 00 00 00   mov    DWORD PTR [rbp-0xc],0xa
```

`0x` announces a **hexadecimal** number (base 16, with the digits `0` to `9` then `a` to `f`): `0xa` is 10 and `0x14` is 20. `[rbp-0x10]` designates the memory slot located 16 bytes below a marker (`rbp`) of the function, that is, the start of `p`.

| Version of the bytes | At byte 0 of `p` | At byte 4 of `p` | The library reads `x` |
|---|---|---|---|
| Program v1, library v1 | 10 | 20 | at byte 0: 10, right |
| Program v1, library v2 | 10 | 20 | at byte 4: **20**, wrong |
| Recompiled program, library v2 | 20 | 10 | at byte 4: 10, right |

The `.h` is not only used to check the text: it **changes the bytes written**. See also [alignment and padding of structures](/?c=donnees&s=representation-des-donnees&p=organisation-en-memoire), which also decide where fields sit.

## Updating: `.so`, `.a` and version number

Replacing a `.so` with a version that has the **same contract** changes the program's result without touching its file: [the complete test](/?c=langages&s=c&p=bibliotheques#updating-a-library-without-recompiling-the-program) proves it with a fingerprint. A **static** library (`.a`), on the other hand, is copied into the program. It protects the already built program, not the next build.

We start again from `point.h` version 1, and this time we keep the object file `main.o` (the code of `main.c` compiled but not yet linked, produced by `gcc -c`).

```bash
# with point.h at version 1
gcc -c main.c -o main.o                    # main.o was compiled with version 1
gcc -c point.c -o point.o                  # the library
ar rcs libpoint.a point.o                  # stored in a static archive
gcc main.o libpoint.a -o prog_static       # linking: the code is copied
./prog_static                              # prints: x = 10

# switch point.h to version 2 and rebuild only the library
gcc -c point.c -o point.o
ar rcs libpoint.a point.o
./prog_static                              # prints: x = 10 (its copy is intact)

gcc main.o libpoint.a -o prog_static       # links the OLD main.o to the NEW .a
./prog_static                              # prints: x = 20 (wrong)

gcc -c main.c -o main.o                    # recompiles with the new point.h
gcc main.o libpoint.a -o prog_static
./prog_static                              # prints: x = 10
```

**Linking** (the last step of [compilation](/?c=langages&s=c&p=compilation)) assembles symbols, without checking the layout of structures. A [makefile](/?c=langages&s=c&p=makefiles) must therefore recompile the `.o` files when a `.h` changes.

### The version number: `libx.so.N`

By convention, the `N` in `libpoint.so.N` is an **ABI version number**: it is increased when the ABI breaks. The [`-soname`](https://sourceware.org/binutils/docs/ld/Options.html) option writes this name **into** the library, and the program copies it.

```bash
# -Wl,a,b passes "a b" to the linker; soname: official name of the library
gcc -fPIC -shared point.c -Wl,-soname,libpoint.so.1 -o libpoint.so.1
ln -sf libpoint.so.1 libpoint.so           # shortcut (link) that -lpoint will find
gcc main.c -L. -lpoint -o prog
readelf -d prog | grep NEEDED              # the libraries prog asks for
```

```text
 0x0000000000000001 (NEEDED)             Shared library: [libpoint.so.1]
 0x0000000000000001 (NEEDED)             Shared library: [libc.so.6]
```

An incompatible version is then installed under the name `libpoint.so.2`. The old program still asks for `libpoint.so.1`: without that file it refuses to start, instead of computing wrong results.

| Update | Program not recompiled |
|---|---|
| `.so`, same ABI | Benefits from the new code |
| `.so`, ABI broken under the same name | May give a wrong result or crash |
| `.so`, ABI broken and number increased (old `.so` kept) | Keeps running with the old version |
| `.a`, whatever the version | Unchanged: it carries its own copy |

## The fifth step: loading

[Compilation](/?c=langages&s=c&p=compilation) has four steps. A program linked to a `.so` goes through a fifth one **at every launch**: the **dynamic loader** (a small system program, [`ld.so`](https://man7.org/linux/man-pages/man8/ld.so.8.html)) looks for the requested libraries and places them in memory.

```text
compilation (once)                            launch (every time)
gcc main.c -Llib -ltriple -o prog             ./prog
        │                                        │
        ▼                                        ▼
   ld reads lib/libtriple.so        ──>  the loader reads NEEDED: libtriple.so
   and records the NAME in prog          and looks for it (without knowing -Llib)
```

The example library:

```c
/* triple.h */
int triple(int n);                  /* returns 3 times n */
```

```c
/* triple.c: the library */
#include "triple.h"

int triple(int n)
{
    return n * 3;                   /* the triple of n */
}
```

```c
/* main.c: the program */
#include <stdio.h>                  /* for printf */
#include "triple.h"

int main(void)
{
    printf("%d\n", triple(14));     /* prints: 42 */
    return 0;                       /* success */
}
```

`-Llib` is only used by the linker (`ld`), during compilation. The program keeps only the **name** of the library, without the folder. The [`readelf -d`](https://sourceware.org/binutils/docs/binutils/readelf.html) command shows the information meant for the loader.

```bash
mkdir -p lib                                        # library folder
gcc -fPIC -shared triple.c -o lib/libtriple.so      # the library
gcc main.c -Llib -ltriple -o prog                   # succeeds: ld found the file
readelf -d prog | grep NEEDED                       # the recorded name, without "lib/"
./prog                                              # fails: yet the file exists
echo $?                                             # exit code of the launch: 127
ldd prog                                            # libtriple.so => not found
LD_LIBRARY_PATH=lib ./prog                          # prints: 42
```

```text
# readelf
 0x0000000000000001 (NEEDED)             Shared library: [libtriple.so]
 0x0000000000000001 (NEEDED)             Shared library: [libc.so.6]

# ./prog (a single line, split here)
./prog: error while loading shared libraries: libtriple.so:
cannot open shared object file: No such file or directory

# ldd (excerpt)
	libtriple.so => not found
```

The **exit code** is [the number a program returns when it ends](/?c=langages&s=c&p=exit-et-codes-de-retour). `LD_LIBRARY_PATH` is an [environment variable](/?c=langages&s=bash&p=variables-denvironnement) that adds folders to those of the system (`/lib`, `/usr/lib` and those declared in its configuration). See also [`ldd`](/?c=langages&s=c&p=bibliotheques#seeing-the-libraries-of-a-program-ldd).

A search folder can also be written into the program, with the `-rpath` option. `$ORIGIN` there designates the folder of the program itself; the [shell](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) is the program that reads the typed commands.

```bash
# the single quotes stop the shell from replacing $ORIGIN
gcc main.c -Llib -ltriple -Wl,-rpath,'$ORIGIN/lib' -o prog2
./prog2                                             # prints: 42, without LD_LIBRARY_PATH
```

### The start of the message tells the step

This table completes [the one on compilation and linking errors](/?c=langages&s=c&p=compilation#compilation-errors-vs-linking-errors). Some messages are translated according to the system language.

| The message starts with or contains | Step | Frequent cause |
|---|---|---|
| `a.c:1:10: fatal error: absent.h: No such file or directory` | 1, [preprocessor](/?c=langages&s=c&p=compilation#1-the-preprocessor) | `.h` not found |
| `b.c:1:26: error: expected ‘;’ before ‘}’ token` | 2, compilation | Mistake in the C text |
| `undefined reference to 'triple'` then `ld returned 1 exit status` | 4, linking | Function never provided |
| `/usr/bin/ld: cannot find -ltriple` | 4, linking | Missing `-L` folder |
| `./prog: error while loading shared libraries: ... cannot open shared object file` | 5, loading | `.so` not found at launch, even if it exists |

A `file.c:line:column` start comes from the compiler or the preprocessor, `/usr/bin/ld` from the linker, and `./program_name:` from the loader.

## Reading a binary: `nm`

[`nm`](https://sourceware.org/binutils/docs/binutils/nm.html) lists the symbols (names of functions and variables) of a compiled file. It tells what the file **contains** and what **remains to be linked**. Its first two letters, `T` and `U`, are [introduced with libraries](/?c=langages&s=c&p=bibliotheques#reading-what-a-library-provides-nm).

```bash
gcc -c triple.c -o triple.o                    # the object file of the function
gcc -c main.c -o main.o                        # the object file of the caller
nm triple.o                                    # what triple.o contains
nm main.o                                      # what main.o contains
gcc main.o triple.o -o prog_static             # code of triple copied into the program
gcc main.o -Llib -ltriple -o prog_dynamic      # code of triple left in the .so
# keeps only the three symbols we are interested in
nm prog_static | grep -E ' (main|triple|printf.*)$'
nm prog_dynamic | grep -E ' (main|triple|printf.*)$'
```

```text
# nm triple.o
0000000000000000 T triple

# nm main.o
0000000000000000 T main
                 U printf
                 U triple

# prog_static
0000000000001149 T main
                 U printf@GLIBC_2.2.5
0000000000001178 T triple

# prog_dynamic
0000000000001169 T main
                 U printf@GLIBC_2.2.5
                 U triple
```

`U triple` in the caller and `T triple` in the library: the linker matches the two. The `@GLIBC_2.2.5` suffix indicates the version requested from the system's C library (the **libc**), where `printf` lives.

| Letter | The symbol is | Detail |
|---|---|---|
| `T` | a function defined here | Its code is in the file (`.text` section) |
| `U` | used but defined elsewhere | Remains to be linked or loaded |
| `D` | a global variable with a value | `.data` section |
| `B` | a global variable without a value (or worth 0) | `.bss` section |
| `R` | a global constant | `.rodata` section, read-only |
| `d` | like `D`, but private to the file | For example a `static` variable |

A **section** is a named part of a compiled file, which groups bytes of the same nature. An uppercase letter signals a symbol visible to other files, a lowercase one (`t`, `d`, `b`, `r`) a symbol private to its file.

## Rereading machine code: `objdump`

| Term | What it is | Example |
|---|---|---|
| **Machine code** | The bytes the processor executes | `01 c0` |
| **Assembly** | The readable text matching these bytes, one line per instruction | `add eax,eax` |
| **Instruction** | An elementary order for the processor | Copy, add |

**Disassembling** means recovering the assembly from the bytes: `objdump -d` does it. The `-M intel` option picks the Intel notation, where the destination comes first.

```bash
objdump -d -M intel triple.o      # disassembles the instructions of triple.o
```

```text
0000000000000000 <triple>:
   0:	f3 0f 1e fa          	endbr64
   4:	55                   	push   rbp
   5:	48 89 e5             	mov    rbp,rsp
   8:	89 7d fc             	mov    DWORD PTR [rbp-0x4],edi
   b:	8b 55 fc             	mov    edx,DWORD PTR [rbp-0x4]
   e:	89 d0                	mov    eax,edx
  10:	01 c0                	add    eax,eax
  12:	01 d0                	add    eax,edx
  14:	5d                   	pop    rbp
  15:	c3                   	ret
```

The three columns are the position in the file, the machine code, then the assembly. The command `gcc -S -masm=intel triple.c` also writes the assembly, directly from the C, before it becomes bytes.

### Registers and memory slots

| | Register | Memory slot |
|---|---|---|
| Where | In the processor | In main memory |
| Designated by | A name (`edi`, `eax`, `edx`) | A number, its **address** |
| Count | A few dozen | Billions |

`edi`, `eax` and `edx` hold 4 bytes. `rbp` and `rsp` hold 8: they mark the area of the [stack](/?c=securite&s=securite-offensive&p=bas-niveau-execution-dun-programme) (the working memory of function calls) used by the function.

### Following `triple(14)` instruction by instruction

In `main`, the call is written `mov edi,0xe` (puts 14 in `edi`) then `call` (jumps into `triple` while noting where to return). Then:

| Instruction | What it does | `edi` | `edx` | `eax` |
|---|---|---|---|---|
| `endbr64` | Protection marker [added by GCC](https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html), no effect on the calculation | 14 | ? | ? |
| `push rbp` | Saves the marker of `main` | 14 | ? | ? |
| `mov rbp,rsp` | Sets the marker of `triple` | 14 | ? | ? |
| `mov DWORD PTR [rbp-0x4],edi` | Copies `n` into memory | 14 | ? | ? |
| `mov edx,DWORD PTR [rbp-0x4]` | Rereads `n` into `edx` | 14 | 14 | ? |
| `mov eax,edx` | Copies `edx` into `eax` | 14 | 14 | 14 |
| `add eax,eax` | `eax` = `eax` + `eax` | 14 | 14 | 28 |
| `add eax,edx` | `eax` = `eax` + `edx` | 14 | 14 | **42** |
| `pop rbp` | Restores the marker of `main` | 14 | 14 | 42 |
| `ret` | Returns into `main`, which reads the result in `eax` | 14 | 14 | 42 |

`?` designates any value, left by the preceding code. Without an optimization option (`-O0`, the [default setting](/?c=langages&s=c&p=compilation#optimization-levels-o0-to-o3-os)), the compiler wrote `n * 3` as `n + n + n`. With `gcc -O2 -c triple.c`, the same three additions fit in one instruction.

```text
   4:	8d 04 7f             	lea    eax,[rdi+rdi*2]
   7:	c3                   	ret
```

`lea` computes `rdi + rdi*2` and stores the result in `eax` (`rdi` is the 8-byte register of which `edi` is the lower half). To go further: [the basics of reverse engineering](/?c=securite&s=securite-offensive&p=bases-retro-ingenierie).

## When a value exists

The value of a variable can be written in the compiled file, or manufactured during execution. The criterion is **the place where the variable lives**, not the word `static` or `const`.

```c
/* values.c */
#define THRESHOLD 100             /* replaced at step 1, is not a variable */

int counter = 5;                  /* global with value */
const int maximum = 7;            /* constant global */
int total;                        /* global without value */

int next(void)
{
    static int calls = 9;         /* local static: lives as long as the program */
    const int step = 3;           /* ordinary local, even const */

    calls += step;                /* adds step to calls */
    return calls + THRESHOLD;     /* the preprocessor writes here: calls + 100 */
}
```

A **global** variable is declared outside any function, a **local** one inside. The [`static` of a local variable](/?c=langages&s=c&p=headers#static-on-a-local-variable-static-storage-duration) makes it last from one call to the next.

```bash
gcc -c values.c -o values.o                        # compiles without linking
nm values.o                                        # the symbols and their section
objdump -s -j .data -j .rodata values.o            # -s: the bytes; -j: which section
```

```text
# nm
0000000000000004 d calls.0
0000000000000000 D counter
0000000000000000 R maximum
0000000000000000 T next
0000000000000000 B total

# objdump -s
Contents of section .data:
 0000 05000000 09000000                    ........        
Contents of section .rodata:
 0000 07000000                             ....            
```

`05000000` is the number 5 on 4 bytes, [least significant byte first](/?c=donnees&s=representation-des-donnees&p=organisation-en-memoire#byte-order-endianness); `09000000` is 9. The suffix of `calls.0` is added by the compiler. `step` and `THRESHOLD` appear in no list: they are found in the instructions.

```bash
# keeps the lines ending ($) with the values 3 (0x3) or (|) 100 (0x64)
objdump -d -M intel values.o | grep -E '0x3$|0x64$'
```

```text
   8:	c7 45 fc 03 00 00 00 	mov    DWORD PTR [rbp-0x4],0x3
  26:	83 c0 64             	add    eax,0x64
```

| Writing | Where the value lives | When does it exist? | `nm` |
|---|---|---|---|
| Global or `static` with a constant value | `.data`, bytes written in the file | From compilation | `D` or `d` |
| Global `const` | `.rodata`, read-only | From compilation | `R` |
| Global or `static` without a value | `.bss`, zeroed at launch | At launch | `B` or `b` |
| Local, even `const` | Stack or register | When the program executes the line | absent |
| `#define` | Nowhere as a variable: replaced text | At step 1 | absent |

For `.bss`, the file records only the **size**. An array of a million `int`s shows it.

```bash
printf 'int big[1000000];\n' > a.c           # without value: .bss
printf 'int big[1000000] = {1};\n' > b.c     # with value: .data
gcc -c a.c && gcc -c b.c                     # compiles both (&&: if the first succeeds)
wc -c a.o b.o                                # size of each file, in bytes
```

```text
    960 a.o
4000960 b.o
4001920 total
```

### Why `static int s = atoi("5");` is rejected

[`atoi`](/?c=langages&s=c&p=variables#converting-a-string-to-a-number-atof-atoi) converts a text into a number, but only when the program runs it. Yet the value of a `static` must be written in the file, hence known at compile time.

```c
/* refusal.c */
#include <stdlib.h>              /* announces atoi */

static int s = atoi("5");        /* rejected: function call */

int main(void)
{
    return s;
}
```

```text
$ gcc refusal.c
refusal.c:4:16: error: initializer element is not constant
    4 | static int s = atoi("5");        /* rejected: function call */
      |                ^~~~
```

Inside a function, `int s = atoi("5");` (without `static`) is accepted: the local is computed at run time.

### The code of a libc function is not in your program

Step 1 only copies from `stdlib.h` the **prototype** of `atoi` (the line announcing its name and types). Its code is in the C library, `libc.so.6`.

```c
/* number.c */
#include <stdlib.h>                                  /* prototype of atoi */

int main(int argc, char **argv)                      /* command line arguments */
{
    return argc > 1 ? atoi(argv[1]) : 0;             /* converts the argument if it exists */
}
```

```bash
gcc -E number.c | grep 'int atoi'                    # what step 1 copied
gcc number.c -o number                               # builds the program
nm number | grep atoi                                # U: the code is elsewhere
nm -D /lib/x86_64-linux-gnu/libc.so.6 | grep ' atoi@'   # T: it is in the libc
```

```text
extern int atoi (const char *__nptr)
                 U atoi@GLIBC_2.2.5
0000000000046690 T atoi@@GLIBC_2.2.5
```

`extern` signals a name defined elsewhere. That is why the "go to definition" command of a code editor stops at the prototype in `stdlib.h` when only the compiled library and its `.h` files are installed.

## Pitfalls

| Pitfall | Consequence | What to do |
|---|---|---|
| Believing that a program that starts is compatible | Moved fields: wrong result with no message | Recompile, or change the `soname` number |
| Linking an old `.o` with a newer `.a` | ABI broken despite static linking | Recompile all `.o` files after a `.h` change |
| Believing `-L` applies at launch | `cannot open shared object file` | `LD_LIBRARY_PATH`, `-rpath` or system installation |
| Setting `LD_LIBRARY_PATH` permanently | A library with the same name takes the place of the right one in all programs | Limit it to one command |
| Confusing `U` with "missing" | False alarm on a dynamic program | `U` is resolved at load time; check with `ldd` |
| Initializing a `static` with a function call | `initializer element is not constant` error | Assign inside a function |

## Best practices

| Practice | Why |
|---|---|
| Add new fields at the end of a public structure | The old ones keep their position (the size still changes) |
| Show only the type, without fields, in the `.h` (**opaque** type: `struct Point;`) | The program no longer depends on the layout |
| Increase the `N` in `libx.so.N` when the ABI breaks | The old program does not load the new version |
| Read the start of an error message before fixing | It points to the faulty step |
| Check with `nm` and `readelf -d` | They tell what the file contains and requests |

## Key Takeaways

| Concept | To know |
|---|---|
| API | Contract of the C text: names and types of the `.h` |
| ABI | Contract of the bytes: registers, sizes, field positions, symbols |
| Loading | The program keeps only the library name (`NEEDED`); the loader looks for it |
| `nm` | `T` defined, `U` elsewhere, `D` `.data`, `B` `.bss`, `R` `.rodata` |
| `objdump -d -M intel` | Rereads machine code as assembly |
| `eax` and `edi` | On Linux x86-64: result, and first integer argument |
| Values | Globals and `static`: prepared in the file; locals: computed at run time |
