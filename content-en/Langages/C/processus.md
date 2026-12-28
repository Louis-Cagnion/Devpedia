---
order: 18
---

# Process Management

A **process** is an instance of a running program, with its own memory space, isolated from that of other processes. In C, the POSIX standard library (`unistd.h`, `sys/wait.h`) allows you to create new processes, launch other programs, and wait for them to finish. The **POSIX** standard is introduced in the [Writing and Running a Bash Script](/?c=shells&s=bash&p=scripts-et-shebang) chapter of [Bash](/?c=shells&s=bash&p=bash).

> **Note:** `fork()`, `execve()` (used by `execlp()` and other functions in the `exec` family), and `wait()` / `waitpid()` are **system calls**: see the chapter on system calls and file descriptors for what this means in practice (switching to kernel mode, error handling via `errno`).

## `fork()` : duplicate the current process

`fork()` creates a nearly identical copy of the calling process. After the call, **two** processes exist, and both continue execution immediately after the `fork()`: the only difference is the return value:

```c
#include <unistd.h>
#include <stdio.h>

int main(void)
{
    pid_t pid = fork();

    if (pid < 0) {
        printf("Error: fork failed\n");
    } else if (pid == 0) {
        printf("I am the child, my PID is %d\n", getpid());
    } else {
        printf("I am the parent, my child's PID is %d\n", pid);
    }

    return 0;
}
```

| Return Value | In which process? | Meaning |
|---|---|---|
| `< 0` | Parent only | The `fork()` failed; no child was created |
| `0` | The child | Always receives `0` |
| `> 0` | The parent | Receives the PID (*process ID*) of the newly created child process |

> **Note:** `pid_t` is the type used for process identifiers. `getpid()` returns the PID of the current process, and `getppid()` returns the PID of its parent.

## Replace the currently running program: the `exec` family

`fork()` duplicates the current process but does not change the program being executed. To launch **another** program in the child process, you use a function from the `exec` family (e.g., `execve`, `execlp`): it completely replaces the code of the current process with that of a new program:

```c
#include <unistd.h>

int main(void)
{
    pid_t pid = fork();

    if (pid == 0) {
        execlp("ls", "ls", "-l", NULL); // replaces the child process with the "ls" program
        printf("This line never executes if execlp succeeds\n");
    }

    return 0;
}
```

> **Note:** If `execlp()` succeeds, it never "returns": the child process's code is completely overwritten, so the next line is only reached if `execlp()` itself fails.

## Waiting for a Child to Finish: `wait()` / `waitpid()`

Without synchronization, the parent continues to run independently of the child. `wait()` blocks the parent until **one** of its children finishes.

`waitpid(pid, &status, 0)` does the same thing as `wait(&status)` (which waits for any child), but allows you to wait for a **specific** child (useful when a process has multiple children). The following example uses it:

```c
#include <signal.h>
#include <stdio.h>
#include <sys/wait.h>
#include <unistd.h>

// Waits for the given child and displays how it terminated.
static void wait_for(pid_t child)
{
    int status;                                  // end state, to decode with the macros

    if (waitpid(child, &status, 0) == -1)        // blocks until the child ends
        return;
    if (WIFEXITED(status))                       // ended by return or exit
        printf("exit code %d\n", WEXITSTATUS(status));
    else if (WIFSIGNALED(status))                // killed by a signal
        printf("killed by signal %d, shell code %d\n",
               WTERMSIG(status),                 // signal number
               128 + WTERMSIG(status));          // shell convention
}

int main(void)
{
    pid_t child = fork();                        // first child

    if (child == -1)                             // failure: no child created
        return 1;
    if (child == 0)
        _exit(42);                               // it chooses its exit code
    wait_for(child);                             // the parent decodes the status

    child = fork();                              // second child
    if (child == -1)
        return 1;
    if (child == 0) {
        pause();                                 // it waits for a signal
        _exit(0);                                // never reached here
    }
    kill(child, SIGTERM);                        // the parent kills it
    wait_for(child);                             // then decodes the status
    return 0;
}
```

