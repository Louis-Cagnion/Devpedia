---
order: 17
---

# Subprocesses and Redirecting Standard Streams

A Python program can launch ANOTHER program (the `subprocess` module) and change the destination of its own output (`sys.stdout`/`sys.stderr`). A **[process](/?c=langages&s=bash&p=gestion-des-processus)** is a running program; the one that a process launches is its **subprocess**, or **child**, and it is itself the **parent**.

Each process has three **standard streams**, channels through which text goes in and out:

| Stream | Name in Python | Role | By default |
|---|---|---|---|
| Standard input | `sys.stdin` | What the program reads | The keyboard |
| Standard output | `sys.stdout` | What the program displays (`print`) | The screen |
| Error output | `sys.stderr` | Error messages | The screen |

## Launching an external program: `subprocess`

[`subprocess.run()`](https://docs.python.org/3/library/subprocess.html) launches a program and waits for it to end: the call is **blocking**. The example uses `ls -la`, the Linux and macOS command that lists a folder.

```python
import subprocess  # the module that launches other programs

# capture_output: collects the output; text: gives it as text, not bytes
result = subprocess.run(["ls", "-la"], capture_output=True, text=True)  # BLOCKING
print(result.returncode)  # exit code: 0 = success, any other value = failure
print(result.stdout)      # what the program printed
```

`subprocess.Popen()` launches the program and returns immediately (**non-blocking**):

```python
import subprocess  # the module that launches other programs

process = subprocess.Popen(["ls", "-la"])  # starts without waiting
# ... do something else while "process" is running ...
process.poll()  # None if still running, otherwise the exit code
process.wait()  # waits for the end
```

| Function | Waits for the end? | Use |
|---|---|---|
| `subprocess.run()` | Yes | The usual case: one program, then what follows |
| `subprocess.Popen()` | No | Launching SEVERAL programs without waiting for each |

> **Pitfall:** a finished child whose parent has not read the exit code stays a **zombie**: it no longer runs, but its entry stays in the system's [process](/?c=langages&s=c&p=processus) list as long as the parent lives. Calling `.wait()` (or `.poll()` after the end) frees it.

### The list: one element per word

When a list is passed, each element becomes a word received by the launched program. A Python script finds them in its [`sys.argv`](/?c=langages&s=python&p=cli-avec-argparse), without the name of the interpreter (`python3`).

```python
# server.py
import sys  # gives access to the received words

print(sys.argv)  # displays the list of received words
```

A flag (`--port`) and its value are two words, hence two elements:

```python
import subprocess  # the module that launches other programs

# displays: ['server.py', '--port', '8001']
subprocess.run(["python3", "server.py", "--port", "8001"])
# displays: ['server.py', '--port 8001'] (a single word, space included)
subprocess.run(["python3", "server.py", "--port 8001"])
# str() converts a number to text
subprocess.run(["python3", "server.py", "--port", str(8002)])
```

| What is put in the list | Effect |
|---|---|
| `"--port", "8001"` | Two words: correct |
| `"--port 8001"` | A single word: a script using `argparse` with `--port` answers `unrecognized arguments: --port 8001` |
| `8001` (a number) | `TypeError: expected str, bytes or os.PathLike object, not int` |

To give a different value to each child, write one list per child (8001 for one, 8002 for the other).

### The command string and `shell=True`

A **[shell](/?c=langages&s=bash&p=architecture-dun-shell)** is the program that interprets the commands typed in a terminal. With `shell=True`, `subprocess` hands a string to a shell (on Linux, `/bin/sh`), and the shell, not Python, splits it into words.

```python
import subprocess  # the module that launches other programs

# the shell splits: ['server.py', '--port', '8001']
subprocess.run("python3 server.py --port 8001", shell=True)
# without shell=True, the WHOLE string is looked up as a program name:
# FileNotFoundError
subprocess.run("python3 server.py --port 8001")
```

A file name containing a space shows the difference:

```python
import subprocess  # the module that launches other programs

# the shell cuts in two: python3 cannot find the file "my"
subprocess.run("python3 my server.py", shell=True)
# the list keeps the whole name: the file "my server.py" is run
subprocess.run(["python3", "my server.py"])
```

| Form | Advantage | Drawback |
|---|---|---|
| List | Each value stays a single word | Longer to write |
| String with `shell=True` | Short; the shell's [pipes and redirections](/?c=langages&s=bash&p=redirections-et-pipes) | Splitting by the shell, possible injection |

A **pipe** (`|`) sends one program's output to another's input; a **redirection** (`>`) sends it to a file. **[Command injection](/?c=securite&s=cybersecurite&p=injections-au-dela-du-sql)** happens when a value coming from outside, placed in the string, is executed as a command: with `"echo " + value` and the value `a; echo INJECTED`, the shell launches two commands.

## `sys.executable`: the path of the running interpreter

`sys.executable` contains the full path of the **interpreter**, the program that executes the current Python code.

```python
import subprocess  # the module that launches other programs
import sys         # gives sys.executable

print(sys.executable)  # e.g. /usr/bin/python3 or C:\...\python.exe
# relaunches a script with the SAME interpreter ("other_script.py": your file)
subprocess.run([sys.executable, "other_script.py"])
```

> **Best practice:** use `sys.executable` rather than a hardcoded `"python"`: that name can designate another install (wrong version, wrong [virtual environment](/?c=langages&s=python&p=modules-et-environnements)) depending on the machine.

## Redirecting `sys.stdout`/`sys.stderr`: the "Tee" pattern

**Tee** here means duplicating a stream to two destinations, like the Unix command [`tee`](/?c=langages&s=bash&p=redirections-et-pipes) (or [its PowerShell equivalent](/?c=langages&s=powershell&p=redirections-et-pipes)). In Python, you replace `sys.stderr` with an object of a [class](/?c=langages&s=python&p=poo) that writes to two places.

```python
import sys  # gives sys.stderr

class DualStream:  # duplicates every write to two destinations
    def __init__(self, original, log_file):  # called when the object is created
        self.original = original  # the starting stream (the screen)
        self.log_file = log_file  # the log file

    def write(self, text):  # called by print to write
        self.original.write(text)  # always writes to the screen
        self.log_file.write(text)  # AND into the file

    def flush(self):  # empties the buffers (text waiting to be written)
        self.original.flush()
        self.log_file.flush()

# opens the log in append mode ("a"); with closes it at the end of the block
with open("execution.log", "a", encoding="utf-8") as log:
    dual_stream = DualStream(sys.stderr, log)  # builds the dual object
    sys.stderr = dual_stream  # replaces the error stream
    try:  # finally runs even if the block fails
        print("Error", file=sys.stderr)  # on screen AND in execution.log
    finally:
        sys.stderr = dual_stream.original  # restores the original stream
```

`sys.stdout`/`sys.stderr` are plain, replaceable objects: an object offering `.write()` and `.flush()` intercepts all the `print(..., file=sys.stderr)` of the program (and `print()` alone for `sys.stdout`).

> **Pitfall:** the replacement applies to the WHOLE program, library code included. Restoring the original object keeps it from persisting, for instance when the file is imported by another.
>
> **Pitfall:** a subprocess does not use this Python object: what it prints does not reach the log. And `subprocess.run(..., stderr=sys.stderr)` fails with `AttributeError`, because `DualStream` lacks the `fileno()` method that gives the stream's number to the system. To log a child, capture its output (`capture_output=True`) then write it.

## Running Several Programs in Parallel, with a Time Budget

To time an external program on many cases (a benchmark), two needs come back: **stopping** a case that exceeds its budget, and **running several at once**. A **thread** is a line of execution inside a program: several threads progress at the same time.

| Need | Tool |
|---|---|
| Stop a program that runs too long | `subprocess.run(..., timeout=seconds)`: past that, the program is killed and the `subprocess.TimeoutExpired` exception is raised |
| Run several programs at the same time | [`concurrent.futures.ThreadPoolExecutor`](https://docs.python.org/3/library/concurrent.futures.html): a group of threads that each run a function |
| Time | `time.perf_counter()`, a clock that never goes backwards |

**Threads** are enough here, even though Python runs only one thread of Python code at a time (the [GIL](https://docs.python.org/3/glossary.html#term-global-interpreter-lock), the interpreter's global lock): while the external program runs, the thread only waits, and waiting does not hold the GIL. For a computation done in Python itself, you would need processes (see [Parallelism](/?c=qualite-performance-et-outils&s=performance&p=parallelisme)).

```python
import subprocess  # runs the programs
import time        # times
from concurrent.futures import ThreadPoolExecutor  # the group of threads

def run_one(duration):
    """Runs `sleep duration` with a 1 s budget; returns (duration, real time, status)."""
    start = time.perf_counter()  # start time
    try:  # attempts the launch
        # sleep waits `duration` seconds; check=True: exception if the code is not 0
        subprocess.run(["sleep", str(duration)], timeout=1, check=True)
        status = "OK"
    except subprocess.TimeoutExpired:  # budget exceeded
        status = "TOO LONG"  # sleep was killed after one second
    return duration, time.perf_counter() - start, status

start = time.perf_counter()  # start of the whole set
with ThreadPoolExecutor(max_workers=4) as pool:  # 4 threads at most
    # map calls run_one once per value of the list
    for duration, elapsed, status in pool.map(run_one, [0.5, 2, 0.2, 0.8]):
        print(f"sleep {duration}: {elapsed:.1f} s {status}")  # .1f: one decimal
print(f"total: {time.perf_counter() - start:.1f} s")  # total duration
```

Measured output: the four commands run at the same time, the total is 1.0 s, and `pool.map` returns the results **in the order of the inputs**, whatever order the commands finish in:

```
sleep 0.5: 0.5 s OK
sleep 2: 1.0 s TOO LONG
sleep 0.2: 0.2 s OK
sleep 0.8: 0.8 s OK
total: 1.0 s
```

> **Pitfall:** when the timeout expires, `subprocess.run` only kills the program it started, **not the processes that program created itself**. For a program that starts subprocesses, you must group them (`start_new_session=True` with `subprocess.Popen`) and kill the whole group (`os.killpg`). On the C side, see [orphan processes](/?c=langages&s=c&p=processus#when-the-parent-dies-before-its-children-orphan-processes).

## Pitfalls

| Pitfall | Consequence | What to do |
|---|---|---|
| `Popen()` never waited on | A finished child stays a zombie as long as the parent lives | Call `.wait()` |
| Flag and value in the same element | The program receives a single word | One element per word |
| Number in the list | `TypeError` | `str()` |
| Command string without `shell=True` | `FileNotFoundError` | Pass a list |
| `shell=True` with an external value | Command injection; spaces that split names | Pass a list |
| `sys.stderr` replaced without restoring it | All code executed afterwards is affected | Restore with `try`/`finally` |
| Tee and subprocess | The child's output is missing from the log | Capture then write |
| `timeout` on a program that launches others | The grandchildren survive | Group them then `os.killpg` |

## Best practices

- Pass commands as a list.
- Use `sys.executable` rather than `"python"` to relaunch a script.
- Restore `sys.stdout`/`sys.stderr` after a Tee.
- Give a `timeout` to a program that may not finish.

## Key Takeaways

| Notion | To remember |
|---|---|
| `subprocess.run()` | Launches and waits; `.returncode`, `.stdout` |
| `subprocess.Popen()` | Launches without waiting; `.poll()`, `.wait()` |
| List or string | List: one element per word; string: split by the shell with `shell=True` |
| `sys.executable` | Path of the running interpreter |
| Tee pattern | A `write()`/`flush()` object assigned to `sys.stdout`/`sys.stderr` |
| Budget and parallelism | `timeout`, `subprocess.TimeoutExpired`, `ThreadPoolExecutor` |
