---
order: 10
---

# Text Processing (grep, sed, awk...)

A large part of the [Unix terminal](/?c=shells&s=bash&p=scripts-et-shebang)'s power comes from a handful of tools specialized in text processing, designed to be combined with each other via [pipes](/?c=shells&s=bash&p=redirections-et-pipes). This chapter presents the ones used most often day to day.

## `grep`: searching text

```bash
# displays lines containing "error"
grep "error" file.log
# case-insensitive (-i): upper and lower case are not distinguished
grep -i "error" file.log
# inverted: displays lines that do NOT contain "error"
grep -v "error" file.log
# recursive search: the "." folder (the current one) and all its subfolders
grep -r "TODO" .
# also displays the line number
grep -n "error" file.log
# counts the number of matching lines, without displaying them
grep -c "error" file.log
# -E enables extended regex (see below)
grep -E "error|warning" file.log
# displays only the NAMES of files containing the pattern
grep -l "TODO" *.md
# displays nothing: only used to test for presence (see below)
grep -q "TODO" *.md
```

Like many Unix commands, these flags are initials of English words rather than arbitrary letters: `-i` = *ignore case*, `-v` = *invert*, `-r` = *recursive*, `-n` = *line number*, `-c` = *count*, `-E` = *extended (regex)*, `-l` = *files with matches (list)*, `-q` = *quiet*. A **regex** (*regular expression*) is a pattern that describes a family of texts (see [Regex](/?c=langages&s=domain-specific-languages-dsl&p=regex)). Once you know these words, remembering the flag comes naturally; this pattern comes up in most of the commands in this chapter and the next.

