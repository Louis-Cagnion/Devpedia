---
order: 3
---

# Advanced Expansion and Wildcards

[Globbing](/?c=langages&s=bash&p=expansion-et-jokers) is the shell's replacement of a pattern such as `*.txt` by the matching file names. Basic patterns (`*`, `?`, `[abc]`) are written in zsh as in [Bash](/?c=langages&s=bash&p=bash). Zsh goes further, with patterns that filter by type, date or size.

## Enabling extended globbing

```bash
setopt EXTENDED_GLOB   # enables the additional pattern operators, including ^
```

An **option** is a shell setting that `setopt` enables (see [The Options System](/?c=langages&s=zsh&p=options-du-shell)). This one is not necessary for the whole chapter:

| Pattern | Requires `EXTENDED_GLOB`? |
|---|---|
| `**/` (subfolders) | No |
| Qualifiers in parentheses, `*(.)` | No |
| Negation `^` | Yes |

Without the option, `^` is an ordinary character: `ls ^*.txt` looks for names containing an actual `^`.

## `**/`: recursive search across subfolders

A **recursive** search goes down into subfolders, then into their subfolders, and so on.

```bash
ls **/*.txt
# every .txt file, in the current folder and at any depth
```

In [Bash](/?c=langages&s=bash&p=bash), you must first enable the option with `shopt -s globstar`; without it, `**` behaves like `*` there.

## Negation: excluding a pattern

```bash
setopt EXTENDED_GLOB
ls ^*.txt   # everything that does not end in .txt
ls *.^txt   # names with a dot whose end is not txt
```

| Name present | `^*.txt` | `*.^txt` |
|---|---|---|
| `notes.md` | taken | taken |
| `Makefile` (no dot) | taken | ignored |
| `a.txt` | ignored | ignored |

In [Bash](/?c=langages&s=bash&p=bash), the equivalent of `^*.txt` is `!(*.txt)`, after `shopt -s extglob`.

## Glob qualifiers: filtering by type or metadata

In parentheses after a pattern, a **qualifier** filters the results without going through a separate command like [`find`](/?c=langages&s=bash&p=permissions-et-fichiers). A **regular file** is an ordinary file (neither folder nor link); a **symbolic link** is a shortcut pointing to another path.

```bash
ls *(.)           # regular files only
ls -d *(/)        # folders only (-d: their name, not their content)
ls *(*)           # executable regular files only (programs)
ls *(.om[1])      # the most recently modified regular file
ls *.log(.m+7)    # .log files modified more than 7 days ago
ls *.log(.Lk+100) # .log files over 100 kilobytes
```

| Qualifier | Filters on... |
|---|---|
| `.` | Regular files only |
| `/` | Folders only |
| `*` | Executable regular files |
| `@` | Symbolic links |
| `m-N` / `m+N` | Modified less than / more than N days ago |
| `L-N` / `L+N` | Size smaller / larger than N bytes (`Lk`: in kilobytes) |
| `om[N]` | Sorts from newest to oldest, keeps the Nth |
| `D` | Includes hidden files |
| `N` | No result: the pattern disappears, with no error |

These qualifiers replace `find` for simple cases: `find . -type f -mtime -7` is written `**/*(.m-7)`. Difference: `find` also walks through hidden files, the pattern needs `D` in addition, `**/*(.Dm-7)`. See the [official pattern documentation](https://zsh.sourceforge.io/Doc/Release/Expansion.html).

## Hidden files: `*` leaves them aside

As in [Bash](/?c=langages&s=bash&p=expansion-et-jokers), `*` never matches a name starting with a dot (hidden file).

| Writing, for a folder `d` containing `.gitconfig` and `notes` | Names obtained |
|---|---|
| `d/*` | `d/notes` |
| `d/.*` | `d/.gitconfig` |
| `d/*(D)` | `d/.gitconfig` and `d/notes` |
| `d/*` after `setopt GLOB_DOTS` (an option valid for all patterns) | `d/.gitconfig` and `d/notes` |

No zsh pattern designates `.` (the folder itself) or `..` (the parent folder).

## When no file matches

Zsh reports an error instead of passing the pattern as is, as [Bash](/?c=langages&s=bash&p=bash) does.

```bash
echo *.zzz      # zsh: no matches found: *.zzz (echo is not run)
echo *.zzz(N)   # displays an empty line: the pattern disappeared
```

In a zsh [script](/?c=langages&s=bash&p=scripts-et-shebang), the error can stop the whole execution: this is the case with `echo` or a `for` loop on this pattern. With a separate program such as `ls`, only that line fails and the script continues.

## Combining extended globbing and quotes

Like in [Bash](/?c=langages&s=bash&p=bash), wrapping a pattern in quotes disables its interpretation (see [Variables](/?c=langages&s=bash&p=variables) for the single/double quote logic):

```bash
echo *(.)       # actual list of regular files
echo "*(.)"     # literally displays *(.)
```

## Pitfalls

| Pitfall | Consequence |
|---|---|
| Using `^` without `setopt EXTENDED_GLOB` | It is read as an ordinary character: the pattern does not find what you expect |
| Confusing `m` (date) and `L` (size) | `*.log(.Lm-7)` filters files under 7 megabytes, not under 7 days |
| Relying on `*` for hidden files | They stay aside, with no message |
| A pattern with no result in a script | Error: the command is not run, and the script may stop |

## Best practices

| Best practice | Why |
|---|---|
| Use a qualifier (`*(.m-7)`) rather than a `find` for a simple filter | No external command to launch |
| Write `setopt EXTENDED_GLOB` before any pattern with `^` | The pattern no longer depends on the user's setting |
| Add `N` when "no file" is a normal case | The script continues; then plan for an empty list |

## Key Takeaways

| Notion | To remember |
|---|---|
| Basic globbing | Same patterns as in [Bash](/?c=langages&s=bash&p=bash), but a pattern with no result is an error |
| `**/*.ext` | Recursive search, with no option to enable |
| `^pattern` | Negation, with `EXTENDED_GLOB` |
| `(.)`, `(/)`, `(*)`, `(m-N)` | Qualifiers: filter by type, execute permission, date |
| `*` and hidden files | Ignored, except with `(D)` or `GLOB_DOTS` |
