---
order: 12
---

# Users, permissions and links

On Linux, every action is performed in the name of a user, and every file says who can touch it. This chapter explains who these permissions concern, why a directory does not behave like a file, and how a link designates a file without copying it.

It assumes you know the [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), [paths](/?c=fondamentaux&s=bases-de-l-informatique&p=arborescence-et-chemins), the [basic commands](/?c=langages&s=bash&p=commandes-de-base) and [how to read permissions](/?c=langages&s=bash&p=permissions-et-fichiers) (`ls -l`, `chmod`).

## Users, groups and owner

| Word | Definition |
|---|---|
| **User** | An account in whose name programs run: a person, or a service |
| **UID** (*User ID*) | The number identifying a user; the system reasons on this number, the name is for humans |
| **Group** | A set of users, to give them permissions all at once |
| **GID** (*Group ID*) | The number identifying a group |
| **`root`** | The administrator, the user with UID 0 |

The `id` command displays who you are. Example for a user named `alice`:

```bash
id  # displays: uid=1000(alice) gid=1000(alice) groups=1000(alice),27(sudo)
```

`uid` is her number, `gid` her primary group, and `groups` the list of all the groups she belongs to.

Every file has **an owner** (a user) and **a group**. `ls -l` displays them:

```bash
ls -l report.txt  # -rw-r----- 1 alice project 120 ... report.txt
```

Here `alice` is the owner and `project` the group. Permissions read in threes: `rw-` for the owner, `r--` for the group, `---` for others. Only one of these three blocks applies to a given person:

| Who asks for access | Block applied |
|---|---|
| The owner of the file | The first |
| Otherwise, a member of the file's group | The second |
| Otherwise, everyone else | The third |

The choice stops at the first that matches: an owner deprived of read permission does not read her file, even if the group and others can.

```bash
echo x > note.txt   # creates a file containing "x"
chmod u= note.txt   # removes all permissions from the owner
ls -l note.txt      # starts with ----: the owner has no permission left
cat note.txt        # refused: "Permission denied"
chmod u=rw note.txt # gives read and write back to the owner
```

## `r`, `w` and `x`: file versus directory

A directory is a list of names, each designating a file or another directory. So the same letters do not have the same meaning there.

| Permission | On a file | On a directory |
|---|---|---|
| `r` (read) | Read its content | Read the list of names |
| `w` (write) | Modify its content | Create, rename or delete entries (with `x`) |
| `x` (execute) | Run it as a program | **Traverse** it: access what it contains |

```bash
mkdir folder                # creates a directory
echo hello > folder/note.txt   # puts a file containing "hello" in it
chmod u=r folder            # read only for the owner
ls folder                   # the names are displayed: note.txt
cat folder/note.txt         # refused: without "x", you cannot get in
chmod u=x folder            # traversal only
ls folder                   # refused: the list cannot be read
cat folder/note.txt         # displays: hello (the name is known)
chmod u=rx folder           # read and traverse, no write
touch folder/new.txt        # refused: nothing can be created
rm folder/note.txt          # refused: nothing can be deleted
chmod u=rwx folder          # gives all permissions back
```

A counterintuitive consequence: **deleting a file depends on the permissions of the directory**, not on those of the file. `rm` removes a name from the list.

```bash
chmod a-w folder/note.txt   # the file becomes non-modifiable
rm -f folder/note.txt       # it is deleted anyway: the directory is writable
```

Without `-f` (*force*), `rm` asks for confirmation in a terminal before deleting a write-protected file.

One exception: the **sticky bit**, noted `t` in place of the last `x`. In such a directory, only the owner of the file or of the directory (or `root`) can delete or rename a file. This is the case of `/tmp`, the shared temporary directory:

```bash
ls -ld /tmp  # drwxrwxrwt ... root root ... /tmp
```

## `root` bypasses permissions

