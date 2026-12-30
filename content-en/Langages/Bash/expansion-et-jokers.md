---
order: 8
---

# Expansion and Wildcards (Globbing)

Before running a command, Bash replaces certain patterns it contains with their actual value: [variables](/?c=langages&s=bash&p=variables) (`$name`), but also file patterns (*globbing*) and brace expansions. Understanding this step (invisible but systematic) explains why some commands behave differently depending on the quotes used.

## Globbing: `*`, `?`, `[]`

```bash
ls *.txt          # every file ending in .txt
ls file?.txt      # file1.txt, fileA.txt... ('?' = exactly 1 character, any one)
ls file[123].txt  # file1.txt, file2.txt, or file3.txt only
ls file[a-z].txt  # a single lowercase letter at this position
```

| Pattern | Means |
|---|---|
| `*` | Any sequence of characters (including empty) |
| `?` | Exactly one character, any one |
| `[abc]` | A single character among `a`, `b`, or `c` |
| `[a-z]` | A single character within this range |
| `[^abc]` | A single character that's neither `a`, `b`, nor `c` |

> **Note:** this is **not** a [regex](/?c=domain-specific-languages-dsl&p=regex): globbing is simpler, specific to how the shell itself interprets file names, even before the command is launched.

## Hidden files: `*` leaves them out

A [hidden file](/?c=langages&s=bash&p=commandes-de-base) has a name starting with a dot. The `*` wildcard **never** matches such a name: the dot must be written in the pattern.

```bash
mkdir d                      # creates a test folder
touch d/.gitconfig d/notes   # creates a hidden file and a visible file in it
echo d/*                     # d/notes: the hidden file is missing
echo d/.*                    # d/.gitconfig: the dot is written in the pattern
```

A command receiving `folder/*` (copy, delete, send) therefore forgets hidden files, without error or warning.