Observed output:

```
exit code 42
killed by signal 15, shell code 143
```

`waitpid(child, &status, 0)` fills `status`, an integer that mixes several pieces of information: it is read only with **macros** (names that the compiler replaces with a computation) from `<sys/wait.h>`. Their initial `W` comes from *wait*.

| Macro | Meaning of the name | What it gives |
|---|---|---|
| `WIFEXITED(status)` | *wait, if exited* | True if the child terminated by `return` or `exit()` |
| `WEXITSTATUS(status)` | *wait, exit status* | Its exit code (0 to 255); read it only if `WIFEXITED` is true |
| `WIFSIGNALED(status)` | *wait, if signaled* | True if a [signal](/?c=langages&s=c&p=signaux-unix) killed it |
| `WTERMSIG(status)` | *wait, termination signal* | The number of that signal; read it only if `WIFSIGNALED` is true |

The shell sums up these two cases in a single number: the exit code, or `128 + signal` for a killed child (143 for `SIGTERM`, which is 15). A program that launches a command in place of the shell often adopts this convention.

> **Note:** A child process that has terminated but has never been "reclaimed" by a parent's `wait()` remains a **zombie process** in the system's process table until its parent calls `wait()` (or terminates itself).

### Bounding a child's lifetime with `alarm()`

