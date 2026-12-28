---
order: 13
---

# Modules, pip, and virtual environments

A Python project rarely stays in a single file for very long: this chapter covers how to organize code into multiple files (modules), install external libraries (`pip`), and isolate dependencies from one project to another (virtual environments).

## Import a module

```python
# calculations.py file
def addition(a, b):
    return a + b
```

```python
# main.py file
import calculations

print(calculations.addition(2, 3))   # 5, accessed via the module name

from calculations import addition     # imports the function directly, without a prefix
print(addition(2, 3))

import calculations as c               # renames the imported module
print(c.addition(2, 3))
```

### `from ... import` still loads the whole module

A **module** is a file of Python code (or a component supplied with Python, such as `math`, the mathematical functions) whose names can be imported. `from math import sqrt` executes the module in full; only the list of names added to the file changes. The `sys.modules` dictionary (from the `sys` module, which gives access to the settings of the running Python) lists the modules already loaded:

```python
import sys

print("math" in sys.modules)   # False: math is not loaded yet
from math import sqrt          # loads math, but only adds the name sqrt

print("math" in sys.modules)   # True: the whole module is in memory
print(math.floor(2.5))         # NameError: the name math does not exist in this file
```

### A name imported then redefined

`from math import sqrt` and `def sqrt(...)` do the same thing: they attach a value to the file's name `sqrt`. The file runs from top to bottom and a name designates only one value at a time: the last statement executed wins.

```python
from math import sqrt


def sqrt(x):                 # the name sqrt now designates this function
    return "my function"


print(sqrt(16))              # my function
print(sqrt)                  # <function sqrt at 0x...>: the file's function
```

In the reverse order, the `math` function is the one that remains:

```python
def sqrt(x):
    return "my function"


from math import sqrt        # the import comes after: it replaces the function

print(sqrt(16))              # 4.0: math's square root
print(sqrt)                  # <built-in function sqrt>: math's function
```

`print(sqrt)` shows what the name designates: `built-in` signals a function built into the interpreter (the program that runs Python); `0x...` is its address in memory, which can change from one launch to another.

Python emits neither error nor warning, unlike [compiled C](/?c=langages&s=c&p=compilation), where two definitions of `f` in the same file give `error: redefinition of 'f'`. So an imported function can be replaced without noticing.

A **code checking tool** (a program that rereads the code without running it) spots it. With `pyflakes` (to install with `pip`, introduced further below), on the first example saved in `main.py`:

```bash
python -m pyflakes main.py   # main.py:4:1: redefinition of unused 'sqrt' from line 1
```

It reports nothing if the first `sqrt` was used before being replaced.

### `from math import *`

The star adds to the file all the public names of the module (by default, those that do not start with `_`), usable without a prefix. It can overwrite an existing name without the import line showing it:

```python
print(pow(2, 3))     # 8: the pow function supplied by Python
from math import *   # adds sqrt, floor... and another pow

print(sqrt(16))      # 4.0
print(pow(2, 3))     # 8.0: it is now math.pow, which returns a floating-point number
```

## Where `import` looks for a module: `sys.path`

`import` takes a **module name**, not a path: `import tools/calculations` is a `SyntaxError`. Python looks for that name in the folders of the `sys.path` list, in order (except a module already loaded or built into the interpreter, such as `sys`). With `python main.py`, the first of these folders is the one of `main.py`.

### Loading a module by the path of its file

The `importlib.util` module loads a file located outside `sys.path`, here `tools/calculations.py`, which contains the `addition` function:

```python
import importlib.util
import sys

# describes the module to load: the name to give it, then its file
spec = importlib.util.spec_from_file_location("calculations", "tools/calculations.py")
calculations = importlib.util.module_from_spec(spec)   # creates the module, still empty
sys.modules["calculations"] = calculations             # registers it among loaded modules
spec.loader.exec_module(calculations)                  # runs the file in this module

print(calculations.addition(2, 3))                     # 5
```

The path `tools/calculations.py` is relative: it starts from the folder from which the command is launched.

## `if __name__ == "__main__":`

Every Python file has a special variable `__name__`: its value is `"__main__"` only if the file is **executed directly**, and the name of the module if it is **imported** from another file.