`.` designates the folder itself and `..` its parent folder. `shopt` is the Bash command that enables (`-s`) or disables (`-u`) an option of its behavior ([The Shopt Builtin](https://www.gnu.org/software/bash/manual/html_node/The-Shopt-Builtin.html)).

| `shopt` option | Effect |
|---|---|
| `dotglob` | `*` also takes hidden files (never `.` or `..`) |
| `globskipdots` enabled (starting setting) | `.*` never designates `.` or `..` |
| `globskipdots` disabled, or absent (older Bash) | `.*` also designates `.` and `..` |

In the last case, a command that goes down into subfolders and receives `.*` (`chmod -R`, which changes the permissions of a whole content) also acts on the parent folder.

## Watch out: what happens if no file matches?

```bash
echo *.xyz
# if no .xyz file exists, Bash literally displays "*.xyz" (the pattern isn't replaced)
```

This is a classic source of bugs: a script that assumes `*.xyz` always refers to a list of actual files can receive the raw text `*.xyz` as its only "file name" if the folder contains nothing of the sort.

## Brace expansion

Generates several strings from a single pattern, **before** any search for actual files on disk:

```bash
echo file{1,2,3}.txt
# file1.txt file2.txt file3.txt

mkdir -p project/{src,tests,docs}
# creates all three folders in a single command

echo {1..5}
# 1 2 3 4 5

echo {a..e}
# a b c d e
```

The text stuck before the braces is repeated in front of each element, and an element can be empty. A long beginning of path is thus written only once.

```bash
LFS=/mnt/lfs                    # variable containing a path beginning
echo "$LFS"{,/boot,/usr/src}    # /mnt/lfs /mnt/lfs/boot /mnt/lfs/usr/src
```

The first element, before the first comma, is empty: it gives `/mnt/lfs` alone. The quotes surround the variable, not the braces: between quotes, braces are no longer expanded.

> **Note:** unlike globbing, brace expansion doesn't depend on any existing file: `file{1,2,3}.txt` always generates these three strings, whether the matching files exist or not.

## Tilde expansion (`~`)

The tilde designates the user's **home folder**, the one containing their files. Its path is also stored in the `HOME` variable.

```bash
cd ~           # equivalent to cd $HOME
cd ~/projects  # equivalent to cd $HOME/projects
```

## Preventing expansion: quotes

```bash
echo *.txt       # replaced with the actual list of .txt files
echo "*.txt"     # literally displays *.txt -> double quotes disable globbing
echo '*.txt'     # same result, single quotes are even stricter (also disable $variable)
```

See also [Variables](/?c=langages&s=bash&p=variables) for the single/double quote distinction regarding the interpretation of `$variable`.

## The Backslash `\`: an Escape Character

Outside quotes, the backslash `\` removes the special meaning of the character that follows it: `\*` means a real star, `\ ` a real space in a file name. Bash then consumes the backslash itself, which disappears from the command ([Escape Character](https://www.gnu.org/software/bash/manual/html_node/Escape-Character.html)).

This is a common trap with **Git Bash**, the Bash installed on Windows with [Git for Windows](https://gitforwindows.org/): Windows paths precisely use `\` as the folder separator.

```bash
# opens a nonexistent folder in VS Code: Bash received C:Usersjohnproject
code C:\Users\john\project
# double quotes: backslashes in front of a letter are kept
code "C:\Users\john\project"
# single quotes: everything is kept as is
code 'C:\Users\john\project'
# forward slashes: accepted by most Windows programs
code C:/Users/john/project
```

The `code` command opens the VS Code editor from the terminal (see [the code editor](/?c=fondamentaux&s=bases-de-l-informatique&p=editeur-de-code-et-ide)).

| Written as | What the program receives |
|---|---|
| `C:\Users\john\project` (no quotes) | `C:Usersjohnproject` |
| `"C:\Users\john\project"` | `C:\Users\john\project` |
| `'C:\Users\john\project'` | `C:\Users\john\project` |
| `"\\server\share"` (network share) | `\server\share`: one backslash lost |
| `'\\server\share'` | `\\server\share` |

Inside double quotes, the backslash keeps a special meaning in front of `\`, `$`, `` ` `` and `"` ([Double Quotes](https://www.gnu.org/software/bash/manual/html_node/Double-Quotes.html)): this is why the double backslash of a Windows network share (`\\server`) loses one of its two characters there.

> **Pitfall:** pasting a path copied from Windows Explorer into Git Bash without quotes: the error does not mention the missing backslashes, only a folder that cannot be found or, worse, a different folder than intended.
>
> **Best practice:** wrap a Windows path in single quotes, or replace its `\` with `/`.

## `$HOME` without quotes: one argument too many

An **argument** is each of the words a command receives. Bash splits at spaces the value of a variable written without [quotes](/?c=langages&s=bash&p=variables): if `HOME` is `/tmp/my folder`, `$HOME` becomes two arguments.

The [`env`](/?c=langages&s=bash&p=environnement-propre-d-un-shell) command launches a program with extra variables: it reads the `NAME=value` pairs, then takes the first remaining word as the program to run.

```bash
# printenv prints the value of a variable passed to a program
env HOME=$HOME printenv HOME     # error: env looks for a program named "folder"
env HOME="$HOME" printenv HOME   # /tmp/my folder
```

To try a script in this case without touching your real `HOME`, place the assignment before the command: it applies to this launch only.

```bash
mkdir "/tmp/my folder"           # test folder whose name contains a space
HOME="/tmp/my folder" ./script   # ./script (your script) sees this HOME, not the real one
echo "$HOME"                     # the terminal's HOME has not changed
```

When the value comes from outside, this splitting lets it add arguments to the command, or even **options** (words starting with `-` that change its behavior). This flaw is called **argument injection**, referenced [CWE-88](https://cwe.mitre.org/data/definitions/88.html) in the public catalogue of software weakness types. It is a cousin of [command injections](/?c=securite&s=cybersecurite&p=injections-au-dela-du-sql).

```bash
printf 'y\n' > z    # creates a file z containing the line "y"
data="z -n"         # value received from outside
cat $data           # cat receives z and the -n option: the line comes out numbered
cat "$data"         # a single argument: error, no file is named "z -n"
```

Quotes are not enough if the whole value starts with `-`: the program reads it as an option. The word `--`, recognized by most commands, announces the end of options.

```bash
printf 'x\n' > ./-n   # creates a file named -n, containing "x"
file=-n
cat "$file"           # -n is read as an option: the file is not printed
cat -- "$file"        # x
```

## Pitfalls

`sudo` runs a command with administrator rights ([`sudo` documentation](https://www.sudo.ws/docs/man/sudo.man/)). In `sudo A || B`, it only acts on `A`: Bash cuts the line at [`||`](/?c=langages&s=bash&p=redirections-et-pipes) before launching anything. `B` only runs if `A` fails (or if `sudo` itself fails, for example on a refused password), and without administrator rights.

The following test replaces `sudo` with `env`, split the same way and usable without a password.

```bash
# false always fails; WHO exists only for what env launches
env WHO=admin false || printenv WHO           # prints nothing: the fallback has no WHO
env WHO=admin sh -c 'false || printenv WHO'   # admin: the whole list is under env
```

`sh -c '...'` launches a second [shell](/?c=langages&s=bash&p=architecture-dun-shell) that runs the text between quotes: `sudo sh -c 'A || B'` gives the rights to both commands.

| Pitfall | Consequence |
|---|---|
| A pattern that matches no file | It is passed to the command as is, without error or warning |
| `folder/*` to copy, delete or send | Hidden files are left aside, without message |
| `.*` with a Bash without `globskipdots` | `.` and `..` are designated too |
| `{1..$n}` to count up to `n` | Braces are processed before variables: Bash produces `{1..3}` if `n` is 3 |
| A Windows path without quotes | All its `\` disappear |
| `$HOME` or another variable without quotes | A value with a space becomes several arguments (CWE-88 if it comes from outside) |
| `sudo A \|\| B` | `B` runs without administrator rights |

## Best practices

| Best practice | Why |
|---|---|
| Surround with double quotes any variable that may contain a space or special character | Disables unwanted word splitting and globbing |
| Place `--` before an argument received from outside | It can no longer be read as an option |
| Think of hidden files before writing `folder/*` | `*` alone does not take them |
| Surround a Windows path with single quotes, or use `/` | Separators are kept |

## Key Takeaways

| Notion | To remember |
|---|---|
| Expansion | Before running a command, Bash replaces variables, file patterns (globbing) and braces: an invisible but systematic step |
| `*`, `?`, `[abc]` | Globbing: depends on the files actually present; `*` ignores names starting with a dot |
| `{1,2,3}`, `{1..5}` | Braces: depend on no file |
| `~` | Home folder |
| Quotes and `\` | Prevent expansion |
