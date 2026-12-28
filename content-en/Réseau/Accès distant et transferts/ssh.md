---
order: 1
---

# SSH

**SSH** (*Secure Shell*) is a protocol, that is, a set of exchange rules, used to type commands on a remote machine through an **encrypted** connection (unreadable to anyone who captures it). The program that asks for the connection, `ssh`, is the **client**; the one that waits for it on the remote machine, `sshd`, is the **server**.

```text
 your computer 192.168.1.10                     server www.example.test (203.0.113.10)
+------------------------+                     +-------------------------+
| terminal               |                     | sshd, listening         |
|  > ssh  (the client)   |====================>| on port 22              |
|                        |  encrypted channel  |  -> starts a shell      |
+------------------------+                     +-------------------------+
```

The [terminal](/?c=langages&s=bash&p=bash) is the window where you type commands, the **shell** the program that runs them, and the [port](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) the number that designates a program on a machine. SSH is described by RFCs (the documents that set Internet rules) [4251](https://www.rfc-editor.org/rfc/rfc4251) to [4254](https://www.rfc-editor.org/rfc/rfc4254). The common software is OpenSSH ([ssh manual](https://man.openbsd.org/ssh)).

## Opening a session

An `sshd` server running on the target machine and an **account** (a username known to it) are needed.

```bash
# opens a shell on www.example.test with the alice account
ssh alice@www.example.test
# same thing on a port other than 22: -p (lowercase)
ssh -p 2222 alice@www.example.test
# runs a single command there, shows its reply here, then disconnects
ssh alice@www.example.test uname -a
# leaves an open session (to type in the remote shell)
exit
```

| Part | Meaning |
|---|---|
| `alice` | The account on the remote machine |
| `www.example.test` | The machine, by its name (translated by [DNS](/?c=reseau&s=services-reseau&p=dns-resolution)) or its address |
| `uname -a` | Example command: it shows the system of the machine |

A stuck session (network cut) is closed by pressing Enter, then `~` and `.`: this is the client's `~.` **escape sequence**.

The exit code of `ssh` (the number a program returns when it finishes, `0` for success) is that of the remote command, or `255` if the connection itself failed.

## What happens at connection

```text
 client                                              server
   |---- TCP connection, port 22 ----------------------->|
   |<--- agreement on algorithms, host key --------------|
   |       the client checks the server's identity       |
   |==== encrypted channel established ==================|
   |---- user authentication --------------------------->|
   |<--- accepted ---------------------------------------|
   |==== session: shell, command, files, tunnel =========|
```

| Step | Question settled |
|---|---|
| [TCP connection](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) | How to carry the bytes without loss |
| Host key | Is this really the intended server? |
| Encryption | Can nobody read or alter the exchange? |
| Authentication | Is the user allowed? |

Order matters: the password only leaves after the server has been checked and inside the encrypted channel.

## Host key and `known_hosts`

Each server has a [key pair](/?c=securite&s=cybersecurite&p=cryptographie-appliquee) (a private key kept secret, a public key that can be shown), the **host key**. It proves that it holds the private key; the client compares the public key with the one it has memorized in the `~/.ssh/known_hosts` file (`~` designates your home folder).

At the **first** connection, nothing is memorized. `ssh` shows the [fingerprint](/?c=securite&s=cybersecurite&p=verifier-l-integrite-d-un-fichier#the-fingerprint-of-a-file) (a short digest) of the key and asks:

```text
The authenticity of host 'www.example.test (203.0.113.10)' can't be established.
ED25519 key fingerprint is SHA256:...
Are you sure you want to continue connecting (yes/no/[fingerprint])?
```

Answering `yes` without comparing anything amounts to believing the first machine that answers. The right method: obtain the fingerprint by another route (machine console, administrator, hosting provider interface), then paste it instead of `yes`.

```bash
# on the server, through a safe access: -l shows the fingerprint, -f designates the file
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
# on your computer: looks up the key memorized for this name and shows its fingerprint
ssh-keygen -l -F www.example.test
# forgets the memorized key, after having CHECKED that the change is intended
ssh-keygen -R www.example.test
```

If the presented key differs from the memorized key, `ssh` shows `REMOTE HOST IDENTIFICATION HAS CHANGED` and, with its default settings, refuses: either the server was reinstalled, or another machine is posing as it. The full procedure is in [this case with a virtual machine](/?c=infrastructure-devops&s=administration-systeme&p=qemu-kvm-et-disques-qcow2#remote-host-identification-has-changed).

The `StrictHostKeyChecking` setting fixes the client's behavior:

| Value | Unknown server | Changed key |
|---|---|---|
| `ask` (default) | Asks for confirmation | Refused |
| `accept-new` | Memorized without asking | Refused |
| `yes` | Refused | Refused |
| `no` | Memorized without asking | Accepted, with restrictions: protection lost |

## The user's keys

The server must also know who you are. Two common methods:

| Method | What is sent | Limit |
|---|---|---|
| Password | The password, in the encrypted channel | Can be guessed or reused; a fake server that was accepted receives it |
| Public key | A [signature](/?c=securite&s=cybersecurite&p=cryptographie-appliquee#digital-signatures-the-reverse-of-asymmetric-encryption) made with the private key, which does not leave the computer | The private key file must be protected |

### Creating a key pair

```bash
# -t: key type; -f: file to create; -C: comment to recognize it
# a passphrase (password of the key file) is asked twice
ssh-keygen -t ed25519 -f ~/.ssh/id_example -C "example-computer"
# shows the fingerprint of the public key
ssh-keygen -lf ~/.ssh/id_example.pub
# changes the passphrase without changing the key
ssh-keygen -p -f ~/.ssh/id_example
```

The second command replies on this model:

```text
256 SHA256:9cWs6jgaY9/pfM9BF00FcJqgJJFy2gk41fD/3JkjVWE example-computer (ED25519)
```

| File | Content | To share? |
|---|---|---|
| `id_example` | Private key, readable by you alone (permissions `600`) | Never |
| `id_example.pub` | Public key, one line `ssh-ed25519 AAAA... example-computer` | Yes, on the target servers |

`ed25519` is a recent signature algorithm, with short keys. A forgotten passphrase cannot be recovered: another pair must be created. `600` means that only the owner reads and writes the file ([permissions](/?c=langages&s=bash&p=permissions-et-fichiers)). A private key readable by others is ignored, with the warning `UNPROTECTED PRIVATE KEY FILE!`; `chmod 600 ~/.ssh/id_example` fixes it.

### Depositing the public key

The server reads the authorized keys in the `~/.ssh/authorized_keys` file of the target account, one per line.

```bash
# adds the public key to this file; the account password is asked this time
# -i: key to deposit
ssh-copy-id -i ~/.ssh/id_example.pub alice@www.example.test
# connection with this key: -i designates the private key
ssh -i ~/.ssh/id_example alice@www.example.test
```

Once the key is tested, the administrator can refuse passwords with `PasswordAuthentication no` in the [`sshd` configuration](https://man.openbsd.org/sshd_config); see [SSH hardening](/?c=infrastructure-devops&s=administration-systeme&p=durcissement-ssh-sudo-mots-de-passe).

### The agent: typing the passphrase once

`ssh-agent` is a program that keeps unlocked keys in memory and signs when `ssh` asks ([manual](https://man.openbsd.org/ssh-agent)).

```bash
# starts an agent; it prints shell settings, which eval applies
eval "$(ssh-agent -s)"
# unlocks the key and hands it to the agent
ssh-add ~/.ssh/id_example
# lists the fingerprints of the held keys
ssh-add -l
# removes all keys from the agent
ssh-add -D
```

**Forwarding the agent** (`ssh -A`) lets the remote machine ask your agent for signatures, to hop to a third one. Anyone who bypasses permissions on that remote machine (its administrator, for example) can then connect in your name for as long as the session lasts, without however copying the key. Prefer the jump below.

## The `~/.ssh/config` file

This client settings file avoids retyping the same options. A `Host` block starts with a short name chosen freely.

```text
# short name: you will type "ssh web-server"
Host web-server
    # address actually contacted
    HostName www.example.test
    # remote account
    User alice
    # server port
    Port 2222
    # key to present
    IdentityFile ~/.ssh/id_example
    # present only the key above, not all those of the agent
    IdentitiesOnly yes

# machine reachable only from web-server
Host internal
    HostName 10.0.0.5
    # jump: ssh goes through web-server to reach internal
    ProxyJump web-server

# settings for all machines; to put last
Host *
    # control message every 30 seconds, to detect a cut
    ServerAliveInterval 30
    # default account
    User bob
```

For each setting, **the first value read wins**: precise blocks go before `Host *`. The `-G` option shows, without connecting, the settings retained:

```bash
# -G: shows the computed configuration; grep -E keeps the lines whose start is quoted
ssh -G web-server | grep -E '^(user|hostname|port) '
# same thing for internal
ssh -G internal | grep -E '^(user|hostname|port|proxyjump) '
```

The first command gives `alice` (the precise block, read before `Host *`), the second `bob`:

```text
user alice
hostname www.example.test
port 2222

user bob
hostname 10.0.0.5
port 22
proxyjump web-server
```

The **jump** (`-J` option on the command line) goes through an intermediate machine, often called a **bastion**: `ssh -J alice@www.example.test alice@10.0.0.5`. The final connection is encrypted end to end between your computer and the target machine. The other settings are in the [ssh_config manual](https://man.openbsd.org/ssh_config).

SSH can also carry other connections in its channel: [tunnels](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port). To copy files: [SFTP and SCP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp).

## Reading an error

| Message | Meaning | Lead |
|---|---|---|
| `Could not resolve hostname` | The name does not translate into an address | Spelling, [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) |
| `Connection refused` | The machine answers, nothing listens on this port | `sshd` stopped or other port |
| Waiting then `Connection timed out` | No reply | Machine off, [firewall](/?c=infrastructure-devops&s=administration-systeme&p=pare-feu-ufw-firewalld) |
| `Permission denied (publickey,...)` | Authentication refused; the list in parentheses gives the accepted methods | Account, deposited key, file permissions |

The `-v` option (up to `-vvv`) details each step, including the keys offered.

## Pitfalls

| Pitfall | Consequence | Best practice |
|---|---|---|
| Accepting the host key without comparing | An impostor is memorized | Compare the fingerprint by another route |
| Erasing `known_hosts` at the first alert | The protection disappears | Check, then `ssh-keygen -R` for that name only |
| `StrictHostKeyChecking no` in a script | Accepts any server | Pre-fill `known_hosts` with the verified key |
| Key without passphrase | The stolen file is enough | Passphrase and agent |
| `ssh -A` to a not very safe machine | It acts with your keys | `ProxyJump` |
| Sending the private key to "put it on the server" | Secret disclosed | Send only the `.pub` |

## Best practices

- One key pair per computer: one removes a line from `authorized_keys` if that computer is lost.
- Test key login in a second window before disabling passwords.
- Name machines in `~/.ssh/config`.

## Key Takeaways

| To remember | Detail |
|---|---|
| SSH | Remote commands in an encrypted channel, port 22 |
| Server identity | Host key, memorized in `known_hosts` |
| User identity | Private key kept at home, public key in `authorized_keys` |
| Comfort | `ssh-agent` and `~/.ssh/config` |
