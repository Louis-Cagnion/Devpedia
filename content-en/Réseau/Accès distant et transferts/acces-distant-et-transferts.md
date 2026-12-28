---
order: 6
---

# Remote access and transfers

Working on a machine located elsewhere means connecting to it without anyone else being able to read or alter the exchange. This subsection covers remote connections and copying files from one machine to another.

```text
 your computer                                        remote server
+-------------+   commands       (SSH)               +-------------+
|             |=====================================>| shell       |
|             |   hidden services (SSH tunnel)       | service     |
|             |=====================================>| files       |
|             |   files          (SFTP, SCP, FTPS)   |             |
|             |<====================================>|             |
+-------------+                                      +-------------+
```

## Which protocol for which use

| Need | Protocol | Encrypted | Chapter |
|---|---|---|---|
| Typing commands remotely | SSH | Yes | [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) |
| Reaching an unexposed service | SSH tunnel | Yes | [SSH tunnel](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) |
| Browsing and copying files | SFTP | Yes | [SFTP and SCP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp) |
| Copying a file in one line | SCP | Yes | [SFTP and SCP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp) |
| Exchanging with a server that requires FTP | FTPS (FTP alone: not encrypted) | It depends | [FTP and FTPS](/?c=reseau&s=acces-distant-et-transferts&p=ftp-et-ftps) |

## In this subsection

| Order | Chapter | The question addressed |
|---|---|---|
| 1 | [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) | How to connect and check who you are talking to? |
| 2 | [SSH Tunnels and Port Forwarding](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) | How to reach a service on a remote machine through an encrypted connection? |
| 3 | [SFTP and SCP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp) | How to copy files over SSH? |
| 4 | [FTP and FTPS](/?c=reseau&s=acces-distant-et-transferts&p=ftp-et-ftps) | How does the historical protocol work, and how to protect it? |
