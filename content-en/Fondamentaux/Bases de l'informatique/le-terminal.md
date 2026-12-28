---
order: 2
---

# The Terminal: Entering Commands

The previous chapter explains that [code is a list of instructions](/?c=bases-de-l-informatique&p=code-programmes-et-fichiers), but how do you actually give a command to a computer without clicking on an icon? That’s the role of the terminal.

## Two Ways to Control a Computer

| | Graphical User Interface (GUI) | Command Line Interface (CLI) |
|---|---|---|
| How to issue a command | By clicking on icons, buttons, or menus | By typing a text command |
| Practical example | Drag a file to the trash | Type a command to delete that file |
| Main advantage | Immediately visual; nothing to memorize | Precise, repeatable, automatable (execute the same instruction 100 times in a single run) |

**GUI** (*Graphical User Interface*) and **CLI** (*Command-Line Interface*) are the two abbreviations you’ll see everywhere to refer to these two worlds. This site focuses primarily on the latter.

> **Pitfall:** assuming that deletion via the command line goes through a recycle bin, as it does in a GUI. Most delete commands are **permanent** and immediate, with no recovery option.
>
> **Best practice:** Before entering a command that modifies or deletes something, double-check exactly what it targets: there’s no “undo” button afterward.

## The terminal and the shell: two different things

Two words come up all the time and are often confused:

- The **terminal** is the program that displays a text window: it receives what you type and displays the response it receives. It doesn't understand anything on its own.
- The **shell** is the program that receives this text from the terminal, interprets it, and actually executes it.

```text
You type: ls
      │
      ▼
Terminal (the window)     →  passes along the typed text
      │
      ▼
Shell (the interpreter)   →  understands "ls", asks the system for the list of files
      │
      ▼
Result displayed in the terminal
```

> **Analogy:** The terminal is the phone receiver; the shell is the person you’re talking to. The receiver doesn’t understand your request: it simply transmits your voice and sends the response back to you.

> **Learn more:** This site provides in-depth coverage of two widely used shells: [Bash](/?c=shells&s=bash&p=bash) (Linux/macOS) and [PowerShell](/?c=shells&s=powershell&p=powershell) (Windows), each with its own set of commands.

> **Pitfall:** Trying to “fix” a command that isn’t working by switching terminal applications. The appearance (colors, font, tabs) depends on the terminal; the available commands depend solely on the shell: changing one never changes the other.
>
> **Best practice:** When a command fails, first ask yourself, “Which shell is interpreting it, and does it recognize it?” before questioning the terminal itself.

## Open a terminal

| System | How to open it |
|---|---|
| Windows | Start menu → type "Terminal" or "PowerShell" → Enter |
| macOS | Spotlight (`Cmd + Espace`) → type "Terminal" → Enter |
| Linux | Depending on the desktop environment: often `Ctrl + Alt + T`, or in the applications menu |

Once opened, the terminal displays a line ending with a symbol (`>`, `$`, `%`...) followed by a blinking cursor: this is the **prompt**. It waits for you to type something; nothing runs until you press `Enter`.

> **Pitfall:** On Windows, confusing **the Command Prompt** ([`cmd.exe`](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/cmd), the original Windows shell) with **PowerShell**: the two look similar, but their commands and syntax differ significantly.
>
> **Best practice:** On a recent computer, use PowerShell (more comprehensive; see [dedicated chapter](/?c=shells&s=powershell&p=powershell)) instead of Command Prompt, unless there is a specific reason to use the latter.

## Anatomy of a Command

A **command** is the name of an instruction that the shell can execute. It may be followed by **arguments** (the object on which the command acts) and **options** (which change its behavior, usually preceded by `-` or `--`):

```text
ls -l /home
│  │  │
│  │  └── argument: the target folder
│  └───── option: shows details (size, date...)
└──────── command: lists the contents of a folder
```

The exact names of commands vary from one shell to another (`ls` in Bash becomes `Get-ChildItem` in PowerShell); this is the subject of the [Bash](/?c=shells&s=bash&p=bash) and [PowerShell](/?c=shells&s=powershell&p=powershell) chapters, not this one: here, only the general structure (command, options, arguments) matters.

> **Pitfall:** An option that seems harmless can disable a safety feature: an option such as “force” or “no confirmation” (often `-f` / `--force`) actually removes the “Are you sure?” prompt that a command would otherwise display.
>
> **Best practice:** If you’re unsure about the exact effect of an option in a command you’ve copied online, look it up (`--help`, documentation) before executing it, never after.

## On Linux: `tty`, console and `pts`

