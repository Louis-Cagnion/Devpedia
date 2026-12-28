---
order: 4
---

# Hardening SSH, sudo, and Passwords

A system left with its default settings is still vulnerable to automated attacks that sweep the Internet testing standard ports and credentials. **Hardening** a system means reducing that attack surface: this chapter covers three frequently targeted entry points.

## Hardening remote access: SSH

[SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) (*Secure Shell*) is the standard protocol for administering a server remotely; its configuration file, `/etc/ssh/sshd_config`, controls its behavior:

| Setting | Effect | Why |
|---|---|---|
| `Port 2222` (instead of `22`) | Changes the default listening [port](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#port-localhost-two-notions-to-know) | Cuts down the noise from automated scans that target port 22 by default (doesn't replace real security, but filters out the most basic attempts) |
| `PermitRootLogin no` | Forbids logging into SSH directly as `root` | Forces logging in with a named user account, then escalating privileges via `sudo` (see below): every action stays traceable to a specific person |

> **Note:** changing the SSH port doesn't replace other measures (a strong password, `PermitRootLogin no`): a targeted attacker can still scan every port. It's noise reduction, not protection on its own.

### The values of `PermitRootLogin`

| Value | SSH login as `root` |
|---|---|
| `no` | Refused |
| `prohibit-password` (OpenSSH default) | Never by password; by key, yes (see below) |
| `yes` | Allowed, password included |

`without-password` is the old name of `prohibit-password`: some versions still display it. A fourth value, `forced-commands-only`, is described in the [`sshd_config`](https://man.openbsd.org/sshd_config) manual.

### Changing the `sshd` configuration

`sshd` is the server program that receives SSH connections. For each keyword of its file, **the first value read wins**: adding a line at the end does not correct a line already present higher up. Exception: the lines placed under a `Match` (a block that applies only to some connections, for example to a specific user) replace the general value.

```bash
# searches the line in every file of the folder (-r), with their name and number (-n),
# ignoring case (-i); -E: ^\s* accepts spaces at the start of the line
grep -rniE '^\s*PermitRootLogin' /etc/ssh/
# -t: checks the file without applying anything
sudo sshd -t
# -T: prints the configuration actually retained, from which we filter the wanted line
sudo sshd -T | grep -i permitrootlogin
# asks sshd to reread its configuration, without cutting open sessions
sudo kill -HUP "$(cat /run/sshd.pid)"
```

[`grep`](/?c=langages&s=bash&p=traitement-de-texte) searches for text. [`kill`](/?c=langages&s=bash&p=gestion-des-processus#ending-a-process-kill) sends a signal to a process: here `HUP` (`SIGHUP`), which `sshd` understands as "reread your configuration". `/run/sshd.pid` contains the number (PID) of the `sshd` process. Without `-C` (which describes a connection to simulate), `sshd -T` does not apply the `Match` blocks ([`sshd` manual](https://man.openbsd.org/sshd)).

### The `root` key

A **key** login relies on a [key pair](/?c=securite&s=cybersecurite&p=cryptographie-appliquee): the private key stays on the machine that connects, the public key is copied to the server, into the `authorized_keys` file of the target account.

```bash
# to run as root on the server
# only root can read, write and enter the folder
chmod 700 /root/.ssh
# only root can read and write the list of public keys
chmod 600 /root/.ssh/authorized_keys
```

If this file, the `.ssh` folder or the home folder is writable by another user, `sshd` rejects the key file (unless its `StrictModes` setting is `no`). `700` and `600` rule this case out ([permission notation](/?c=langages&s=bash&p=permissions-et-fichiers)).

## Enforcing a password policy (PAM / `login.defs`)

**PAM** (*Pluggable Authentication Modules*) is the Linux system that handles authentication (passwords included) in a modular way; `/etc/login.defs` and the associated PAM modules let you enforce rules:

| Rule | Where | Example value |
|---|---|---|
| Password expiration | `login.defs` (`PASS_MAX_DAYS`) | 30 days |
| Minimum delay between two changes | `login.defs` (`PASS_MIN_DAYS`) | 2 days (prevents changing it twice in a row to go back to the old password) |
| Warning before expiration | `login.defs` (`PASS_WARN_AGE`) | 7 days ahead |
| Minimum complexity | PAM module (`pam_pwquality`) | Uppercase + lowercase + digit, at most 3 identical consecutive characters, different from the username, at least 7 characters different from the previous password |

## Hardening `sudo`

`sudo` lets an authorized user run a command with `root` privileges, without sharing the `root` password itself. Its configuration file (`/etc/sudoers`, edited via `visudo`) accepts several hardening settings.

`visudo` is the tool that checks the syntax of a `sudo` file before saving it.

### Giving `sudo` to a group

Rather than authorizing accounts one by one, you authorize a [group](/?c=infrastructure-devops&s=administration-systeme&p=utilisateurs-droits-et-liens), often named `wheel`. The rule goes into a separate file of the `/etc/sudoers.d/` folder, which `/etc/sudoers` includes through its line `@includedir /etc/sudoers.d`.

```bash
# to run as root
# creates the wheel group
groupadd wheel
# -G: supplementary group; -a: adds it without removing alice from her other groups
usermod -aG wheel alice
# creates or edits the file, syntax checked on save; write this line in it
# %wheel ALL=(ALL) ALL
visudo -f /etc/sudoers.d/00-sudo
# read-only for root and its group, nothing for others
chmod 0440 /etc/sudoers.d/00-sudo
# -c: checks the whole configuration, file permissions included
visudo -c
```

| Part of `%wheel ALL=(ALL) ALL` | Meaning |
|---|---|
| `%wheel` | The `wheel` group (`%` distinguishes a group from a user) |
| First `ALL` | On any machine |
| `(ALL)` | Taking the identity of any user, `root` included |
| Last `ALL` | For any command |

The files of `sudoers.d` must have `0440` permissions. A file created otherwise, for example with [`cat >`](/?c=langages&s=bash&p=redirections-et-pipes), gets `0644` with the usual mask (`umask`, the permissions removed from every new file): `visudo -c` then answers `bad permissions, should be mode 0440`, and `chmod 0440` fixes it.

A program inherits the groups of the one that launches it: a terminal opened before `usermod` keeps the old list. After logging in again, `sudo -l` (run by `alice`) shows what she is allowed to do.

### Tuning the behavior of `sudo`

The `Defaults` lines change the way `sudo` behaves:

```text
# 3 password attempts maximum
Defaults passwd_tries=3
# message shown after a wrong password
Defaults badpass_message="Incorrect password, attempt refused."
# logs every sudo command
Defaults logfile="/var/log/sudo/sudo.log"
# also logs what was typed/displayed
Defaults log_input, log_output
# runs the command in a dedicated pseudo-terminal
Defaults use_pty
# folders where sudo looks for commands
Defaults secure_path="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
```

| Setting | Role |
|---|---|
| `passwd_tries` | Limits the number of attempts before blocking the command |
| `badpass_message` | Customizes the message shown on failure |
| `logfile` / `log_input` / `log_output` | Fully logs every command run via `sudo`, including what was typed and displayed |
| `use_pty` | Prevents certain techniques for bypassing logging by forcing a real pseudo-terminal (a terminal simulated by the system) |
| `secure_path` | Restricts which directories `sudo` searches for executable commands, preventing a directory added to a user's personal `PATH` (see [Environment Variables](/?c=langages&s=bash&p=variables-denvironnement)) from getting a malicious program run instead of the real one |

## Pitfalls

| Pitfall | Consequence |
|---|---|
| Adding `PermitRootLogin no` at the end while a line exists higher up | The first one wins: `root` stays allowed as before |
| `usermod -G` without `-a` | The user is removed from the groups not listed |
| Naming a `sudoers.d` file with a dot (`rule.conf`) or ending it with `~` | It is ignored |
| Relying on the order of rules | When several rules match, the last one read wins; the files of `sudoers.d` are read in the alphabetical order of their names |
| Logging `sudo` (`logfile`) without `use_pty` | Some interactive commands can partially escape input and output capture |
| Hardening only one of the three areas | A hardened SSH with a weak password, or the reverse, leaves a door open |

## Best practices

| Practice | Why |
|---|---|
| Log in with a named account, then use `sudo` | Each action stays attributed to a person |
| Run `sudo sshd -t` before having the configuration reread | An error is seen before being applied |
| Keep one session open and test the login in a second one | You can still fix it if access is broken |
| Edit `sudo` files with `visudo`, then run `visudo -c` | Syntax and permissions are checked |
| Restrict `secure_path` | A malicious program from the personal `PATH` is not executed |

## Key Takeaways

| Topic | To remember |
|---|---|
| Three areas | SSH, password policy, `sudo`: to be combined |
| `PermitRootLogin` | `no`, `prohibit-password` or `yes`; the first value read wins |
| Applying | `sshd -t` (check), `kill -HUP` (reread), `sshd -T` (verify) |
| Passwords | `/etc/login.defs` and `pam_pwquality` |
| `sudo` right by group | `%wheel ALL=(ALL) ALL` in `/etc/sudoers.d/`, file in `0440` |
