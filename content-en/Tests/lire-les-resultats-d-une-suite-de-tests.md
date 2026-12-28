---
order: 14
---

# Reading the results of a large test suite

A **test suite** is a set of small programs that check that a piece of software does what it must (see [unit tests](/?c=tests&p=tests-unitaires) for the simplest form). On an old project, it counts thousands, even hundreds of thousands of checks, and it almost never ends without a failure. The question is no longer "does everything pass?" but "are the failures I see worrying?".

The examples come from two pieces of software built from source following [Linux From Scratch](https://www.linuxfromscratch.org/) (LFS, a book that has you build a Linux system piece by piece):

| Software | Role | Launching its suite |
|---|---|---|
| **Glibc** | the [C library](/?c=infrastructure-devops&s=systemes-d-exploitation&p=chaine-d-outils-et-paquets), the basic functions almost all programs use | `make check` |
| **GCC** | a [compiler](/?c=langages&s=c&p=compilation), which translates source code into a program | `make -k check` |

[`make`](/?c=langages&s=c&p=makefiles) runs the commands described by the project, and `check` is the name given here to the "test" task. The `-k` option (*keep going*) asks it to continue after an error instead of stopping at the first one. These commands are run in the **build folder**, the one where the software was compiled.

## Test statuses

Each check receives a **status**, a word in capitals.

| Status | Meaning | Worrying? |
|---|---|---|
| `PASS` | succeeded | no |
| `FAIL` | failed while it should have succeeded | to be examined |
| `XFAIL` | **expected** failure: an already known defect, announced by the authors | no |
| `XPASS` | succeeded while a failure was expected | no, but surprising |
| `UNSUPPORTED` | test not applicable to this machine (missing hardware, insufficient memory...) | generally no |
| `UNRESOLVED` | impossible to conclude, a human must look | to be examined |
| `ERROR` | the test harness itself hit an error | to be examined |

A **test harness** is the program that runs tests one by one, assigns statuses and counts them.

### `FAIL` versus `ERROR`

| | `FAIL` | `ERROR` |
|---|---|---|
| What failed? | the tested software gives a wrong result | the harness could not read or run a test |
| Counted in the summary? | yes (`unexpected failures` in GCC) | no |
| Who is at fault? | the software, the test or the machine | the test file or the harness |

The point to remember: a summary with no failure can hide `ERROR`s. They must be looked for separately.

## DejaGnu, GCC's test harness

GCC's suite is written with [DejaGnu](https://www.gnu.org/software/dejagnu/), a test harness driven by files written in [Tcl](https://www.tcl-lang.org/) (a scripting language). A small trial is enough to see all the statuses appear.

```text
demo/                        the trial folder
└── testsuite/               the tests
    └── demo.test/           the name before the dot is that of the tool tested (demo)
        └── example.exp      a test file (.exp extension)
```

```tcl
pass "addition"                        ;# the test succeeded
fail "subtraction"                     ;# the test failed
setup_xfail "*-*-*"                    ;# the next test must fail, on any machine
fail "division by zero"                ;# it fails: expected
setup_xfail "*-*-*"                    ;# same announcement for the next test
pass "old bug"                         ;# it succeeds while a failure was expected
unsupported "missing graphics card"    ;# nothing to test on this machine
unresolved "unreadable answer"         ;# impossible to conclude
error "unreadable directive"           ;# error in the test file itself
```

`runtest` is DejaGnu's command. `--tool demo` designates what is being tested.

```bash
cd demo                # go into the trial folder
runtest --tool demo    # runs the tests; writes demo.sum and demo.log
```

The `demo.sum` file (*summary*) gives one line per result. Here are its status lines, without the detail of the Tcl error nor the `ERROR` lines repeated at the end of the file:

```text
PASS: addition
FAIL: subtraction
XFAIL: division by zero
XPASS: old bug
UNSUPPORTED: missing graphics card
UNRESOLVED: unreadable answer
ERROR: tcl error sourcing ./testsuite/demo.test/example.exp.
ERROR: tcl error code NONE
ERROR: unreadable directive
UNRESOLVED: testcase './testsuite/demo.test/example.exp' aborted due to Tcl error

		=== demo Summary ===

# of expected passes		1
# of unexpected failures	1
# of unexpected successes	1
# of expected failures		1
# of unresolved testcases	2
# of unsupported tests		1
```

| Summary counter | Status counted |
|---|---|
| `expected passes` | `PASS` |
| `unexpected failures` | `FAIL` |
| `unexpected successes` | `XPASS` |
| `expected failures` | `XFAIL` |
| `unresolved testcases` | `UNRESOLVED` |
| `unsupported tests` | `UNSUPPORTED` |
| none | `ERROR` |

The error also stopped the reading of the file, hence the second `UNRESOLVED`.

### Directives in GCC files

In GCC, a test file is often a C program whose comments contain **directives**, instructions read by the harness.

```c
/* { dg-do compile } */                        // instruction: compile without running
/* { dg-options "-O2" } */                     // with -O2 optimization
int double_it(int x) { return x * 2; }         // the function to compile
/* { dg-final { scan-assembler-not "imul" } } */  // passes if "imul" is absent
```

**Assembly** is the readable form of the processor's instructions, which the compiler produces before the final program. `imul` is a multiplication instruction: this test checks that the compiler found something simpler to double a number.

| Directive | Role |
|---|---|
| `dg-do` | says how far to go: `preprocess`, `compile`, `run`... |
| `dg-options` | adds options to the compiler |
| `dg-final` | checks something once compilation is done |
| `scan-assembler` | (in `dg-final`) the produced assembly must contain this pattern |

The [list of directives](https://gcc.gnu.org/onlinedocs/gccint/Directives.html) is in GCC's internals documentation. A directive the harness cannot evaluate gives an `ERROR`. Real example, shortened by ellipses: `syntax error for " dg-do-if ... sse2_runtime ... sse4_runtime "`.

## Reading a summary

The **summary** is the block of counters displayed at the end.

### Glibc

```text
=== Summary of results ===
   4 FAIL
6452 PASS
 632 UNSUPPORTED
  16 XFAIL
   4 XPASS
```

`make check` ends in error as soon as a test has a status other than `PASS`, `XPASS`, `XFAIL` or `UNSUPPORTED`: here, the 4 `FAIL`s are enough. An error at the end of the command (an [exit code](/?c=langages&s=c&p=exit-et-codes-de-retour) other than 0) therefore does not say whether the problem is serious.

Just before the counters, Glibc displays the lines that are neither `PASS` nor `XFAIL`, but the few `FAIL`s are drowned among the hundreds of `UNSUPPORTED`. The full list is in the `tests.sum` file of the build folder. The [`grep`](/?c=langages&s=bash&p=traitement-de-texte) command only displays the lines matching a **pattern** (a model of the text searched for).

```bash
# ^ = start of line, (a|b) = a or b: keep only the statuses to examine
grep -E "^(FAIL|XPASS|ERROR|UNRESOLVED)" tests.sum
```

The output of each test, what it wrote while running, is kept in a `.out` file under its name, for example `io/tst-lchmod.out`.

### GCC

GCC tests several **components** (the C compiler, the C++ one, libraries...) and displays a summary for each. The `test_summary` script, shipped with the sources, gathers them. The `|` sign sends the output of one command to the next (see [redirections and pipes](/?c=langages&s=bash&p=redirections-et-pipes)).

```bash
# -A7: displays each line containing "Summ" and the 7 lines that follow
../contrib/test_summary | grep -A7 Summ

# the detailed list of a component, here the C compiler
grep -E "^(FAIL|XPASS|ERROR|UNRESOLVED)" gcc/testsuite/gcc/gcc.sum
```

## A test that exceeds its time limit

A stuck test must not block the whole suite: the harness stops it after a **time limit**. In Glibc, it is 20 seconds by default (some tests set their own), multiplied by the [environment variable](/?c=langages&s=bash&p=variables-denvironnement) `TIMEOUTFACTOR` (a named setting, passed to the launched program). The value is an integer.

The test's `.out` file then contains:

```text
Timed out: killed the child process
```

It is followed by two **timestamps** (dates to the second or better):

| `.out` line | What it dates |
|---|---|
| `Termination time` | when the harness stopped the test |
| `Last write to standard output` | the last time the test wrote something |

If the test wrote nothing since starting, the gap between the two is about the time limit. Observed example: 14:27:58 then 14:28:18, that is 20 seconds.

A slow, loaded or [virtual](/?c=infrastructure-devops&s=administration-systeme&p=virtualisation-et-choix-dos) machine (a computer simulated by another) may exceed the limit without the software having any defect. You rerun just that test with a longer limit.

```bash
# from the build folder
# $(...) is replaced by the output of find: all .out files under this folder
# \* passes the star to find without the shell (the program reading commands) replacing it
grep "Timed out" $(find -name \*.out)

# reruns a single test, with a limit ten times longer
TIMEOUTFACTOR=10 make test t=stdlib/test-bz22786
```

```text
a test is in FAIL
  │
  v
read its .out file: does it contain "Timed out"?
  │
  ├── no  ──> look for the cause (error message in the .out)
  │
  └── yes ──> rerun with a larger TIMEOUTFACTOR
                │
                ├── PASS ──> machine too slow for the limit
                │
                └── FAIL ──> look for the cause
```

The `stdlib/test-bz22786` test, which builds a path of more than 2 GiB (about 2 billion bytes), is an example of a long test.

## Comparing with reference logs

A number of failures means nothing on its own. You need a point of comparison: a **reference log**, the recording of the same suite run by someone whose build is reputed good.

| Source | Content |
|---|---|
| The LFS book | the [logs of its own builds](https://www.linuxfromscratch.org/lfs/build-logs/12.4/), on two machines named after their processor (Ultra5-125H and i7-14700K), in a `test-logs/` subfolder |
| The GCC project | the results sent to the [gcc-testresults](https://gcc.gnu.org/ml/gcc-testresults/) mailing list (public emails, received by all subscribers), as advised by its [page on tests](https://gcc.gnu.org/install/test.html) |

### Glibc: the totals

These figures come from Glibc 2.42, built following the LFS 12.4 book: one build in a virtual machine, and the book's two logs.

| Status | Virtual machine | i7-14700K | Ultra5-125H |
|---|---|---|---|
| `PASS` | 6452 | 6563 | 6564 |
| `UNSUPPORTED` | 632 | 521 | 521 |
| `XFAIL` | 16 | 16 | 16 |
| `XPASS` | 4 | 4 | 4 |
| `FAIL` | 4 | 4 | 3 |
| **Total** | 7108 | 7108 | 7108 |

The total is the same everywhere. The virtual machine counts about a hundred fewer `PASS` and as many more `UNSUPPORTED`. The reference logs also contain `FAIL`s: the book considers a few machine-dependent failures normal and [cites the most common](https://www.linuxfromscratch.org/lfs/view/12.4/chapter08/glibc.html).

### GCC: the lists, not just the totals

For GCC 15.2.0, the C compiler block gives this.

| Counter | Virtual machine | Both references |
|---|---|---|
| `expected passes` | 211,195 | 211,470 |
| `unexpected failures` | 6 | 4 |
| `expected failures` | 1476 | 1476 |

Six against four: only the names tell which ones are new.

| What is found | Virtual machine | References | Conclusion |
|---|---|---|---|
| 4 failures in `pr90579.c` | yes | yes | known, announced by the book |
| 2 failures in `vect-pr114375.c` | yes | no | specific to this machine |
| 16 `ERROR` lines, on 4 files | yes | no | specific to this machine |

The [book's rule](https://www.linuxfromscratch.org/lfs/view/12.4/chapter08/gcc.html): a few unexpected failures are sometimes unavoidable, some depend on the hardware, and as long as the results are not very different from those of the logs, you can continue.

### Comparing the lists automatically

| Command | Role here |
|---|---|
| [`curl`](https://curl.se/docs/manpage.html) | downloads a file from a web address |
| `tr -d '\\'` | removes all backslashes `\` |
| `sort -u` | sorts the lines and removes duplicates |
| `comm -23 a b` | displays the lines present in `a` but not in `b` (sorted files) |

The `tr` avoids a trap: a log may write the same test twice, with a different number of `\` (in both references, 8 `FAIL` lines for 4 failures). Without this cleanup, `sort -u` counts them as different lines.

```bash
# address of the GCC log of one of the book's two machines
base=https://www.linuxfromscratch.org/lfs/build-logs/12.4/i7-14700K/test-logs
# downloads this log under the name reference.log
# -f: fails if the server answers with an error; -sS: only shows errors
# -L: follows redirects to another address; -o: name of the written file
curl -fsSL -o reference.log "$base/827-gcc-15.2.0"

# your own statuses to examine, without \ and without duplicates
grep -E "^(FAIL|XPASS|ERROR|UNRESOLVED):" gcc/testsuite/gcc/gcc.sum |
  tr -d '\\' | sort -u > my-failures.txt
# the same in the reference (-a: treat the log as text)
grep -aE "^(FAIL|XPASS|ERROR|UNRESOLVED):" reference.log |
  tr -d '\\' | sort -u > reference-failures.txt

# what only happens on my machine
comm -23 my-failures.txt reference-failures.txt
```

An empty list means all your failures also exist in the reference. Each line displayed is a test to examine.

## Pitfalls

| Pitfall | Consequence | Alternative |
|---|---|---|
| Judging by the exit code of `make check` | you block on failures the reference also has | read the summary, then the list |
| Reading only the summary | you do not know which tests failed, nor DejaGnu's `ERROR`s | search the `.sum` files |
| Comparing only totals | a new failure may offset a vanished one | compare test names |
| Ignoring a `FAIL` "because there are always some" | a real defect goes unnoticed | read its output and find its cause |
| Concluding a bug from a "Timed out" | time lost on a machine that is merely slow | rerun with a longer limit |
| Counting a log's lines | a same test may appear twice | deduplicate, or read the summary |

## Best practices

| Best practice | Why |
|---|---|
| Save the whole output to a file (`make -k check 2>&1 \| tee log.txt`: [`2>&1`](/?c=langages&s=bash&p=redirections-et-pipes) also keeps errors, `tee` displays and writes) | the suite may be long, you do not rerun it to reread a line |
| List the `FAIL`s, `XPASS`es, `ERROR`s and `UNRESOLVED`s | these are the only ones to examine |
| Compare with a reference of the **same version** of the software | tests change from one version to another |
| Rerun a single test, not the whole suite | faster and more readable |
| Note the cause of each accepted failure | the next build compares in a few minutes |

## Key Takeaways

| Notion | To remember |
|---|---|
| Statuses | `FAIL`, `UNRESOLVED` and `ERROR` are to be examined; `XFAIL` is expected, `UNSUPPORTED` not applicable |
| Summary | it counts, the `.sum` files name the tests, the `.out` files (Glibc) give their output |
| Time limit exceeded | rerun with `TIMEOUTFACTOR` before suspecting the software |
| Reference | compare the test lists, not just the totals |
| Decision | known and few failures do not block; a large or unexplained gap does |