**`tty`** comes from *teletype*: a typewriter connected remotely, which printed the answers. The word stayed. For Linux, a **terminal** is a place where the system writes text and reads keys, with or without a window.

Each terminal has its file in the `/dev` folder, which holds the [devices seen as files](/?c=infrastructure-devops&s=systemes-d-exploitation&p=peripheriques-udev-et-debugfs) (writing to the file sends to the device).

| File | Which terminal |
|---|---|
| `/dev/tty0` | the **virtual console** currently displayed: an entirely textual screen, handled by the [kernel](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage) (the central program of the system), with the machine's screen and keyboard |
| `/dev/tty1`, `/dev/tty2`… | the first, the second virtual console, etc. |
| `/dev/ttyS0` | the first [serial port](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage#the-serial-port-and-its-frame) (S for *serial*): a socket that sends bits one by one |
| `/dev/pts/0`, `/dev/pts/1`… | a **pseudo-terminal**: that of a terminal window or a remote connection |
| `/dev/tty` | "my terminal": each program uses it to mean the one it is attached to |

A pseudo-terminal is a pair of linked ends. The window holds one, the shell receives the other (`/dev/pts/N`) and behaves there as in front of a real terminal ([`pts(4)`](https://man7.org/linux/man-pages/man4/pts.4.html)).

```text
terminal window      ◄──►  "master" end      │  /dev/pts/0  ◄──►  shell
                           (window side)     │  (program side)
```

The [`tty`](https://man7.org/linux/man-pages/man1/tty.1.html) command prints the file of the terminal you are typing from:

```bash
tty                          # prints for example /dev/pts/0
echo hello > /dev/pts/0      # ">" sends "hello" into this file: it is displayed
tty < /dev/null              # input taken from an empty file: prints "not a tty"
```

In the last line, `< /dev/null` replaces the keyboard with `/dev/null`, a file that is always empty. The message is `not a tty`: the command is not connected to a terminal, like a program run automatically, with nobody in front of it.

The kernel can also write its messages to a chosen terminal: the `console=ttyS0` setting, passed at its startup, sends them to the serial port ([the kernel command line](/?c=infrastructure-devops&s=systemes-d-exploitation&p=amorcer-un-systeme-linux#the-kernel-command-line)).

> **Pitfall:** confusing `/dev/tty` and `/dev/tty0`. The first is the terminal of the program that opens it, the second the console displayed on the machine's screen.
>
> **Best practice:** before writing to a `/dev/pts/N`, run `tty` in the target window to learn its number.

## Coloring Terminal Output (ANSI Escape Codes)

A program can display colored text (red for an error, green for success...). This isn't a shell feature: the program sends an **ANSI escape sequence**, a special string of characters the terminal recognizes and interprets as a formatting instruction rather than text to display as-is.

A sequence starts with the `ESC` character (written `\033` or `\x1b` depending on the language), followed by `[`, a numeric code, then `m`:

```text
\033[91mHello\033[0m
```

- `\033[91m`: starts bright red (code `91`); everything that follows is displayed in that color.
- `Hello`: displayed normally, but in the current color.
- `\033[0m`: resets, back to the terminal's default color.

| Code | Effect |
|---|---|
| `0` | Resets everything (color, bold...) |
| `31` / `91` | Red / bright red |
| `32` / `92` | Green / bright green |
| `33` / `93` | Yellow / bright yellow |
| `1` | Bold |

> **Pitfall:** forgetting the `0` reset code at the end of a sequence. Without it, the color "leaks" onto all the text the terminal displays afterward, well past the end of the program that emitted it.
>
> **Best practice:** always close a color opened with `\033[0m`, even right before the program exits.

The terminal is what interprets these sequences, never the shell or the programming language used: they can be concatenated directly into any displayed string, like ordinary characters.

---

## 📋 Summary

| | |
|---|---|
| **Key Points** | The **terminal** displays and transmits the text you type; the **shell** interprets and actually executes it. A **command** consists of a name, options (`-x`), and arguments. Nothing is executed before you press `Enter`. On Linux, each terminal is a file in `/dev` (`tty`, `ttyS0`, `pts/N`), which the `tty` command shows. |
| **Available tools** | The terminal already installed on your system (see table above): no additional installation is required to get started. |
| **Pitfalls to Avoid** | Confusing the terminal with the shell: Changing the terminal’s appearance never changes the available commands, which depend solely on the shell. Typing a copied command without knowing what it does, especially if it modifies or deletes files. |
| **Best Practices** | Read the output displayed after each command before entering another one. If you are unsure about the effect of a command you found online, look up what it does before executing it, rather than after. |
