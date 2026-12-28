---
order: 22
---

# UNIX Signals

A **signal** is an asynchronous notification sent to a process: unlike a regular function call, it can arrive at **any moment** during execution, interrupting the code currently running to execute a dedicated handler before resuming where the process left off. The operating system uses this mechanism to notify a process of an event (Ctrl-C pressed on the keyboard, a child [process](/?c=langages-de-programmation&s=c&p=processus) terminating), or to let one process notify another.

## Common Signals

| Signal | Usual Trigger | Default Behavior |
|---|---|---|
| `SIGINT` | Ctrl-C on the keyboard | Terminates the process |
| `SIGTERM` | Clean shutdown request (`kill <pid>`) | Terminates the process |
| `SIGKILL` | `kill -9 <pid>` | Terminates the process, **cannot be intercepted** |
| `SIGALRM` | Alarm programmed by `alarm()` expiring | Terminates the process |

| `SIGCHLD` | A child process terminates | Ignored by default |
| `SIGUSR1` / `SIGUSR2` | Sent manually by another process (`kill -SIGUSR1 <pid>`) | Terminates the process (but intended to be redefined) |

> **Note:** `SIGKILL` (and `SIGSTOP`) are the only two signals a process can never intercept or ignore: they guarantee that a process always remains stoppable from the outside, even if it tries to block every other signal.

## Intercepting a Signal with `signal()`

`signal()` replaces a signal's default behavior with a function (a **handler**), automatically called as soon as the signal arrives:

```c
#include <signal.h>
#include <stdio.h>
#include <unistd.h>

volatile sig_atomic_t recu = 0;

void handler(int sig)
{
    recu = 1;   // the handler does almost nothing: see "minimal handler" further below
}

int main(void)
{
    signal(SIGINT, handler);   // Ctrl-C no longer stops the program, calls handler() instead

    while (!recu) {
        pause();   // waits for a signal without consuming CPU
    }

    printf("Signal received, clean shutdown.\n");
    return 0;
}
```

Without `signal(SIGINT, handler)`, a Ctrl-C would have terminated the program immediately (the default behavior of `SIGINT`); with it, the program intercepts the signal and decides for itself what to do.

## Communicating Between Processes with a Signal (IPC)

`SIGUSR1`/`SIGUSR2` have no predefined meaning: a program can use them as a communication mechanism between processes (*IPC*, *Inter-Process Communication*), by establishing its own convention. Example: transmitting one bit at a time, `SIGUSR1` for `0`, `SIGUSR2` for `1`:

```c
// Sender side (knows the receiver's PID)
kill(pid_recepteur, bit ? SIGUSR2 : SIGUSR1);

// Receiver side: one handler for either possible bit
void handler(int sig)
{
    bit_recu = (sig == SIGUSR2) ? 1 : 0;
    // accumulate this bit into a byte being built...
}
```

Each transmitted character then requires 8 signals (one per bit), the receiver reconstructing the byte as it goes. This is slower than a classic [file descriptor](/?c=langages-de-programmation&s=c&p=appels-systeme-et-descripteurs), but works without any communication channel set up beforehand, only the recipient's PID is needed.

## `sigaction()`: an Enriched Handler with `siginfo_t`

`signal()` only provides a minimal handler, receiving just the signal number. `sigaction()` is a more complete alternative: with the `SA_SIGINFO` flag, the handler additionally receives a `siginfo_t` structure describing the signal's sender, notably its PID (`si_pid`):

```c
#include <signal.h>
#include <unistd.h>

void handler(int sig, siginfo_t *info, void *context)
{
    kill(info->si_pid, SIGUSR2);   // reply directly to the sender
}

int main(void)
{
    struct sigaction sa;

    sa.sa_sigaction = handler;   // enriched handler (instead of sa_handler)
    sa.sa_flags = SA_SIGINFO;    // enables receiving siginfo_t
    sigemptyset(&sa.sa_mask);    // no extra signal blocked while the handler runs

    sigaction(SIGUSR1, &sa, NULL);

    while (1)
        pause();
}
```

| | `signal()` | `sigaction()` |
|---|---|---|
| Handler | `void (*)(int)` (`sa_handler`) | `void (*)(int, siginfo_t *, void *)` (`sa_sigaction`) |
| Information received | Signal number only | + sender's PID (`info->si_pid`), and more |
| Activation | Immediate | Requires `sa_flags = SA_SIGINFO` |

Useful whenever a handler must react differently depending on the sender, for example replying directly to it (`kill(info->si_pid, ...)`) without any channel having transmitted its PID other than the signal itself.