The `timeout` command (see [temporary files, `trap` and `timeout`](/?c=langages&s=bash&p=fichiers-temporaires-trap-et-timeout)) stops a program that takes too long. A minimal version of it can be written: [`alarm()` and `SIGALRM`](/?c=langages&s=c&p=signaux-unix#waking-yourself-up-alarm-and-sigalrm) interrupt `waitpid()`, which returns `-1` with `errno` set to [`EINTR`](/?c=langages&s=c&p=appel-systeme-interrompu-eintr) ("interrupted by a signal").

```c
#include <errno.h>
#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

static void on_alarm(int sig)
{
    (void)sig;                                   // interrupting waitpid is enough
}

int main(void)
{
    struct sigaction sa;                         // behavior wanted for SIGALRM
    pid_t            child;                      // PID of the watched command
    int              status;                     // end state of the child

    memset(&sa, 0, sizeof sa);                   // set all fields to zero
    sa.sa_handler = on_alarm;                    // replaces the default death
    sigemptyset(&sa.sa_mask);                    // block no other signal
    sigaction(SIGALRM, &sa, NULL);               // no SA_RESTART: waitpid interrupted

    child = fork();                              // create the child
    if (child == -1)                             // never pass -1 to kill()
        return 1;
    if (child == 0) {
        execlp("sleep", "sleep", "5", NULL);     // command that is too long
        _exit(127);                              // reached only if execlp fails
    }
    alarm(1);                                    // budget: 1 second
    if (waitpid(child, &status, 0) == -1) {      // wait, or get interrupted
        if (errno != EINTR)                      // real error
            return 1;
        printf("time is up\n");
        kill(child, SIGKILL);                    // kill the child
        if (waitpid(child, &status, 0) == -1)    // reap it: no zombie
            return 1;
    }
    alarm(0);                                    // cancel the alarm still pending
    if (WIFSIGNALED(status))                     // killed by a signal
        return 128 + WTERMSIG(status);           // same code as the shell
    return WEXITSTATUS(status);                  // otherwise, the child's code
}
```

Run as is, it displays `time is up` and exits with code 137 (128 + 9, the number of `SIGKILL`). The system's `timeout` command chooses another convention: code 124 when the delay is exceeded.

See also [Threads](/?c=langages-de-programmation&s=c&p=threads), a lighter-weight alternative to `fork()` when tasks need to share the same memory.

## When the Parent Dies Before Its Children: Orphan Processes

An **orphan process** is a child whose parent terminated before it. Unlike a zombie, it **keeps running**: the system gives it a new parent (the system's first process, `init`, or a service process designated for this, such as `systemd`), which will reclaim it when it ends. Killing a program therefore does **not** kill the children it created with `fork()`.

Real case: a measurement script stopped, after 90 s, a program that computed with 4 children; the 4 children were still running 30 minutes later, keeping the processor busy and skewing every following measurement.

| Side | Means | Effect |
|---|---|---|
| Child | [`prctl(PR_SET_PDEATHSIG, SIGKILL)`](https://man7.org/linux/man-pages/man2/prctl.2.html), Linux only | The kernel sends the `SIGKILL` [signal](/?c=langages&s=c&p=signaux-unix) to the child as soon as its parent dies |
| Launcher | Start the program in its own **process group** (`setsid()`, see [a shell's job control](/?c=langages&s=bash&p=architecture-dun-shell#job-control-ctrl-z-fg-bg)), then [kill the whole group](#process-groups-reaching-the-grandchildren-too): `kill(-group, SIGKILL)` | The program and all its descendants receive the signal; in Python, see [the `subprocess` time budget](/?c=langages&s=python&p=sous-processus-et-flux-standard#running-several-programs-in-parallel-with-a-time-budget) |

Two children, one protected by `PR_SET_PDEATHSIG`, the other not; the parent exits after one second without waiting for them. Output of `./orphans; sleep 3` (the `sleep` gives the children time to write):

```c
#include <signal.h>
#include <stdio.h>
#include <sys/prctl.h>
#include <unistd.h>

static void child(int protected, pid_t parent)
{
    if (protected) {
        prctl(PR_SET_PDEATHSIG, SIGKILL);            /* killed when the parent dies */
        if (getppid() != parent)                     /* parent dead before the call? */
            _exit(0);
    }
    sleep(2);                                        /* the parent dies meanwhile */
    printf("%s child: still alive, parent %s\n",
           protected ? "protected" : "unprotected",
           getppid() == parent ? "unchanged" : "replaced");
    fflush(stdout);                                  /* _exit does not flush buffers */
    _exit(0);
}

int main(void)
{
    pid_t parent = getpid();

    for (int protected = 0; protected <= 1; protected++)
        if (fork() == 0)
            child(protected, parent);                /* the child never comes back here */
    sleep(1);
    printf("parent: exiting without waiting for my children\n");
    return 0;
}
```

```
parent: exiting without waiting for my children
unprotected child: still alive, parent replaced
```

The protected child was killed when the parent died and writes nothing; the other one keeps running, attached to a new parent. The `getppid() != parent` test covers the case where the parent dies between `fork()` and `prctl()`: the child would otherwise never be notified.

> **Pitfall:** a program that relaunches itself with `execv("/proc/self/exe", ...)` (the special path of its own executable, see [the `exec` family](/?c=langages&s=c&p=processus#replace-the-currently-running-program-the-exec-family)) then shows up under the name `exe` in `ps` or `pgrep`. Real case: an orphan renamed this way was first mistaken for one of the user's applications. Relaunch through the real path, obtained with `readlink("/proc/self/exe", ...)`.

## Process groups: reaching the grandchildren too

Every process belongs to a **process group**, identified by a number, the **PGID** (*process group ID*). A child **inherits** its parent's group and keeps it after `exec`. `kill()` sends to a single process or to a whole group depending on the sign of its first argument ([`kill`](https://man7.org/linux/man-pages/man2/kill.2.html)).

| Call | Effect |
|---|---|
| `getpgrp()` | Returns the PGID of the current process |
| `setpgid(0, 0)` | Places the current process in a new group, whose PGID is its own PID |
| `setpgid(pid, pid)` | The same thing, requested by the parent for its child `pid` |
| `kill(pid, sig)`, positive `pid` | Signal to the single process `pid` |
| `kill(-pgid, sig)` | Signal to **all** processes of group `pgid` |
| `kill(0, sig)` | Signal to the whole group of the caller, itself included |

Sending a signal to the child alone does not touch what that child created: the **grandchild** (the child's child) becomes an orphan and continues. The following program compares the two ways of sending.

```c
#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

int main(int argc, char **argv)
{
    int   grouped = argc > 1 && strcmp(argv[1], "group") == 0;   // "group" option
    pid_t child = fork();                        // create the child

    if (child == -1)                             // never pass -1 to kill()
        return 1;
    if (child == 0) {
        if (grouped)
            setpgid(0, 0);                       // the child opens its own group
        if (fork() == 0) {                       // create the grandchild
            sleep(2);                            // it works for 2 seconds
            printf("grandchild: still alive\n");
            return 0;
        }
        pause();                                 // the child waits to be killed
        _exit(0);
    }
    if (grouped)
        setpgid(child, child);                   // same request, parent side
    sleep(1);                                    // let the grandchild be born
    if (grouped)
        kill(-child, SIGKILL);                   // negative: the whole group
    else
        kill(child, SIGKILL);                    // positive: the child alone
    waitpid(child, NULL, 0);                     // reap the child
    sleep(2);                                    // give the grandchild time
    printf("parent: end\n");
    return 0;
}
```

| Launch | Observed output | Explanation |
|---|---|---|
| `./group` | `grandchild: still alive` then `parent: end` | Only the child received the signal |
| `./group group` | `parent: end` | The signal reached the whole group |

`setpgid()` is called on both sides because the execution order after `fork()` is unknown: this way the group exists before the `kill()`, whichever process runs first. If the child has already done `exec`, the parent's call fails (`EACCES`), with no consequence since the child did its own.

Changing group has a cost in a terminal: Ctrl-C sends `SIGINT` only to the **foreground** group (the one the terminal is currently serving). The child placed apart no longer receives it, and if it tries to read from the keyboard, it is suspended by `SIGTTIN` ([`setpgid`](https://man7.org/linux/man-pages/man2/setpgid.2.html)). The supervising program must therefore intercept `SIGINT` and pass it on to the group.

## Pitfalls

| Pitfall | Why | Remedy |
|---|---|---|
| Forgetting to call `wait()` on a terminated child | It stays "zombie" until the parent reclaims it or terminates | Always wait for your children |
| Believing that killing a program also kills its children | They become orphans and continue | `PR_SET_PDEATHSIG` or signal to the group |
| Reading `WEXITSTATUS` of a child killed by a signal | The value is meaningless | Test `WIFEXITED` and `WIFSIGNALED` first |
| Passing to `kill()` the `-1` of a failed `fork()` | `kill(-1, sig)` targets all processes you are allowed to signal | Test `fork()` before any `kill()` |
| Relying on `alarm()` for a very short delay on a loaded machine | If the alarm rings before entering `waitpid()`, the latter is no longer interrupted | Keep this case in mind; `timeout` already exists |

## Best practices

| Best practice | Why |
|---|---|
| Check the return value of `fork()` (`< 0` = failure) before branching into parent and child | A failure would be taken for the parent case |
| Reap a killed child with `waitpid()` | Avoids the zombie and gives its end state |
| Create a group for a command that may launch other programs | A single `kill()` reaches them all |

## Key Takeaways

| | |
|---|---|
| **Key takeaways** | `fork()` duplicates the current process (two processes continue after the call); `exec*()` replaces the current process's program; `wait()`/`waitpid()` wait for a child to terminate. A child whose parent dies becomes an orphan and keeps running. The end state is read with `WIFEXITED` or `WIFSIGNALED`; the shell encodes a signal as `128 + signal`. A child inherits its parent's group, and `kill(-pgid, sig)` reaches a whole group. |
| **Tools you can use** | `fork()`, `execlp()`/`execve()`, `wait()`/`waitpid()`, `WIFEXITED`/`WEXITSTATUS`, `WIFSIGNALED`/`WTERMSIG`, `alarm()`, `setpgid()`; `prctl(PR_SET_PDEATHSIG, SIGKILL)`, `setsid()` and `kill(-group, SIGKILL)` against orphans. |