`root` reads and modifies files and traverses directories whatever their permissions. To run a file, at least one of the three `x` must still be present ([`path_resolution`](https://man7.org/linux/man-pages/man7/path_resolution.7.html) manual).

| Action | Ordinary user | `root` |
|---|---|---|
| Read or write a file without permission | Refused | Allowed |
| Run a file with no `x` at all | Refused | Refused |
| Change the owner of a file | Refused | Allowed |

A mistake made as `root` is therefore stopped by no permission: a badly targeted command can overwrite system files. To build a program from its source, work with an ordinary user, and ask for administrator rights only for the step that requires them, with [`sudo`](/?c=infrastructure-devops&s=administration-systeme&p=durcissement-ssh-sudo-mots-de-passe). See [protecting the host of a build](/?c=langages&s=bash&p=environnement-propre-d-un-shell#the-link-with-least-privilege).

## Changing the owner: `chown`

The [syntax of `chown`](/?c=langages&s=bash&p=permissions-et-fichiers#chown-changing-the-owner) is `chown user:group file`. Not everyone can use it:

| Change | Who can do it |
|---|---|
| The owner of a file | `root` only |
| The group of a file | `root`, or the owner toward a group they belong to |

```bash
chown nobody report.txt             # refused: "Operation not permitted"
sudo chown bob report.txt           # with root rights: the owner becomes bob
```

`nobody` is an unprivileged account present on the system, used here as an example of "someone else". `chgrp group file` changes only the group.

## Symbolic link and hard link

A [symbolic link](/?c=langages&s=bash&p=commandes-de-base#creating-a-shortcut-ln-s) is a directory entry that **stores a path**. A hard link is a second name for the same content.

```bash
mkdir docs short                      # two directories
echo note > docs/note.txt             # a file
ln -s ../docs/note.txt short/n        # symbolic link "n" in "short"
ls -l short                           # lrwxrwxrwx ... n -> ../docs/note.txt
readlink short/n                      # displays the stored path: ../docs/note.txt
cat short/n                           # displays: note
rm docs/note.txt                      # deletes the target
cat short/n                           # error: the link leads nowhere anymore
```

`ls -l` marks a link with the letter `l` at the start and with the `->` arrow. A relative path stored in a link is read from the **directory that contains the link**, not from the directory you are in: hence the `..` (the parent directory) in the example.

| Property | Symbolic link | Hard link |
|---|---|---|
| What it contains | A written path | The same file, under another name |
| **Inode** number (identifier of the file on disk, `ls -i`) | Its own | The same as the original |
| The first name is deleted | The link is broken | The content stays readable |
| To a directory | Possible | Refused |
| To another file system (another partition) | Possible | Refused |

```bash
echo note > a      # a file "a"
ln a b             # hard link "b": a second name
ln -s a c          # symbolic link "c": it contains the path "a"
ls -li a b c       # "a" and "b" have the same inode number, "c" another
rm a               # removes the name "a"
cat b              # displays: note
cat c              # error: the path "a" no longer exists
```

## The argument order of `ln`

The target (what exists) comes **first**, the name of the link to create **second**: `ln -s TARGET LINK`.

Swapping them is dangerous with `-f` (*force*), which replaces the destination file. A real case: on Ubuntu, `/bin/sh` leads to `dash`, a small shell, and some builds require it to lead to Bash. The right command is `ln -sf /bin/bash /bin/sh`. Swapped, `ln -sf /bin/sh /bin/bash` replaces the Bash program with a link: Bash is lost.

The same accident, replayed safely with fake files in a test directory:

```bash
echo 'bash program' > bash    # fake "bash" file
echo 'dash program' > dash    # fake "dash" file
ln -s dash sh                 # "sh" leads to "dash", as on Ubuntu
ln -sf sh bash                # swapped order: "bash" is overwritten by a link to "sh"
ls -l                         # bash -> sh, and sh -> dash
cat bash                      # displays: dash program (the original content is lost)
```

Without `-f`, `ln` refuses to overwrite ("File exists"). Always check with `ls -l` after creating a link.

## `/bin` leading to `usr/bin`

Many recent Linux distributions (complete systems built around the kernel) store programs under `/usr`, and leave symbolic links at the root so that old paths remain valid. Observed on Ubuntu 24.04:

```bash
ls -ld /bin /sbin /lib  # -d: the line of each entry, not its content
# /bin -> usr/bin
# /sbin -> usr/sbin
# /lib -> usr/lib
```

| Path requested | File actually reached |
|---|---|
| `/bin/ls` | `/usr/bin/ls` |
| `/sbin/...` | `/usr/sbin/...` |
| `/lib/...` | `/usr/lib/...` |

The usual role of each directory is described in the chapter on the [file hierarchy](/?c=infrastructure-devops&s=systemes-d-exploitation&p=hierarchie-des-fichiers-linux-fhs).

## Pitfalls

| Pitfall | Consequence |
|---|---|
| Making a file read only to prevent it from being deleted | The directory decides: a writable directory allows deleting it |
| Giving `r` without `x` on a directory | Names are visible, the content stays inaccessible |
| Doing everything as `root` | No permission stops a mistake |
| Moving a symbolic link with a relative path | The target is looked up from the new directory |
| Swapping the arguments of `ln -sf` | The intended target is overwritten |

## Best practices

| Practice | Why |
|---|---|
| Work with an ordinary user | Permissions limit the damage of a mistake |
| Check the directory's permissions (`ls -ld`) before looking for why a file resists | Deletion and creation depend on it |
| Create a link with `ln -s` without `-f`, then check with `ls -l` | An existing file is not overwritten |
| Share through a group rather than by opening the "others" permissions | Only group members gain access |

## Key Takeaways

| Topic | To remember |
|---|---|
| Who | A user (UID), groups (GID); each file has an owner and a group |
| Which permission block | Owner, otherwise group, otherwise others: only one applies |
| Directory | `r` lists names, `x` traverses, `w` and `x` create or delete |
| `root` | Bypasses permissions |
| Links | Symbolic: a stored path (`ln -s TARGET LINK`); hard: a second name |
