---
order: 2
---

# DNS: resolving a name

Machines reach each other by numbers (`203.0.113.10`), humans remember names (`www.example.test`). The **DNS** (*Domain Name System*, [RFC 1034](https://www.rfc-editor.org/rfc/rfc1034), an Internet reference document) is the distributed directory that does the translation. **Resolving** a name means finding what corresponds to it.

## The name tree

A name reads from right to left, like a path in a tree whose top is the **root**.

```text
                         . (root)
              +-------------+-------------+
             com           org           test
              |                           |
           example                      example
              |                           |
             www                         www        ->  www.example.test.
```

| Part of `www.example.test.` | Name |
|---|---|
| The final dot | The root, almost always implied |
| `test` | Top-level domain (**TLD**) |
| `example` | Domain, inside `test` |
| `www` | Name inside `example.test` |

| Rule ([RFC 1035](https://www.rfc-editor.org/rfc/rfc1035)) | Limit |
|---|---|
| A piece between two dots (**label**) | 63 bytes at most (a **byte**: 8 bits, here one character) |
| The whole name | 255 bytes at most |
| Uppercase and lowercase | Equivalent |

A **zone** is the part of the tree that one organization manages; it may **delegate** a branch to another.

Names ending in `.test` and `example.com` are reserved for testing and examples ([RFC 6761](https://www.rfc-editor.org/rfc/rfc6761)).

## Resolver, root, authoritative servers

No server knows all names: each knows whom to refer to.

| Actor | Role |
|---|---|
| **Local resolver** (*stub resolver*) | The piece of the system that asks the question and waits for the complete answer |
| **Recursive resolver** | Does all the work on behalf of the computer (that of the home router, the access provider or a public service) and keeps the answers |
| **Root servers** | Know the servers of each TLD |
| **TLD servers** | Know the servers of each domain |
| **Authoritative server** | Holds the zone's data and gives the answer ([RFC 9499](https://www.rfc-editor.org/rfc/rfc9499), the DNS vocabulary) |

```text
computer --(1) www.example.test? --> recursive resolver
                                       |--(2)--> root       "see the test servers"
                                       |--(3)--> test       "see those of example.test"
                                       |--(4)--> authority  "203.0.113.10"
computer <--(5) 203.0.113.10 -------- resolver (which remembers the answer)
```

The computer asks for a complete answer (**recursive** question); the resolver, for its part, follows the referrals one by one (**iterative** questions). Questions usually go through port `53` over [UDP or TCP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) (the two Internet transports).

## The hosts file first

Before querying the DNS, the system ordinarily consults a local file, **hosts**, which manually associates addresses with names. Its location, the order of sources on Linux (`/etc/nsswitch.conf`) and how to modify it are in [the hosts file](/?c=infrastructure-devops&s=infrastructure&p=environnement-local-php-sql-server#the-hosts-file-giving-127-0-0-1-a-name).

| Command | What it queries |
|---|---|
| `getent hosts name` | The system's sources, in their order (hosts file included) |
| `dig name` | A DNS server; `dig` does not read the hosts file itself |
| `nslookup name` | A DNS server; also present on Windows |

```bash
# address of the name "localhost", as programs see it
getent hosts localhost
```

So the answer of `dig` comes from the server queried. An exception to know: on a system using `systemd-resolved` (a local resolution service), that local server also reads the hosts file by default ([manual](https://man7.org/linux/man-pages/man5/resolved.conf.5.html)).

## dig

[`dig`](https://bind9.readthedocs.io/en/latest/manpages.html) (*Domain Information Groper*) sends a DNS question and displays the detailed answer. Network access is required.

```bash
# simple question: IPv4 addresses (type A) of the name, answer only
# +noall: display nothing; +answer: except the answer section
dig +noall +answer example.com A

# redo the path root -> TLD -> authority yourself
dig +trace example.com

# query a specific server (here the home router of the common thread)
dig @192.168.1.1 www.example.test
```

Output of the first command, captured on 28/12/2026 (addresses and duration change from one time to another):

```text
example.com.        157    IN    A    172.66.147.243
example.com.        157    IN    A    104.20.23.154
```

| Column | Example | Meaning |
|---|---|---|
| Name | `example.com.` | The question |
| Lifetime | `157` | Seconds during which the answer may be kept |
| Class | `IN` | Internet |
| Type | `A` | An IPv4 address ([the types](/?c=reseau&s=services-reseau&p=dns-enregistrements-et-cache)) |
| Value | `172.66.147.243` | The answer |

The second command shows the steps: the root servers (`a.root-servers.net.` to `m.root-servers.net.`), then those of `com`, then those of the domain. The third assumes a home router and a name that do not exist: it is an illustration.

| Answer status | Meaning |
|---|---|
| `NOERROR` | The question was processed (the answer may be empty) |
| `NXDOMAIN` | This name does not exist |
| `SERVFAIL` | The server failed to answer |
| `REFUSED` | The server refuses to answer |

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Testing with `dig` a name written in hosts | The answer depends on the server queried, which may ignore that file | Test with `getent hosts`, which follows the system's order |
| Forgetting an old line in hosts | It overrides DNS | Comment it out with `#` after the test |
| Concluding "the Internet is down" | The address answers but not the name: the failure is DNS | Compare access by address and by name |
| Believing a name designates a single machine | Several addresses may be returned | Read the whole answer |

## Best practices

- Use reserved names in examples (`.test`, `example.com`).
- Note which server was queried: two resolvers may answer differently.
- Read the status before the answer.

## Key Takeaways

| To remember | Detail |
|---|---|
| Role | Translate a name into an address |
| Structure | A tree read from right to left, split into zones |
| Path | Root, TLD, authoritative server, followed by the recursive resolver |
| Local priority | The hosts file usually comes before DNS |
| Tools | `getent`, `dig`, `nslookup` |
