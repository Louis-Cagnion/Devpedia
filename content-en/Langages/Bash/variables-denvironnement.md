---
order: 4
---

# Environment Variables

An environment variable is a variable automatically passed on to the processes a shell launches; unlike a regular Bash variable, which stays local to the script that declares it, unless explicitly **exported**.

## Local variable vs. exported variable

```bash
NAME="John"          # regular shell variable: visible only in this script/session
export NAME          # from now on, passed to child processes (other scripts, commands...)

export EMAIL="john@example.com"  # declaration and export in a single line
```

```bash
# subscript.sh
echo "$NAME"    # displays "John" if NAME was exported by the calling script, empty otherwise
```

> **Note:** exporting only works one way: from parent to child. A subscript that modifies an exported variable can't propagate that change back to the script that launched it: each process has its own copy of the environment.

## Common environment variables

```bash
echo $PATH    # list of folders where the shell looks for executable commands
echo $HOME    # current user's home folder
echo $USER    # current user's name
echo $PWD     # current working folder
echo $SHELL   # path to the shell being used
```

## `$PATH`: how the shell finds a command

When you type `ls`, the shell looks for an executable named `ls` in each of the folders listed in `$PATH`, separated by `:`:

```bash
echo $PATH
# /usr/local/bin:/usr/bin:/bin

export PATH="$PATH:/my/scripts/folder"  # adds an extra folder to the search
```

> **Note:** order matters: the first folder in `$PATH` containing an executable with that name is the one used, which makes it possible, for instance, to have a custom version of a command take precedence over the system one.

## Shell configuration files

| File | Loaded when |
|---|---|
| `~/.bashrc` | Every new interactive (non-login) terminal |
| `~/.bash_profile` (or `~/.profile`) | On login (login shell) |
| `/etc/environment` | System-wide, for every user |

`~/.bashrc` is typically where `export PATH=...` lines, `alias`es, or custom variables meant to be available in every new terminal get added.

## `alias`: shortening frequent commands

```bash
alias ll="ls -la"
alias gs="git status"

ll   # equivalent to typing "ls -la"
```

An `alias` defined directly in the terminal doesn't survive closing the session: to have it available in every new terminal, it needs to be added to `~/.bashrc`.

## `source`: reloading a configuration file

After modifying `~/.bashrc`, `source` applies the changes in the current session, with no need to open a new terminal:

```bash
source ~/.bashrc
# equivalent, shorter:
. ~/.bashrc
```

## An exported variable only lives in its terminal

`export` passes a variable to the programs launched **from this shell**: not to another [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) opened beside it, which is another shell with its own environment. To check this, open two terminals:

```bash
# Terminal 1: exports a variable, then displays it between brackets
export MY_VAR=hello
echo "terminal 1: [$MY_VAR]"
```

```bash
# Terminal 2 (another window): the same variable does not exist here
echo "terminal 2: [$MY_VAR]"
```

```text
terminal 1: [hello]
terminal 2: []
```

For a variable to be present in every new terminal, it must be written in `~/.bashrc` (see above).

## An empty variable in an `rm -rf`

`rm -rf` deletes a folder and all its contents, with no trash and no confirmation. If the variable placed before the `/` is **empty** (never set, a typo in its name, a value not passed on), the shell replaces it with nothing: the command then targets the root of the system, `/`. Never run it to check that: `echo` shows what the shell has computed, without deleting anything.

```bash
# VAR is set but empty
VAR=""
# echo prints the command as the shell would build it, without running it
echo rm -rf $VAR/
# the brackets stay visible even when the value is empty
echo "[$VAR]"
# with a normal value, the command does target the intended folder
VAR=/tmp/test
echo rm -rf $VAR/
echo "[$VAR]"
```

```text
rm -rf /
[]
rm -rf /tmp/test/
[/tmp/test]
```

| Form | If `VAR` is empty |
|---|---|
| `rm -rf $VAR/` | Becomes `rm -rf /`: the root is targeted |
| `rm -rf "${VAR:?empty variable}/"` | Bash stops with the error `VAR: empty variable`, nothing is deleted |

