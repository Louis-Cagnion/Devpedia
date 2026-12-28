---
order: 14
---

# Building a CLI with `argparse`

A **CLI** (*Command-Line Interface*) is a program you control through commands typed into a [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), rather than through clicks: `git`, `ls`, or this chapter's `pdf_parser.py` script are examples. The words typed after the program's name are its **arguments**. **[`argparse`](https://docs.python.org/3/library/argparse.html)**, a [module](/?c=langages&s=python&p=modules-et-environnements) of the standard library (shipped with Python), reads them from a simple description of what is expected.

## Without `argparse`: reading `sys.argv` yourself

A Python script receives the words of the command line in `sys.argv`, a [list](/?c=langages&s=python&p=listes-et-tuples) of [strings](/?c=langages&s=python&p=variables) (text). Element 0 is the script's name, like [`argv[0]` in C](/?c=langages&s=c&p=argc-et-argv), and `len(sys.argv)` (the number of elements) plays the role of `argc`: Python has no separate counter.

```python
# argv.py
import sys  # module that gives access to the command line

print(sys.argv)       # the list of words received
print(len(sys.argv))  # the number of words, script name included
```

The script is launched with `python3`, the **interpreter** (the program that reads and executes Python code):

```bash
python3 argv.py --port 8080  # ['argv.py', '--port', '8080'] then 3
python3 argv.py 8080         # ['argv.py', '8080'] then 2, with no error at all
```

What we observe, and what reading by hand leaves you to write:

| Observation about `sys.argv` | What you must write yourself |
|---|---|
| Everything stays a string (`'8080'` is not a number) | The conversion |
| Nothing ties `--port` to `8080` | The splitting into options and values |
| Python accepts any word | The checks and error messages |
| No description of the arguments | The help text |

Reading by hand leaves every choice open; `argparse` does this work for you.

## Positional and optional arguments

You create a **parser**, **declare** to it the expected arguments with `add_argument`, then ask it to **read** the command line with `parse_args`. Order matters: `parse_args` only knows what is already declared.

```python
# converter.py
import argparse  # the module that parses the command line

parser = argparse.ArgumentParser(prog="converter")  # the parser, named "converter"
# positional: required, identified by position
parser.add_argument("file", help="Path of the file to convert")
# optional (an "option"): identified by name, "--" in front
parser.add_argument("--format", default="json", help="Output format")

args = parser.parse_args()  # reads sys.argv and stores the values in args
print(args.file, args.format)  # each value is read after a dot
```

The `default=` value is used when the option is not typed:

```bash
python3 converter.py report.csv               # report.csv json
python3 converter.py report.csv --format=xml  # report.csv xml
python3 converter.py report.csv --format xml  # report.csv xml (same thing)
```

| | Positional | Optional |
|---|---|---|
| Declaration | `add_argument("name")` | `add_argument("--name")` |
| Identified by | Its position in the command | Its name, prefixed with `--` |
| Required by default? | Yes | No, unless `required=True` |
| Reading | `args.name` | `args.name` (without the `--`) |

### A missing option is `None`

Without `default=`, an option that is not typed is [`None`](/?c=langages&s=python&p=variables), the value that means "nothing": neither `0` nor an empty string. And only declared arguments are accepted.

```python
# run.py
import argparse  # the module that parses the command line

parser = argparse.ArgumentParser()  # without prog=: the script name is used
parser.add_argument("--port")       # declares the single option --port
args = parser.parse_args()          # reads the command line
print(args.port)                    # displays the received value, or None
```

| Command | Result |
|---|---|
| `python3 run.py --port 8080` | Displays `8080` |
| `python3 run.py` | Displays `None` |
| `python3 run.py 8080` | `run.py: error: unrecognized arguments: 8080`, exit code 2 |

The **[exit code](/?c=langages&s=bash&p=scripts-et-shebang)** is the number a program returns when it ends (`0` = success). Here, `8080` alone is not recognized: no positional argument is declared. A computation on a missing option fails with an [exception](/?c=langages&s=python&p=gestion-des-erreurs) (an error that stops the program if nothing handles it):

```python
# calc.py
import argparse  # the module that parses the command line

parser = argparse.ArgumentParser()        # the parser
parser.add_argument("--port", type=int)   # converted to an integer if typed
args = parser.parse_args()                # without --port, args.port is None
print(args.port + 1)                      # None + 1 is impossible
```

Run without `--port`, the program displays on the last line:

```
TypeError: unsupported operand type(s) for +: 'NoneType' and 'int'
```

So you must give a `default=`, require the option with `required=True`, or test `if args.port is None` before the computation.

> **Pitfall:** `argparse` accepts by default the beginning of an option name if it designates only one option: `python3 run.py --po 8080` displays `8080`. `ArgumentParser(allow_abbrev=False)` forbids it.

## Types, default values, boolean flags

`type=` indicates the [function](/?c=langages&s=python&p=fonctions) that converts the received string (`int` for an integer). A **flag** is an option without a value: only its presence counts. It gives a **boolean** (`True` or `False`).

```python
import argparse  # the module that parses the command line

parser = argparse.ArgumentParser()  # a new parser
parser.add_argument("--repeats", type=int, default=1)  # converted to an integer
parser.add_argument("--verbose", action="store_true")  # present: True, absent: False

# the supplied list replaces the command line
args = parser.parse_args(["--repeats", "3", "--verbose"])
print(args.repeats, args.verbose)  # 3 True
```

> **Pitfall:** without `type=int`, `args.repeats` stays a **string** (`"3"`), even if it "looks like" a number: `args.repeats * 2` gives `"33"` (string repetition), not `6`.
>
> **Best practice:** specify `type=` as soon as an argument expects something other than a string. If the conversion fails (`--repeats abc`), `argparse` itself displays `argument --repeats: invalid int value: 'abc'`, instead of a confusing error further on in the program.

## Automatically generated help

`argparse` builds the `--help` option from the `help=` provided for each argument. For the `converter.py` script:

```bash
python3 converter.py --help  # displays the text below then stops
# usage: converter [-h] [--format FORMAT] file
#
# positional arguments:
#   file             Path of the file to convert
#
# options:
#   -h, --help       show this help message and exit
#   --format FORMAT  Output format
```

The square brackets signal what is optional; `-h` is the short form of `--help`.

> **Best practice:** provide `help=` on every argument, even an obvious one: this is the text a user discovering the tool months later will read.

## Subcommands: several actions in a single program

A tool that offers several actions (`git commit`, `git push`, [`docker run`](/?c=infrastructure-devops&s=docker&p=commandes-essentielles)...) groups them into **subcommands**, each with its own arguments. `add_subparsers` builds this split:

```python
# pdf_parser.py
import argparse  # the module that parses the command line

parser = argparse.ArgumentParser(prog="pdf_parser")  # the main parser
# the group of subcommands: their name will be stored in args.command
subcommands = parser.add_subparsers(dest="command", required=True)

process_parser = subcommands.add_parser("process", help="Process a PDF")  # "process"
process_parser.add_argument("pdf_path", help="Path to the PDF to process")  # positional
process_parser.add_argument("--brand", required=True, help="Brand identifier")

args = parser.parse_args()  # reads the command line

if args.command == "process":  # which subcommand was typed?
    # f-string: expressions between braces are replaced by their value
    print(f"Processing {args.pdf_path} for brand {args.brand}")
```

With and without the required option:

```bash
python3 pdf_parser.py process report.pdf --brand peugeot
# Processing report.pdf for brand peugeot

python3 pdf_parser.py process report.pdf
# pdf_parser process: error: the following arguments are required: --brand
```

- `dest="command"` names the attribute (the value stored in `args`, here `args.command`) that holds the name of the subcommand used, to be tested afterwards with an [`if`](/?c=langages&s=python&p=conditions).
- Each subcommand created by `add_parser(...)` is a full `ArgumentParser`, with its own arguments.

> **Pitfall:** omitting `required=True` on `add_subparsers()`. Run without a subcommand, the program then leaves `args.command` at `None`, with no error, and continues until it fails further on in a confusing way.
>
> **Best practice:** declare `required=True` as soon as a subcommand is necessary; `argparse` then rejects the command with an explicit message.

## Making a CLI testable: do not hard-code reading `sys.argv`

`parse_args()` without an argument reads `sys.argv`: convenient in use, but a [unit test](/?c=tests&p=tests-unitaires) (code that automatically checks a function) would then have to launch a separate program. The remedy: receive the arguments as a parameter, with `None` by default to fall back on `sys.argv`.

```python
# pdf_tool.py
import argparse  # the module that parses the command line
import sys       # gives sys.exit

def main(argv: list[str] | None = None) -> int:  # argv: list of strings or None
    parser = argparse.ArgumentParser(prog="pdf_tool")  # the parser
    parser.add_argument("pdf_path")  # a positional argument
    # argv=None: argparse reads sys.argv; otherwise, the supplied list
    args = parser.parse_args(argv)
    print(f"Processing {args.pdf_path}")  # the program's work
    return 0  # 0 = success

if __name__ == "__main__":  # true if the file is run, false if imported
    sys.exit(main())  # the returned value becomes the exit code
```

A test then calls the function directly, without a terminal, and checks the returned value:

```python
from pdf_tool import main  # imports the function without running the program

# assert raises an exception if the condition is false
assert main(["test.pdf"]) == 0
```

> **Note:** `sys.exit(x)` raises the exception `SystemExit(x)`: writing `raise SystemExit(x)` has the same effect. `raise SystemExit("message")` stops the program while displaying the message (exit code 1), without having to import `sys`.

## Pitfalls

| Pitfall | Consequence | What to do |
|---|---|---|
| Option without `default=` not typed | It is `None`: a computation raises `TypeError` | `default=`, `required=True` or an `is None` test |
| Word typed with no argument declared for it | `unrecognized arguments`, exit code 2 | Declare the argument before `parse_args` |
| Numeric argument without `type=` | It stays a string (`"3" * 2` gives `"33"`) | `type=int` |
| Abbreviated option name | `--po` is accepted for `--port` | `allow_abbrev=False` |
| `add_subparsers()` without `required=True` | `args.command` can be `None` with no error | `required=True` |

## Best practices

- Provide `help=` on every argument.
- Specify `type=` for anything that is not text.
- Accept `argv` as a parameter of `main()` to be able to test it.

## Key Takeaways

| Notion | To remember |
|---|---|
| `sys.argv` | List of strings; element 0 is the script's name |
| `argparse` | Declare (`add_argument`) then read (`parse_args`): positional, optional, typed arguments |
| Argument settings | `type=`, `default=`, `required=`, `help=`, `action="store_true"` |
| Missing option without `default=` | `None` |
| `--help` | Generated automatically |
| Subcommands | `add_subparsers(dest=..., required=True)` groups several actions |
