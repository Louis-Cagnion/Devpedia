---
order: 4
---

# FTP and FTPS

**FTP** (*File Transfer Protocol*) is the Internet's old file transfer protocol, defined by [RFC 959](https://www.rfc-editor.org/rfc/rfc959) (an RFC is a document that sets an Internet rule). It is not encrypted. **FTPS** is FTP protected by **TLS** (*Transport Layer Security*), the encryption used by [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats).

For a new need, prefer [SFTP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp).

## Two connections

FTP opens **two** [TCP connections](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp):

```text
 client                                               server
   |====== control (port 21): commands, replies ==========|   the whole session
   |------ data: a file or a listing ---------------------|   one per transfer
```

| Connection | Content | Duration |
|---|---|---|
| Control | Text commands and three-digit replies | The whole session |
| Data | The file or the folder listing | The time of a transfer |

Here is an example of dialogue on the control connection (`C`: client, `S`: server), with the RFC's wording:

```text
S: 220 Service ready for new user.
C: USER alice
S: 331 User name okay, need password.
C: PASS example-password
S: 230 User logged in, proceed.
C: PASV
S: 227 Entering Passive Mode (203,0,113,10,195,80).
C: RETR report.txt
S: 150 File status okay; about to open data connection.
      (the file arrives through the data connection)
S: 226 Closing data connection.
C: QUIT
```

| Command | Role |
|---|---|
| `USER`, `PASS` | Account name and password |
| `LIST` | List a folder |
| `RETR` | Retrieve a file |
| `STOR` | Deposit a file |
| `TYPE A` / `TYPE I` | Transfer as text (ASCII) or byte for byte (binary) |
| `QUIT` | End |

The protocol's default type is ASCII, which may adapt line endings: a file that is not text must go in binary.

## Active and passive

It remains to know **who** opens the data connection.

```text
 active mode                              passive mode
 client            server                 client            server
   |-- PORT ------->|                       |-- PASV ------->|
   |                |                       |<- 227 + port --|
   |<== data =======| from port 20          |== data =======>| to this port
   the SERVER calls the client              the CLIENT calls the server
```

| | Active | Passive |
|---|---|---|
| Command | `PORT`: the client announces its address and port | `PASV`: the server announces its own |
| Who opens the data | The server | The client |
| Client behind a home router | Often fails | Works |
| Server side | Outgoing from port 20 | Port range to open in its [firewall](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) |

A [router that translates addresses](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) does not spontaneously accept a connection coming from outside, and the client announces its private address (`192.168.1.10`), unreachable from the Internet. Hence the common use of passive mode.

The six numbers of the `227` reply give the address (first four) and the port (last two):

```text
227 Entering Passive Mode (203,0,113,10,195,80)
address: 203.0.113.10
port   : 195 x 256 + 80 = 50000
```

In [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6), the `EPRT` and `EPSV` commands replace `PORT` and `PASV` ([RFC 2428](https://www.rfc-editor.org/rfc/rfc2428)).

## In clear text

Over FTP, the name, password and files travel **readable**: any machine on the path can capture them. An FTP account must therefore never share the password of another service.

## TLS: FTPS

FTPS encrypts these exchanges and lets the client check the server's identity through its [certificate](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats). There are two ways to start.

| | Explicit | Implicit |
|---|---|---|
| Control port | 21 | 990 |
| Start | In clear, then `AUTH TLS` | TLS from the first byte |
| Reference | [RFC 4217](https://www.rfc-editor.org/rfc/rfc4217) | Usage outside RFC 4217 |

```text
C: AUTH TLS          ask for encryption of the control connection
S: 234               accepted: the TLS negotiation starts
C: PBSZ 0            prerequisite required before PROT (0 with TLS)
C: PROT P            P (private): ALSO encrypt the data connection
C: USER alice        what follows travels encrypted
```

`PROT C` (*clear*) leaves the data in clear, and that is the starting state of the data connection: without `PROT P`, only the control is protected.

The control being encrypted, a firewall can no longer read there the port announced by `PASV` to open it on the way: the passive port range must be opened in advance.

## In practice

[`curl`](https://curl.se/docs/manpage.html) is a command-line program that transfers data by address. It uses passive mode by default.

```bash
# lists the folder; -u: account (the password is asked)
# --ssl-reqd: explicit FTPS, gives up if the server refuses encryption
curl --ssl-reqd -u alice ftp://www.example.test/
# retrieves report.txt; -O: keeps the same name locally
curl --ssl-reqd -u alice -O ftp://www.example.test/report.txt
# sends a file; -T: file to deposit (the trailing / designates a folder)
curl --ssl-reqd -u alice -T report.txt ftp://www.example.test/drop/
# ftps://: implicit mode
curl -u alice ftps://www.example.test/
# -P -: active mode, with the address of the control connection
curl --ssl-reqd -u alice -P - ftp://www.example.test/
```

> **Pitfall:** without `--ssl-reqd`, an `ftp://` address sends the password in clear.

## Comparing FTP, FTPS, SFTP and SCP

| | FTP | FTPS | SFTP | SCP (`scp` command) |
|---|---|---|---|---|
| Relies on | TCP | FTP and TLS | SSH | SSH |
| Encryption | None | TLS | SSH | SSH |
| Connections | Two | Two | One | One |
| Ports | 21 and data | 21 or 990, and data | 22 | 22 |
| Server identity | Not checked | Certificate | Host key | Host key |
| Browsing folders | Yes | Yes | Yes | No |
| Firewall and NAT | Delicate | More delicate | Simple | Simple |
| Use | Old public files | Partners who require it | Default choice | Quick copy |

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| FTP on the Internet | Readable password | SFTP, or FTPS |
| Confusing FTPS and SFTP | Neither the same protocol nor the same port | Ask which one the server offers |
| TLS on the control only | Readable files | `PROT P` |
| Disabling certificate verification | An impostor is accepted ([see why](/?c=securite&s=cybersecurite&p=desactiver-la-verification-tls)) | Fix the certificate |
| Image or archive in ASCII | Damaged file | Binary transfer |
| Connection established but listing stuck | The data connection does not get through | Try passive, check the port range |

## Best practices

- Choose SFTP when the server allows it.
- Otherwise, require FTPS with `PROT P` on the server side and `--ssl-reqd` on the client side.
- Restrict the passive port range and open it in the firewall.

## Key Takeaways

| To remember | Detail |
|---|---|
| Two connections | Control (21) and data |
| Passive | The client opens both: gets through home routers better |
| FTP | Everything in clear |
| FTPS | FTP and TLS; explicit (21) or implicit (990) |