Before any deletion, `echo "[$VAR]"` shows the value: `[]` gives away an empty variable, whereas a bare `echo $VAR` would only print a blank line, easy to miss.

## Requiring a variable: `: "${VAR:?message}"`

At the head of a script, this line stops it right away, naming the variable, if it is absent or empty. `:` is a command that does nothing: it only serves to have its argument evaluated.

```bash
: "${PORT:?PORT missing}"   # PORT absent or empty: message then the script stops
echo "Port: $PORT"          # reached only if PORT has a value
```

Run without `PORT`, the script shows an error containing `PORT: PORT missing`; its [exit code](/?c=langages&s=bash&p=scripts-et-shebang#exit-codes-exit) is non-zero (2 with `sh` under dash, 1 with Bash and zsh).

## Filling a configuration template: `envsubst`

A **template** is a file with blanks: when a service starts, each `$NAME` or `${NAME}` in it is replaced by the value of the environment variable of that name. This is the job of [`envsubst`](https://www.gnu.org/software/gettext/manual/html_node/envsubst-Invocation.html), a tool of the GNU gettext project. Here is the template `site.template`, for the nginx [web server](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web):

```text
port=${PORT}
root $DOC_ROOT;
try_files $uri =404;
```

`$uri` is not one of our variables: it is a variable specific to nginx, which must stay as is. But `envsubst` replaces **all** the `$name`, and with nothing when the variable does not exist.

```bash
export PORT=8080 DOC_ROOT=/srv/www
envsubst < site.template                     # the 3rd line becomes "try_files  =404;"
envsubst '$PORT $DOC_ROOT' < site.template   # only these two variables are replaced
```

The list is given between **single** quotes, so that the shell passes it without replacing the names itself. With it, you get:

```text
port=8080
root /srv/www;
try_files $uri =404;
```

The startup script checks the variables, generates the file, then hands over to the program:

```bash
#!/bin/sh
: "${PORT:?PORT missing}"          # stop if PORT is absent or empty
: "${DOC_ROOT:?DOC_ROOT missing}"  # same: envsubst would replace it with nothing
envsubst '$PORT $DOC_ROOT' < site.template > site.conf  # writes the filled file
exec "$@"   # replaces the script with the command received as arguments
```

`"$@"` designates all the [script arguments](/?c=langages&s=bash&p=scripts-et-shebang); `exec` runs the command in place of the script, without creating an extra process. `sh startup.sh cat site.conf` generates the file, then displays it.

## Pitfalls

| Pitfall | Consequence |
|---|---|
| Modifying an exported variable in a sub-script | The calling script sees nothing: each process has its own copy of the environment |
| Expecting another terminal to see an exported variable | It exists only in its shell and the programs it launches |
| `rm -rf $VAR/` with `VAR` empty | The command targets the root |
| `envsubst` without a variable list | The `$name` specific to the target tool are erased |
| Variable of the list not defined | Replaced by nothing, without error |

## Best practices

| Practice | Why |
|---|---|
| Put durable `export` and `alias` lines in `~/.bashrc` | They exist in every new terminal |
| Reload with `source ~/.bashrc` | The change applies without reopening a terminal |
| Display `echo "[$VAR]"` before a deletion | The brackets reveal an empty value |
| Require a variable with `"${VAR:?message}"` | The script stops before doing harm |
| Give `envsubst` the list of variables | The rest of the template stays intact |

## Key Takeaways

| Topic | To remember |
|---|---|
| Inheritance | An environment variable is passed to child processes; `export` makes a shell variable transmissible, from parent to child only |
| Command lookup | `$PATH` |
| Configuration | `~/.bashrc` (interactive terminal), `~/.bash_profile` (login); `source` to reload |
| Shortcuts | `alias` |
| Required variable | `: "${VAR:?message}"` |
| Configuration template | `envsubst '$A $B' < template > file` |