```python
# calculations.py
def addition(a, b):
    return a + b

if __name__ == "__main__":
    # runs ONLY if you run "python calculations.py" directly
    print("Quick test:", addition(2, 3))
```

> **Note:** This safeguard allows a file to serve both as a reusable module (imported without executing anything unexpected) and as a standalone script (that can be tested directly), without these two uses interfering with each other.

## `pip`: Install external libraries

```bash
pip install requests          # installs a library
pip install requests==2.31.0  # installs a specific version
pip uninstall requests        # uninstalls
pip list                      # lists the installed libraries
```

A **package** is a library as `pip` downloads and installs it. `pip` puts it in the `site-packages` folder of the Python it belongs to, which is not necessarily the one launched by the `python` command. To find out:

```bash
python3 -m pip --version   # pip X from /path/.../site-packages/pip (python 3.x)
```

Writing `python -m pip install requests` (or `python3 -m pip`) guarantees that the package goes into the Python named at the start of the command.

> **Pitfall:** `pip` installs the typed name, as is: a typo can install a copycat package, with a name close to a known package (see [Package typosquatting](/?c=securite&s=cybersecurite&p=securite-des-dependances#package-typosquatting)).

## `requirements.txt`: Freeze a project's dependencies

```text
requests==2.31.0
numpy==1.26.0
```

```bash
pip freeze > requirements.txt    # generates this file from the current environment
pip install -r requirements.txt  # reinstalls the exact same versions elsewhere
```

## Virtual Environments

Without isolation, `pip install` installs libraries **globally** on the machine: so two projects that require different versions of the same library will conflict. A **virtual environment** creates an isolated, project-specific Python installation:

```bash
python -m venv .venv             # creates a virtual environment in the .venv folder

source .venv/bin/activate        # activates the environment (Linux/macOS)
# Windows, instead of the previous line: .venv\Scripts\activate

pip install requests             # installs ONLY in this environment

deactivate                       # exits the virtual environment
```

On Windows, in [PowerShell](/?c=langages&s=powershell&p=variables-denvironnement) (a program where you type commands), the activation script is written:

```powershell
.venv\Scripts\Activate.ps1   # activates the environment
```

> **Note:** Once enabled, `pip install` and `python` point to the executables **in the virtual environment**, not those installed globally on the system: this is what ensures isolation. The `.venv/` folder must never be versioned with [Git](/?c=git&p=git) (see [The .gitignore file](/?c=git&p=gitignore)): it is fully regenerated from `requirements.txt`.

### Why one environment per project

Without a virtual environment, `pip install` puts the package in a `site-packages` of the machine (that of Python or that of the user), shared by all projects. That folder keeps only one version of a package: if project A requires version 1 and project B version 2, installing one replaces the other. `pip list` shows the difference:

```bash
python3 -m pip list          # outside an environment: the packages of the machine's Python
source .venv/bin/activate    # activates a freshly created environment
pip list                     # pip only
deactivate                   # leaves the environment
```

> **Note:** some Linux distributions (versions of Linux, such as Ubuntu) refuse `pip install` outside a virtual environment, with the error `externally-managed-environment`: the machine's Python is reserved there for the system.

### What the `.venv` folder contains

| Content | Windows | Linux |
|---|---|---|
| The environment's programs (Python, `pip`, activation) | `Scripts`: `python.exe`, `pip.exe`, `Activate.ps1` | `bin`: `python`, `pip`, `activate` |
| The installed packages (`pip` only at the start) | `Lib\site-packages` | `lib/pythonX.Y/site-packages` (`X.Y`: Python version) |
| The configuration, including the `home` line | `pyvenv.cfg` | `pyvenv.cfg` |

The `home` line of `pyvenv.cfg` indicates the folder of the machine's Python that was used to create the environment. On Linux, `bin/python` is a symbolic link (a file that points to another) leading to that Python.

### What activation does

[`PATH`](/?c=langages&s=bash&p=variables-denvironnement#path-how-the-shell-finds-a-command) is the list of folders where the shell (the program that reads typed commands) looks for a command. Activation places `bin` (or `Scripts`) **at the head** of `PATH`: the shell takes the first `python` found, hence that of the environment. `deactivate` removes that folder. To check it on Linux (`command -v` displays the path of the program that would be launched):

```bash
command -v python          # before: the machine's Python, e.g. /usr/bin/python
source .venv/bin/activate  # activates the environment
command -v python          # after: .../.venv/bin/python
deactivate                 # leaves the environment
command -v python          # the machine's one again
```

On Windows PowerShell, the same check is written:

```powershell
(Get-Command python).Source   # path of the python.exe that would be launched
```

### Why `.venv` cannot be copied

A virtual environment contains paths specific to the machine and to its location:

- **Windows**: the `home` line of `pyvenv.cfg` designates the machine's Python. A copied `.venv` whose path is missing does not start: tried with Python 3.14.10, `did not find executable at '…\python.exe'`, exit code (the number a program returns when it ends) 103.
- **Linux**: the `activate` and `pip` scripts contain the full path of the original folder. Activating a copy made on the same machine therefore still launches the Python of the original.

You version `requirements.txt` instead, then recreate the environment and run `pip install -r requirements.txt`. `pip freeze` does not list `pip` itself in it.

## `os.environ`: the process's environment variables

> **Note:** not to be confused with the virtual environment seen just above: a virtual environment isolates installed **libraries**, whereas `os.environ` gives access to the system's **environment variables** (key/value pairs defined outside Python, e.g. `PATH`, a secret API key...) -- two distinct notions that only share the word "environment".

`os.environ` behaves like a [dictionary](/?c=langages-de-programmation&s=python&p=dictionnaires-et-ensembles): reading, writing, and deleting follow exactly the same rules.

```python
import os

os.environ["CONFIG_PATH"]                      # raises a KeyError if the variable doesn't exist
os.environ.get("CONFIG_PATH")                  # None if absent, no error
os.environ.get("CONFIG_PATH", "/etc/config")   # default value if absent

os.environ["NEW_VAR"] = "value"  # creates or modifies a variable
os.environ.pop("NEW_VAR", None)  # removes it with no error if already absent (unlike del)
```

> **Pitfall:** modifying `os.environ` only changes the current Python process, and child processes launched **afterward** (via [subprocess](/?c=langages-de-programmation&s=python&p=sous-processus-et-flux-standard)), which inherit a copy of the environment at the time they're created -- never the shell that launched the script, nor the rest of the system. Closing the script and reopening a terminal will therefore never show a variable added via `os.environ[...] = ...`.

> **Pitfall:** `os.environ.get(key, default)`'s default only applies if the key is absent, never if its value is an empty string. A variable mistakenly declared with an empty value (e.g. in an external tool's configuration, a missing secret) is still present for `os.environ.get`, which then returns `""`, not the default value:
>
> ```python
> os.environ["THRESHOLD"] = ""
> os.environ.get("THRESHOLD", "50")  # -> "", NOT "50": the key exists, even if empty
> int(os.environ.get("THRESHOLD", "50"))  # ValueError: invalid literal for int() with base 10: ''
> ```
>
> **Best practice:** for a variable that could be declared empty rather than absent, use `os.environ.get(key) or default` (the `or` operator falls back to `default` for any "falsy" value in Python, including an empty string), not `os.environ.get(key, default)` alone.

## Organizing a Project into a Package

```text
my_project/
├── my_package/
│   ├── __init__.py     # makes the folder importable as a package
│   ├── calculations.py
│   └── utils.py
└── main.py
```

```python
from my_package import calculations
from my_package.utils import a_function
```

A simple `__init__.py` file (even an empty one) is all it takes to turn a folder into an importable **package**, grouping multiple modules under a single namespace.

> **Note:** Since Python 3.3, `__init__.py` is no longer required for a folder to be importable: without it, Python treats it as a **namespace package** ([PEP 420](https://peps.python.org/pep-0420/)). The difference is visible in practice: on a classic package (with `__init__.py`), `my_package.__file__` points to that file; on a namespace package, `__file__` is `None` and `__path__` becomes a special object rather than a plain list. A folder without `__init__.py` therefore remains importable, but doesn't behave exactly like a classic package for any code that inspects these attributes.

## `pyproject.toml`: Modern packaging

`requirements.txt` freezes versions, but doesn't describe the project itself (its name, how to install it, its metadata): `pyproject.toml` centralizes this description in a standard format, recognized by modern packaging tools (`setuptools`, `poetry`...):

```toml
[project]
name = "my-project"
version = "0.1.0"
dependencies = ["requests==2.31.0"]

[tool.setuptools.packages.find]
where = ["."]
```

By default, `[tool.setuptools.packages.find]` detects classic packages (with `__init__.py`) as well as namespace packages (folders without `__init__.py`); the line `namespaces = false` restricts the search to classic packages. The `find_namespace_packages` function is used in the older `setup.py` configuration file, where `find_packages` ignores folders without `__init__.py`.

```bash
pip install -e .   # "editable" install
```

An **editable** install (`pip install -e .`) installs the project without copying its files into the virtual environment: it instead creates a `.pth` file that points to the source folder. Modifying the source code takes effect immediately, with no reinstallation needed, which makes this command essential during active development of a library.

## "Portable" Python (*embeddable*) and the `._pth` file

A classic Python installation automatically adds the launched script's folder to `sys.path` (the list of folders where `import` looks for a module). The **embeddable Python** distribution (a minimal ZIP distribution from [python.org](https://docs.python.org/3/using/windows.html#the-embeddable-package), requiring no administrator rights, used for example to ship a tool without depending on a system install) works differently:

```text
python-3.12.0-embed-amd64/
├── python.exe
├── python312.zip     # the standard library, compressed
├── python312._pth    # the FROZEN list of sys.path folders
└── my_script.py
```

```text
# python312._pth
python312.zip
.
#import site          # commented out: site-packages disabled, lighter install
```

The `._pth` file **freezes** `sys.path` entirely to this list: unlike a classic install, the launched script's folder is NOT added to it automatically.

```python
# my_script.py, located in the same folder
import sys
sys.path.insert(0, ".")  # without this, a sibling package not listed in ._pth stays unfindable

import my_package
```

> **Pitfall:** a project that runs fine with a classic Python install can fail with `ModuleNotFoundError` once deployed on an embeddable Python, for lack of this manual `sys.path.insert(0, ...)` before importing any sibling package.

## Pitfalls

| Pitfall | Consequence | What to do |
|---|---|---|
| Installing libraries globally | Version conflicts between projects | One virtual environment per project |
| Redefining an imported name, or importing an already defined name | The last statement executed wins, with no error | Choose another name; check with `pyflakes` |
| `from module import *` | Existing names can be overwritten | Import the wanted names, or the module |
| Typo in `pip install` | A copycat package can be installed | Copy the name from the documentation |
| Copying a `.venv` folder | It depends on the original paths | Recreate it from `requirements.txt` |
| Believing that a change to `os.environ` reaches the parent shell or the system | Only the current process and its future children see it | Define the variable outside Python if it must last |
| `os.environ.get(key, default)` with an empty value | The empty string is returned: the default only applies if the key is absent | `os.environ.get(key) or default` |
| Embedded Python: sibling package outside `._pth` | `ModuleNotFoundError` | `sys.path.insert(0, ...)` before the import |

## Best practices

| Best practice | Why |
|---|---|
| One virtual environment per project | Each project has its own versions |
| Version `requirements.txt`, never `.venv/` | The environment is recreated from the file |
| `python -m pip install` | The targeted Python is named in the command |
| `pip install -e .` during active development of a library | Code changes take effect without reinstalling |

## Key Takeaways

| | |
|---|---|
| **Key takeaways** | `import` loads a module, looked up by its name in `sys.path`; `from ... import` also loads the whole module. A name designates only one value at a time: the last statement executed wins. `if __name__ == "__main__":` distinguishes direct execution from import. `pip` installs libraries, a virtual environment isolates a project's dependencies: not to be confused with `os.environ`, which gives access to the system's environment variables. Activating an environment places its programs at the head of `PATH`. `pyproject.toml` describes the project itself, beyond just the versions frozen by `requirements.txt`. |
| **Tools you can use** | `pip install`/`freeze`/`list`, `requirements.txt`, `python -m venv`, `importlib.util`, `pyflakes`, `os.environ` (reading/writing/deleting like a dict), `__init__.py` for a classic package, `pyproject.toml` and `pip install -e .` for modern packaging. |
