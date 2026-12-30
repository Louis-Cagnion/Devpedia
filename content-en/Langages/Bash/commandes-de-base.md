---
order: 1
---

# Basic Commands

This chapter already assumes you know what a [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) and a [file path](/?c=fondamentaux&s=bases-de-l-informatique&p=arborescence-et-chemins) are: it covers the very first Bash commands used in a terminal, before writing a single script.

## Moving around: `cd` and `pwd`

```bash
pwd               # displays the current folder (Print Working Directory)
cd Documents      # moves into the "Documents" subfolder
cd ..             # moves up one level
cd -              # returns to the previous folder
```

> **Pitfall:** `cd` with no argument doesn't "do nothing": it takes you straight back to your home folder (`$HOME`), which surprises anyone expecting to stay put.
>
> **Best practice:** check your location with `pwd` after a `cd` with no argument, rather than assuming you stayed in the same place.

## Listing a folder: `ls`

A **hidden file** is an ordinary file whose name starts with a dot (`.env`, `.gitconfig`): `ls` does not show it unless asked.

```bash
ls     # lists the current folder's content, without hidden files
ls -a  # everything, including hidden ones and the two entries "." and ".."
ls -A  # all hidden ones, but without "." and ".."
ls -l             # shows details (permissions, size, date) rather than just names
```

`.` designates the folder itself and `..` its parent folder (the one containing it).

