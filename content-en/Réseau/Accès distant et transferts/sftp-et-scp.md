---
order: 3
---

# SFTP and SCP

Once [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) is in place, the same encrypted connection serves to copy files, with two commands: `sftp`, a session in which you browse remote folders, and `scp`, a one-line copy.

```text
 your computer (local)                        server (remote)
+---------------------+                      +----------------------+
| sftp or scp         |   one SSH connection | sshd                 |
|  report.txt   ------|=====================>|  -> SFTP subsystem   |
|  copy.log    <------|======================|     reads and writes |
+---------------------+   port 22            +----------------------+
```

**SFTP** (*SSH File Transfer Protocol*) is the file protocol that SSH carries. The server offers it as a **subsystem**: a service that `sshd` starts on demand, instead of a shell. It has no RFC; it is described by a [draft from the IETF](https://datatracker.ietf.org/doc/html/draft-ietf-secsh-filexfer) (the body that publishes RFCs). Despite its name, it has nothing in common with [FTP](/?c=reseau&s=acces-distant-et-transferts&p=ftp-et-ftps).

Everything said about the [host key, keys and `~/.ssh/config`](/?c=reseau&s=acces-distant-et-transferts&p=ssh) applies here.

## Connecting

```bash
# opens an SFTP session with the alice account
sftp alice@www.example.test
# another port: -P (uppercase), whereas ssh uses -p
sftp -P 2222 alice@www.example.test
# with a name defined in ~/.ssh/config
sftp web-server
```

The `sftp>` prompt then waits for commands. There are always two current folders: a remote one, a local one. Commands starting with `l` act on the local side.

| Remote | Local | Role |
|---|---|---|
| `pwd` | `lpwd` | Show the current folder |
| `ls` | `lls` | List its content |
| `cd folder` | `lcd folder` | Change folder |
| `mkdir name` | `lmkdir name` | Create a folder |
| `rm file`, `rmdir name` | (none) | Delete |
| `rename old new` | (none) | Rename |

`help` shows the list, `bye` quits. `!command` runs a command on your computer.

## Sending and retrieving

`put` **sends** (from the computer to the server), `get` **retrieves** (from the server to the computer).

```text
sftp> lcd documents          # local working folder
sftp> cd /srv/drop            # remote working folder
sftp> put report.txt         # sends documents/report.txt to /srv/drop
sftp> get journal.log        # retrieves /srv/drop/journal.log into documents
sftp> put -R site            # sends the site folder and its content
sftp> reget archive.tar      # resumes an interrupted retrieval
sftp> bye
```

The annotations after `#` are explanations: do not copy them.

| Option of `get` and `put` | Effect |
|---|---|
| `-R` | Copies a folder and its content (symbolic links, shortcuts to another file, are not followed) |
| `-a` | Resumes a partial file; `reget` and `reput` do the same |
| `-p` | Keeps permissions and dates |

Resuming assumes that the part already copied is identical to the start of the original; if the file has changed in the meantime, the result is corrupted.

### Without typing the commands

The `-b` option reads the commands from a file. Since no question can be asked, [key authentication](/?c=reseau&s=acces-distant-et-transferts&p=ssh) is needed.

```text
# file send.txt, one command per line
cd /srv/drop
put report.txt
# the leading dash: if this file does not exist, continue anyway
-rm old.txt
```

```bash
# -b: runs the commands of the file then quits
sftp -b send.txt alice@www.example.test
```

Without the dash, the failure of a command such as `get`, `put` or `rm` stops the whole file.

## `scp`

`scp` copies without a session: **source**, then **destination**. A remote path is written `account@machine:path`. The basic examples (sending, retrieving, `-r` for a folder, `-P` for the port) are in [copying a file with `scp`](/?c=infrastructure-devops&s=administration-systeme&p=qemu-kvm-et-disques-qcow2#copying-a-file-with-scp).

```bash
# sends a file into the remote folder /srv/drop
scp report.txt alice@www.example.test:/srv/drop/
# -J: goes through a bastion to reach an internal machine
scp -J alice@www.example.test report.txt alice@10.0.0.5:
# -C: compresses the data during the transfer
scp -C journal.log alice@www.example.test:
```

`scp` today uses the SFTP protocol to move data. The `-O` option forces the old SCP protocol, for a server that does not offer SFTP ([scp manual](https://man.openbsd.org/scp)).

> **Pitfall:** a file name containing `:` is taken for a remote machine: `scp a:b target` looks for machine `a`. Write `./a:b`.

## Choosing

| Need | Tool |
|---|---|
| Copy a known file or folder | `scp` |
| Explore, rename, delete remotely | `sftp` |
| Resume an interrupted transfer | `sftp` (`reget`, `reput`) |
| Chain transfers in a script | `sftp -b` or `scp` |

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Confusing `get` and `put` | The right file is overwritten by the old one | `get` retrieves, `put` sends; check `pwd` and `lpwd` |
| `-p` instead of `-P` | `-p` keeps dates and permissions, it is not the port | Uppercase for `scp` and `sftp` |
| Believing SFTP is the same as FTPS | Different protocols, different ports | See [the comparison](/?c=reseau&s=acces-distant-et-transferts&p=ftp-et-ftps#comparing-ftp-ftps-sftp-and-scp) |
| Resuming a modified file | Mixed content | Retransfer it entirely |

## Best practices

- Define machines in `~/.ssh/config`, used by both commands.
- After an important transfer, [compare the fingerprints](/?c=securite&s=cybersecurite&p=verifier-l-integrite-d-un-fichier) on both sides.
- Give a drop account only the necessary rights.

## Key Takeaways

| To remember | Detail |
|---|---|
| SFTP | File protocol inside SSH, port 22 |
| `sftp` | Session: `get`, `put`, `ls`, `lls` |
| `scp` | One line: source then destination |
| Port | Uppercase `-P` |