> Full details on `siginfo_t` fields (`si_code`, `si_status`...): [`man sigaction`](https://man7.org/linux/man-pages/man2/sigaction.2.html).

## Writing a Safe Handler

A handler executes by interrupting the program's normal code, potentially **right in the middle** of another function (including a standard library function): it therefore cannot behave like an ordinary function.

> **Pitfall:** calling a function that is not **async-signal-safe** inside a handler, such as `printf()`. If the signal arrives while the program is already in the middle of a call to `printf()` (its internal buffer being modified), a second call to `printf()` from the handler corrupts that shared internal state, a bug that only appears rarely and non-reproducibly.
>
> **Best practice:** a handler should stay minimal: modify a variable of type `sig_atomic_t` (the only type whose read/write is guaranteed atomic in the face of an interruption) and nothing more. The program reads this variable **outside** the handler, in its main loop, to react to the signal safely.

`volatile sig_atomic_t` combines two guarantees needed here: `sig_atomic_t` ensures the variable is read and written in a single indivisible operation (never half modified); `volatile` prevents the compiler from optimizing its read by wrongly assuming it can only change within the program's normal flow.

## Waking yourself up: `alarm()` and `SIGALRM`

`alarm(n)` asks the kernel (the core of the operating system) to send `SIGALRM` to the calling process in `n` seconds, without blocking the program ([`alarm`](https://man7.org/linux/man-pages/man2/alarm.2.html)). Without a handler, this signal **kills** the process; `sigaction()` replaces that death with a function call.

| Rule of `alarm()` | Consequence |
|---|---|
| A single pending alarm per process | A new call replaces the previous one and returns the seconds it had left |
| `alarm(0)` | Cancels the pending alarm |
| `fork()` | The child does not inherit the alarm |
| `execve()` | The alarm stays programmed |

The following program waits with `pause()`, a **blocking** call (it returns only when an event occurs, here a signal):

```c
#include <errno.h>
#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>

static volatile sig_atomic_t g_rang = 0;         // becomes 1 when the alarm has rung

static void on_alarm(int sig)
{
    (void)sig;                                   // signal number not used
    g_rang = 1;                                  // only action: record the arrival
}

int main(int argc, char **argv)
{
    struct sigaction sa;                         // behavior wanted for the signal
    int              result;                     // what pause() will return

    (void)argv;                                  // only the presence of an argument matters
    memset(&sa, 0, sizeof sa);                   // set all fields to zero
    sa.sa_handler = on_alarm;                    // function that replaces death
    sigemptyset(&sa.sa_mask);                    // block no other signal
    if (argc == 1)                               // with an argument: install nothing
        sigaction(SIGALRM, &sa, NULL);           // install the function for SIGALRM
    alarm(1);                                    // SIGALRM in 1 second
    result = pause();                            // blocking call: waits for a signal
    printf("pause() returns %d, EINTR: %s, alarm: %d\n",
           result,                               // -1 after a handler
           errno == EINTR ? "yes" : "no",        // cause of the failure
           (int)g_rang);                         // 1 if the function ran
    return 0;
}
```

| Launch | Observed result |
|---|---|
| `./wakeup` | `pause() returns -1, EINTR: yes, alarm: 1` |
| `./wakeup default` | The process dies before the `printf`; the shell gives code 142 (128 + 14, the number of `SIGALRM`) |

A blocking call interrupted by a handler returns `-1` and puts `EINTR` (*interrupted*) in [`errno`](/?c=langages&s=c&p=appels-systeme-et-descripteurs#report-an-error-errno), the variable that gives the cause of a failure. This is what makes it possible to bound a wait. The `SA_RESTART` flag of `sa_flags`, on the contrary, makes the kernel restart some calls: see [interrupted system call (EINTR)](/?c=langages&s=c&p=appel-systeme-interrompu-eintr). Application to a child process that takes too long: [bounding a child's lifetime](/?c=langages&s=c&p=processus#bounding-a-child-s-lifetime-with-alarm).

## Pitfalls

| Pitfall | Why | Remedy |
|---|---|---|
| Calling a function that is not async-signal-safe (such as `printf()`) in a handler | The internal state it was modifying may be corrupted | Raise a `sig_atomic_t` variable and act outside the handler |
| Believing that `SIGKILL` or `SIGSTOP` can be intercepted | The kernel forbids it | Do the cleanup on `SIGTERM` |
| Programming a second alarm without knowing it | It replaces the first | One alarm at a time |

## Best practices

| Best practice | Why |
|---|---|
| Keep a handler minimal (modify a single `sig_atomic_t` variable) | The only safe write in the face of an interruption |
| Handle the signal in the main loop, never in the handler | All functions are usable there |
| Prefer `sigaction()` to `signal()` | Restarting interrupted calls is chosen explicitly |

## Key Takeaways

| | |
|---|---|
| **Key takeaways** | A signal interrupts a process at any moment to execute a handler, unlike a regular function call. `SIGUSR1`/`SIGUSR2` have no predefined meaning and can serve as a communication channel between processes. `alarm()` programs a `SIGALRM`, which kills the process without a handler; with a handler, the blocking call returns `-1` and `EINTR` (without `SA_RESTART`). |
| **Tools you can use** | `signal()` to intercept a signal, `sigaction()` for an enriched handler (access to the sender's PID via `siginfo_t`), `kill()` to send one, `alarm()` to wake yourself up, `volatile sig_atomic_t` to communicate between a handler and the rest of the program. |