| Option | Effect |
|---|---|
| `-a` (*all*) | Also shows hidden files/folders, plus `.` and `..` |
| `-A` (*almost all*) | Shows hidden ones without `.` or `..`: the most readable list for everyday use |
| `-l` (*long*) | Detailed format (one line per file, with [permissions](/?c=langages&s=bash&p=permissions-et-fichiers#reading-permissions-with-ls-l) and size) |
| `-la` | `-l` and `-a` combined: the order of the letters doesn't matter |
| `-d` (*directory*) | Lists the folder itself, without entering it |

`ls -la` keeps the benefit of `.` and `..`: their line gives the permissions, owner and date of the folder itself and of its parent.

A hidden file is designated by its name, without any option. The dot is only a display convention, never a protection: permissions decide access.

```bash
ls -l .gitconfig  # prints the detailed line of this hidden file
```

### `-d`: the folder and not its content

Giving a folder to `ls` prints what it **contains**. `-d` asks for the line of the folder **itself**, for example to read its permissions.

```bash
ls -ld project  # permissions, owner and date of the "project" folder
ls -l project   # to compare: the lines of the files stored in "project"
ls -d gcc*      # names starting with "gcc", without listing the inside of folders
```

The star `*` stands for any sequence of characters (see [wildcards](/?c=langages&s=bash&p=expansion-et-jokers)). Without `-d`, `ls gcc*` would print the content of each folder found.

## Reading a file's content: `cat`

```bash
cat file.txt   # displays the entire file content in the terminal
cat a.txt b.txt   # displays a.txt then b.txt one after the other
```

This second use gives the command its name: `cat` abbreviates *concatenate*, "put end to end".

> **Note:** for a file too long to fit on one screen, see the chapter on text processing (`less`, `head`, `tail`); `cat` displays everything in one block, with no pagination.

> **Pitfall:** using `cat` on a binary file (an image, an executable) rather than a text file. The terminal tries to display bytes that aren't valid text, which can leave it visually corrupted (strange characters, colors that persist), with nothing actually broken.
>
> **Best practice:** only use `cat` on files known to be text. If the terminal stays inconsistently displayed after this kind of mistake, the `reset` command (or closing/reopening the terminal) puts it back in a clean state.

## Writing a small file: `echo` and `>`

`echo` prints the text it is given. The `>` sign sends this output into a file instead of the terminal (it is a [redirection](/?c=langages&s=bash&p=redirections-et-pipes#redirecting-output-to-a-file)): you thus create a file without opening a text editor.

```bash
echo 'Price: $5 *' > note.txt  # writes exactly this text into note.txt
cat note.txt                   # prints: Price: $5 *
```

The **shell** is the program that reads the typed line (here Bash). Between single quotes `'...'`, it interprets nothing: `$` and `*` remain plain characters. If `note.txt` already existed, it is **emptied before writing**: its old content is lost.

## Creating, copying, moving, deleting

These commands are covered together with the permission system, in the next chapter: [Permissions and File Manipulation](/?c=langages&s=bash&p=permissions-et-fichiers#basic-file-commands).

### `rmdir`: removing only an empty folder

`rmdir` (*remove directory*) removes an empty folder and **refuses** a folder that contains something, even a hidden file.

```bash
mkdir draft             # creates an empty folder
rmdir draft             # removes it, printing nothing
mkdir full              # creates a second folder
touch full/notes.txt    # creates an empty file in it
rmdir full              # refused: "Directory not empty", nothing is removed
```

It is safer than `rm -rf`, which removes a folder and all its content without confirmation. The difference matters especially when the name comes from a [variable](/?c=langages&s=bash&p=variables) (a value stored under a name): if it designates the wrong folder, `rmdir` destroys no file.

## Creating a shortcut: `ln -s`

A **symbolic link** is a small file that contains the path of another file or folder, like a shortcut. `ln` (*link*) creates it with the `-s` option. The target comes first, the link name next.

```bash
mkdir -p backups/jan backups/feb  # creates two folders (-p also creates "backups")
ln -s backups/jan latest          # creates the link "latest", which leads to backups/jan
ls -ld latest                     # the line ends with: latest -> backups/jan
```

Without `-s`, `ln` creates a **hard link**: a second name for the same content, impossible for a folder.

### Changing the target of a link to a folder

If the requested name is already a link to a folder, `ln` follows it and puts the new link **inside** that folder, with apparent success and no message.

```bash
ln -s backups/feb latest    # no message, but creates backups/jan/feb
readlink latest             # prints the link target: backups/jan, unchanged
rm backups/jan/feb          # removes the link created by mistake
ln -sfn backups/feb latest  # replaces the link itself
readlink latest             # prints: backups/feb
```

| `ln` option | Meaning | Effect |
|---|---|---|
| `-s` | *symbolic* | Creates a symbolic link |
| `-f` | *force* | Replaces a name that already exists |
| `-n` | *no-dereference*, do not follow | Treats a link to a folder like an ordinary file, without entering it |

`-f` alone is not enough: `ln -sf` still writes into `backups/jan`. And `-n` only concerns links: if `latest` is a real folder, the link is created inside it.

## Checking that files are intact: `md5sum -c`

A **fingerprint** is a string of characters computed from a file's content: if the content changes, the fingerprint changes. `md5sum` computes it with the MD5 method; `md5sum -c` (*check*) reads a fingerprint file back and checks each listed file.

```bash
md5sum a.txt b.txt > fingerprints.md5  # records each file's fingerprint
md5sum -c fingerprints.md5             # a.txt: OK, then b.txt: OK
echo 'addition' >> b.txt               # ">>" appends a line at the end of b.txt
md5sum -c fingerprints.md5             # a.txt: OK, then b.txt: FAILED
```

| Situation | What `md5sum -c` prints (wording depends on the system language) |
|---|---|
| Identical content | `OK` |
| Modified content | `FAILED`, then a final warning |
| Listed file but absent | `FAILED open or read` |

MD5 detects a damaged download, not a deliberate forgery: two different contents with the same fingerprint can be manufactured. When the author publishes a SHA-256 fingerprint (a safer method), use `sha256sum -c` (see [downloading and verifying a file](/?c=infrastructure-devops&s=docker&p=dockerfile#downloading-a-file-and-verifying-it)). Documentation: [`md5sum`](https://www.gnu.org/software/coreutils/manual/html_node/md5sum-invocation.html).

## Knowing which program answers: `command -v`

To launch a program, the shell looks for it in the folders of [the `PATH` variable](/?c=langages&s=bash&p=variables-denvironnement#path-how-the-shell-finds-a-command). `command -v NAME` prints the path of the first one found.

```bash
command -v ls               # prints for example: /usr/bin/ls
command -v missing-command  # prints nothing
command -v cd               # prints: cd (Bash builtin, no path)
```

When the name does not exist, the [exit code](/?c=langages&s=bash&p=scripts-et-shebang#exit-codes-exit) (the number that signals success or failure) is 1. For an alias (a command shortcut), its definition is printed. A use in a Makefile (the file describing how to build a program) is shown in [testing for a tool](/?c=langages&s=c&p=makefiles#testing-for-a-tool-or-a-library).

## Knowing the free space: `df -h`

`df` (*disk free*) prints the total, used and available space on disk. `-h` (*human-readable*) writes sizes with readable units (`G` for gigabytes, about billions of bytes). Several paths can be given at once.

```bash
df -h / /dev/shm  # one line per given path
```

```text
Filesystem      Size  Used Avail Use% Mounted on
/dev/nvme0n1p2  468G  344G  100G  78% /
tmpfs           7.5G  199M  7.3G   3% /dev/shm
```

Each line describes the **filesystem** (a storage space, for example part of the disk) that contains the path. The "Mounted on" column shows the folder through which it is reached. Two paths located on the same space give two identical lines.

## Understanding a `configure` failure: `config.log`

Many programs delivered as source code contain a script (a file of commands) named `configure`. It checks that the machine has the necessary tools before [compilation](/?c=langages&s=c&p=compilation) (turning the code into a program). It is produced by the [Autoconf](https://www.gnu.org/software/autoconf/) tool and records the details of its attempts in the `config.log` file, created in the current folder.

```bash
./configure                  # runs the checks; "./": the script in this folder
grep -n 'PATH:' config.log   # the folders where programs are searched
grep -n 'error' config.log   # the error lines, with their number
```

`grep` prints the lines containing a text (see [text processing](/?c=langages&s=bash&p=traitement-de-texte)), and `-n` adds their number.

| Search | What it lets you see |
|---|---|
| `PATH:` | A tool that is installed remains unfindable if its folder is missing from this list |
| `error` | The failure message; the lines before it show the attempt that failed |

## Getting help: `man` and `--help`

```bash
man ls            # opens the full manual for the ls command (q to quit)
ls --help         # shorter summary, directly in the terminal
```

### The manual is split into several sections

`man` doesn't just cover terminal commands: it's the manual for the whole system, split into **numbered sections**, each dedicated to a different category of topic.

| Section | Content |
|---|---|
| 1 | User commands (the ones typed in a terminal: `ls`, `cd`, `grep`...) |
| 2 | System calls (functions provided directly by the Linux kernel) |
| 3 | C language library functions (`printf`, `malloc`...) |
| 5 | File formats and conventions (e.g. the structure of `/etc/passwd`) |
| 7 | Miscellaneous: general conventions, protocols |
| 8 | System administration commands (usually reserved for root) |

This becomes concrete as soon as the same name exists in **several** sections at once: `printf` is both a terminal command (section 1) and a C language function (section 3, see the [dedicated C chapter](/?c=langages&s=c&p=fonctions-variadiques)), and these are two completely different manual pages:

```bash
man printf       # with no section given, opens the lowest one found: here, 1 (command)
man 3 printf     # forces opening section 3: the C function, not the command
```

To find out which sections a name exists in before choosing:

```bash
man -f printf     # lists every section where "printf" has a manual page
whatis printf     # equivalent, with a one-line description for each
```

### Pitfall: `man cd` doesn't work as expected

```bash
man cd
# No manual entry for cd
```

`cd` isn't a separate program on disk: it's a **built-in command** (*builtin*), executed directly by Bash itself rather than launched as a separate process (see [Running a Command: Builtin vs. External](/?c=langages&s=bash&p=architecture-dun-shell) for why `cd` has to work this way). `man` looks for a page dedicated to an executable: there isn't one for a builtin. The right command in this case is `help`:

```bash
help cd          # documentation for the cd builtin, provided by Bash itself
# alternative: every builtin is also documented there, in the "SHELL BUILTIN COMMANDS" section
man bash
```

## Remembering what the names mean

Command names often abbreviate an English word: knowing it helps remember them.

| Command | Original word | Meaning |
|---|---|---|
| `cd` | *change directory* | Change folder |
| `pwd` | *print working directory* | Print the current folder |
| `ls` | *list* | List |
| `cat` | *concatenate* | Put end to end |
| `echo` | *echo* | Repeat the received text |
| `rm` | *remove* | Remove |
| `rmdir` | *remove directory* | Remove a folder |
| `ln` | *link* | Create a link |
| `find` | *find* | Find (see [searching for files](/?c=langages&s=bash&p=permissions-et-fichiers)) |
| `man` | *manual* | Manual |
| `df` | *disk free* | Free space on the disk |

## Pitfalls

| Pitfall | Consequence |
|---|---|
| `cd` with no argument | Goes back to the home folder (`$HOME`) instead of doing nothing |
| `ls` without `-a` or `-A` | Hidden files stay invisible: the folder looks empty |
| `cat` on a binary file | Visually corrupted terminal |
| `>` to an existing file | Its content is replaced without warning |
| `ln -s` on a link to a folder, without `-n` | The new link is created inside that folder, without message |
| `man <name>` without section | Opens the first one found, not necessarily the right one (`printf`: command **and** C function) |
| `man cd` | Fails: a builtin has no dedicated page |
| Trusting MD5 against forgery | A forged file can have the same fingerprint |

## Best practices

| Practice | Why |
|---|---|
| Check your position with `pwd` before acting on a relative path (starting from the current folder) | Assuming it leads to acting in the wrong place |
| Run `ls` again with `-A` on a folder that looks incomplete | Hidden files appear |
| Keep `cat` for text files | Avoids messing up the display; `reset` restores it |
| Prefer `rmdir` to `rm -rf` for a folder supposed to be empty | No file can be destroyed |
| Replace a link with `ln -sfn`, then check with `readlink` | The new target is confirmed |
| Read `config.log` after a `configure` failure | It contains the details of the failed attempt |

## Key Takeaways

| Need | Command |
|---|---|
| Know where you are, change folder | `pwd`, `cd` |
| List | `ls`; `-l` details, `-a` or `-A` hidden, `-d` the folder itself |
| Read or write a small file | `cat file`, `echo 'text' > file` |
| Remove an empty folder | `rmdir` |
| Create or replace a shortcut | `ln -s`, `ln -sfn` |
| Check fingerprints | `md5sum -c` |
| Find the program run, the free space | `command -v`, `df -h` |
| Get help | `man`, `--help`, `man -f` or `whatis`, `help` for a builtin |

Options (`-l`, `-a`) change a command's behavior without changing its name.