Flags combine, sometimes with interactions worth knowing: `grep -rln "pattern" *.md` stacks recursive + list of files + line number, but `-l` **overrides `-n`** (you can't display a line number when only file names are shown). The ignored flag triggers no warning.

### Searching for several patterns: `\|` or `-E`

`grep` uses **basic** regex (BRE, *Basic Regular Expressions*) by default, where alternation (the "or" between two patterns) must be escaped, that is preceded by a `\`. With `-E`, which enables **extended** regex (ERE, *Extended Regular Expressions*), it is written without `\`:

```bash
grep "error\|warning" file.log    # BRE: alternation is written \|
grep -E "error|warning" file.log  # ERE: more readable, preferred
```

An unescaped `|` with no `-E` is searched for **literally**: `grep "a|b"` looks for the string `a|b`, and so finds nothing most of the time, with no error or warning. This is a classic pitfall.

### `grep`'s return code

`grep` isn't just for displaying: its **exit code** answers the question "did you find something?".

| Code | Meaning |
|---|---|
| `0` | at least one match found |
| `1` | no match (this is **not** an error) |
| `2` | an actual error (unreadable file, invalid pattern) |

A script can therefore decide what to do next based on this result.

This code also allows chaining `grep` with `&&` or `||` (see [Redirections and Pipes](/?c=langages&s=bash&p=redirections-et-pipes)):

```bash
grep -rl "pattern" *.md || echo "not found"   # fallback message if nothing is found
grep -q "pattern" f.txt && process f.txt   # only processes the file if it contains the pattern
```

With `-q`, `grep` stops at the first match and displays nothing: this is the form to prefer when only the test result matters, especially on large files.

> This `1` return code explains a confusing behavior under `set -e` (a setting that stops a script at the first failing command): a `grep` that finds nothing makes an entire script fail. The usual workaround is `grep pattern file || true`.

> **`grep` vs. `pgrep`**: despite the similar name, these are two independent commands that don't search the same thing. `grep` searches for a pattern in **text** (a file, a command's output...). `pgrep` (*process grep*, see [Process Management](/?c=langages&s=bash&p=gestion-des-processus)) searches for a pattern in the **list of running processes** and returns PIDs (numbers that identify processes), not lines of text; `ps aux | grep pattern` and `pgrep pattern` actually answer roughly the same question, via two different routes.

## `sed`: search and replace

`sed` (*stream editor*) reads text **one line at a time** and applies one or more editing commands to each, never loading the whole file into memory. By default, it changes nothing on disk: it displays the result on [standard output](/?c=langages&s=bash&p=redirections-et-pipes) (the screen, unless redirected), line by line.

A `sed` command breaks down into two parts: an optional **address** (which lines to target) and a **command** to apply to them.

```bash
# no address -> the command applies to ALL lines
sed 's/old/new/' file.txt
# address "3" -> only line 3
sed '3s/old/new/' file.txt
# address "2,4" -> only lines 2 through 4
sed '2,4s/old/new/' file.txt
```

### Choosing lines by a pattern

An address can also be a pattern between slashes: the command applies to each line that contains it. The following examples use this test file.

```bash
# printf writes the text (\n: new line), and > saves it into config.txt
printf 'port=80\n# settings\nreport=yes\nhost=web # server\nPort=9\n' > config.txt
```

The `p` command (*print*) displays a line and `d` (*delete*) removes it from the output; `-n` disables automatic display (details below).

```bash
sed -n '/port/p' config.txt   # port=80 and report=yes: "port" is in "report"
sed '/#/d' config.txt         # removes "# settings" and also "host=web # server"
sed '/^#/d' config.txt        # ^ = start of line: removes only "# settings"
sed -n '/absent/p' config.txt # no output, no error, return code 0
```

| Address | Lines concerned |
|---|---|
| (none) | all |
| `3` | line 3 |
| `2,4` | lines 2 to 4 |
| `$` | the last line |
| `/port/` | those containing `port`, anywhere in the line |
| `/^#/` | those starting with `#` |

The pattern is a [regex](/?c=langages&s=domain-specific-languages-dsl&p=regex) and `^` an [anchor](/?c=langages&s=domain-specific-languages-dsl&p=regex#anchors) (a position marker, here the start of the line). Case matters: `/port/` does not take `Port=9`. A pattern without a match causes neither message nor failure: `sed` returns [return code](/?c=langages&s=bash&p=traitement-de-texte#grep-s-return-code) `0`.

### Replacing: the `s` command

The most used command is `s/pattern/replacement/` (`s` for *substitute*): it searches for `pattern` and replaces it with `replacement`. By default, only the **first** occurrence on each line changes; the `g` flag (*global*) also handles the following ones.

```bash
# replaces the 1st occurrence per line, displays the result
sed 's/old/new/' file.txt
# 'g' (global): replaces ALL occurrences on each line
sed 's/old/new/g' file.txt
# -i: modifies the file directly (in place), displays nothing
sed -i 's/old/new/g' file.txt
```

`-i` overwrites the file with no way back. Glued to a suffix, such as `-i.bak`, it first keeps a copy of the original under the file name followed by this suffix (`.bak` for *backup*).

```bash
printf 'port=80\n' > server.conf      # one-line test file
sed -i.bak 's/80/8080/' server.conf   # server.conf is modified
cat server.conf                       # port=8080
cat server.conf.bak                   # port=80: the original
```

| Writing | Effect |
|---|---|
| `sed 's/a/b/' f` | displays the result, `f` stays intact |
| `sed -i 's/a/b/' f` | modifies `f`, without copy |
| `sed -i.bak 's/a/b/' f` | copies `f` to `f.bak`, then modifies `f` |
| `sed -i .bak 's/a/b/' f` (with a space) | error with GNU `sed` (the common `sed` on Linux): `.bak` is read as the command |

A second run with `-i.bak` replaces the copy: `server.conf.bak` then contains the already modified version, and the original is lost.

### Another separator when the text contains `/`

The character placed after `s` serves as separator: `#` avoids escaping each `/` of a path with a `\` (backslash, which removes the special role of the following character).

```bash
# with /, each slash of the path must be escaped
echo /usr/bin/env | sed 's/\/usr\/bin/\/bin/'   # /bin/env
# with #, the path is written as is
echo /usr/bin/env | sed 's#/usr/bin#/bin#'      # /bin/env
# in an address, the first separator is announced by \
echo /usr/bin/env | sed -n '\#/usr/#p'          # /usr/bin/env
```

The chosen separator must be absent from the text, or escaped: for a text containing `#`, take for example `,`.

### Displaying or deleting: `p` and `d`

`-n` and `p` work as a pair to display only certain lines. `d` does the opposite: it removes lines from the output (the file stays intact without `-i`).

```bash
printf 'one\ntwo\nthree\n' > lines.txt   # three-line test file
sed -n '2p' lines.txt                    # two
sed '2d' lines.txt                       # one, three
sed '2p' lines.txt                       # one, two, two, three
sed -n '2d' lines.txt                    # nothing
```

| Command | Without `-n` | With `-n` |
|---|---|---|
| `2p` | line 2 comes out twice | line 2 alone |
| `2d` | everything but line 2 | nothing |

> **Note:** `sed '2,4p'` (without `-n`) displays each line once (default behavior), and lines 2 through 4 a second time because of the `p`.

### Adding, inserting, replacing a line: `a`, `i`, `c`

| Command | Effect on the targeted line |
|---|---|
| `a` (*append*) | adds the text **after** it |
| `i` (*insert*) | inserts the text **before** it |
| `c` (*change*) | **replaces** it with the text |

```bash
sed '2a text' lines.txt  # one, two, text, three
sed '2i text' lines.txt  # one, text, two, three
sed '2c text' lines.txt  # one, text, three
sed '1a text' lines.txt  # one, text, two, three: same output as 2i
```

`1a` and `2i` give the same result here, but `a` cannot put anything before the first line, nor `i` anything after the last. On a range, `c` replaces the whole with a single text: `sed '1,2c text'` displays `text`, then `three`.

The one-line writing is specific to GNU `sed`. The [POSIX](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/sed.html) standard, common to Unix-like systems, requires `a\`, a newline, then the text (likewise for `i` and `c`).

```bash
# a\ then the text on the next line, inside the same quotes
sed '2a\
text' lines.txt
```

### Reusing the matched text and groups

In the replacement, `&` designates all the text matched by the pattern; `\&` writes the `&` character itself.

```bash
sed 's/port/[&]/' config.txt   # port=80 becomes [port]=80
sed 's/port/[\&]/' config.txt  # port=80 becomes [&]=80
```

A [group](/?c=langages&s=domain-specific-languages-dsl&p=regex#groups) is a part of the pattern between parentheses, which the replacement recalls by its number: `\1` for the first, `\2` for the second.

```bash
# test file: a fruit name, colon, a quantity
printf 'apples:3 pears:5\napples:12\n' > fruits.txt
# [0-9]*: a sequence of digits; -E: parentheses form groups
sed -E 's/(apples):([0-9]*)/\2 \1/' fruits.txt
# 3 apples pears:5
# 12 apples
```

The `:` is part of the pattern but not of the replacement: it disappears. Without `g`, `pears:5` does not change, and this pattern only targets `apples`.

| Writing | Result |
|---|---|
| `sed -E 's/(apples):([0-9]*)/\2 \1/'` | groups written `( )` |
| `sed 's/\(apples\):\([0-9]*\)/\2 \1/'` | without `-E`, groups written `\( \)`: same result |
| `sed 's/(apples):([0-9]*)/\2 \1/'` | `(` is an ordinary character, no group: error `invalid reference \2`, code 1 |
| `sed -E 's/(apples)/\U\1/'` | `\U` (GNU `sed`) uppercases what follows: `APPLES:3 pears:5` |

### Protecting the pattern from the shell

The [shell](/?c=langages&s=bash&p=architecture-dun-shell) (the program that reads the command line) processes it before running `sed`. Without quotes, a `*` can be taken for a filename [wildcard](/?c=langages&s=bash&p=expansion-et-jokers): [Zsh](/?c=langages&s=zsh&p=zsh), another shell, then refuses `sed s/a*b/x/ file.txt` with `no matches found`.

**Single** quotes suit a fixed pattern. **Double** quotes let you insert a [variable](/?c=langages&s=bash&p=variables), whose value is then read as a piece of the `sed` command.

```bash
x=port                     # variable containing the searched pattern
sed -n "/$x/p" config.txt  # double quotes: searches port
sed -n '/$x/p' config.txt  # single quotes: searches the two characters $x
```

In a basic regex, `$` is only the end-of-line anchor at the end of the pattern: placed at the start, as in `$x`, it is an ordinary character.

| Value of `x` | Command | Result |
|---|---|---|
| empty | `sed "s/$x/N/"` | error `no previous regular expression` |
| `/tmp` | `sed "s/$x/N/"` | error ``unknown option to `s'``: the `/` break the command |
| `1.5` | `sed -n "/$x/p"` | also finds `105`: `.` matches any character |

Changing the separator settles the case of `/` (`s#$x#N#`), not that of other special characters. A fixed value is protected by escaping it (`1\.5`).

### `sed` or `grep`?

`sed -n '/pattern/p'` displays the same lines as `grep 'pattern'`, only longer.

| Need | Tool |
|---|---|
| Find the lines containing a pattern | `grep` |
| Know from the return code whether a pattern is present | `grep -q` (`sed` returns 0 even without a match) |
| Designate a line by its number | `sed` |
| Transform the text | `sed` |

## `awk`: processing text in columns

`awk` automatically splits each line into fields (`$1`, `$2`...), separated by default by spaces or tabs (the character of the Tab key):

```bash
echo "John Smith 25" | awk '{ print $1 }'        # John -> first field
echo "John Smith 25" | awk '{ print $3, $1 }'    # 25 John


# -F ',': splits fields at commas (CSV: a table written as text)
awk -F ',' '{ print $2 }' data.csv
```

`$0` refers to the whole line, `$NF` to the **last** field of the line (`NF` = *Number of Fields*):

```bash
awk '{ print $NF }' file.txt   # displays the last word of each line
```

## `cut`: extracting columns simply

More limited than `awk`, but enough for simple cases:

```bash
cut -d ',' -f 2 data.csv          # -d: separator, -f: number of the field to extract
cut -c 1-5 file.txt               # extracts characters 1 through 5 of each line
```

## `sort` and `uniq`: sorting and deduplicating

```bash
sort file.txt                  # alphabetical sort
# numeric sort (essential for numbers, otherwise sorted as strings)
sort -n numbers.txt
sort -r file.txt                 # descending sort
sort file.txt | uniq             # removes CONSECUTIVE duplicate lines only
sort file.txt | uniq -c          # counts the occurrences of each line
```

> **Note:** `uniq` only detects **adjacent** duplicates: that's why it's almost always combined with `sort` beforehand, which groups identical lines together.

## `wc`: counting

```bash
wc -l file.txt    # number of lines
wc -w file.txt    # number of words
wc -c file.txt    # number of bytes
```

## Decimal numbers and locale: the comma trap

The **locale** is the language and region setting of the session: the `LC_ALL` variable sets it for everything, `LC_NUMERIC` for numbers only (`LC_ALL`, if defined, wins over `LC_NUMERIC`). With a French locale (`fr_FR.UTF-8`), the decimal separator is the **comma**. Tools that respect the locale then write `3,14` and no longer accept `3.14`; the same script gives a different result depending on the machine.

| Command | `LC_ALL=C` | `LC_ALL=fr_FR.UTF-8` |
|---|---|---|
| `printf '%.2f\n' 3.14159` (Bash's `printf`) | `3.14` | `invalid number` error, then prints `3,00` |
| `printf '%.2f\n' 3,14159` | `invalid number` error, then `3.00` | `3,14` |
| `awk --use-lc-numeric 'BEGIN{printf "%.2f\n", 3.14159}'` (`gawk`) | `3.14` | `3,14` |
| `awk --use-lc-numeric '{print $2 + 1}' <<< 'a 3.5'` | `4.5` | `4` (reads `3`, ignores `.5`, no error) |

Measured with Bash 5 and `gawk` 5.4. `gawk` (the `awk` of the GNU project) ignores the locale by default (it writes `3.14` even in `fr_FR`): the `--use-lc-numeric` option makes it respect it. Other `awk` versions respect it without an option: check yours.

Consequence: a value written with a comma in a file (`0,500`) is refused or truncated by any reader that expects a point (JSON, a text data exchange format; English-style CSV; `strtod`, the C function that reads a number, in the `C` locale, the default neutral locale), and a calculation on a number with a point can stop at the point with no message.

```bash
# sets the locale for this command only: numbers written and read with a point
LC_ALL=C awk '{ s += $2 } END { printf "%.2f\n", s }' measures.txt
```

> **Pitfall:** exporting `LC_NUMERIC=C` is useless if `LC_ALL` is defined higher up (measured: `LC_NUMERIC=C LC_ALL=fr_FR.UTF-8 printf '%.2f\n' 3.14159` still fails). **Good practice:** in any script that produces or reads numbers for another program, put `LC_ALL=C` in front of the command concerned rather than depending on the machine's locale.

## Combining these tools

`access.log` is here the log of a web server: one line per request received, starting with the IP address (the number of the requesting machine); `404` signals a page not found.

```bash
grep "404" access.log | awk '{ print $1 }' | sort | uniq -c | sort -rn
# 1) keeps 404 error lines
# 2) extracts the IP address (1st field)
# 3) sorts to group identical IPs together
# 4) counts the occurrences of each IP
# 5) sorts by descending occurrence count -> the most frequent IPs first
```

## Pitfalls

| Pitfall | Consequence |
|---|---|
| A `\|` without backslash or `-E` in `grep` | Searched literally, with no error or warning |
| `uniq` without a prior `sort` | Only adjacent duplicates are detected |
| `grep -rln` | `-l` wins over `-n`, without warning |
| `grep` with no result under `set -e` | Code 1: the script stops |
| A decimal number with a French locale | Value refused or truncated (`awk`, `printf`) |
| `/port/` in `sed` | Also takes `report` |
| `sed -i` with a wrong command | The file is overwritten; `sed -ni '2p' f` leaves only line 2 in it |
| `-i.bak` run twice | The copy of the original is replaced |
| A variable in a `sed` pattern | Empty or with `/`: error; with `.`: other lines are taken |
| A `sed` pattern without quotes | The shell may interpret it before `sed` |

## Best practices

| Best practice | Why |
|---|---|
| Combine `sort` before `uniq` | Identical lines become adjacent |
| Use `grep -q` when only the test result matters (found or not) | Nothing to display, stops at the first match |
| Run `sed` without `-i` first, then with `-i.bak` | The result is reviewed and the original kept |
| Surround the pattern with single quotes | The shell does not modify it |
| Set `LC_ALL=C` for numbers meant for a program | The result no longer depends on the machine |

## Key Takeaways

| Tool | To remember |
|---|---|
| Together | `grep` searches, `sed` replaces, `awk` processes by columns: designed to be combined via pipes rather than used in isolation |
| `grep` | `-i`, `-v`, `-r`, `-E`; its return code says whether it found something |
| `sed` | An address (number or `/pattern/`) then a command: `s/.../.../`, `p`, `d`, `a`, `i`, `c` |
| `awk` | `awk '{ print $1 }'`: one field per `$1`, `$2`... |
| `cut` | Extracts fields or characters |
| `sort`, `uniq` | Sort and deduplicate |
| `wc` | Counts lines, words and bytes |
