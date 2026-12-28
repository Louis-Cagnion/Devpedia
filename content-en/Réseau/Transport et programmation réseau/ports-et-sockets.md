---
order: 1
---

# Ports and sockets

A server receives, on the same IP address, requests intended for different programs. This chapter explains how they are sorted.

## The port

A **port** is a number from 0 to 65535 (it fits in 16 **bits**, digits each 0 or 1) placed in the transport [header](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip#encapsulation-on-the-common-thread), the information that precedes the data. Each send carries two: the **source** port (the sender) and the **destination** port (the target program).

The IP address is that of a building, the port that of an apartment. **TCP** (reliable transport) and **UDP** (transport with no guarantee) each count their own ports: port 53 in TCP and port 53 in UDP are two different doors.

```text
  request to server 203.0.113.10
                                  +--> port 22 : SSH program (remote session)
  packet --> IP address ----------+--> port 443: encrypted web program
                                  +--> port 53 : name program (DNS)
```

[DNS](/?c=reseau&s=services-reseau&p=dns-resolution) translates a name like `www.example.test` into an IP address.

## The ranges

The [IANA](https://www.iana.org/assignments/service-names-port-numbers/), the body that keeps the Internet number registries, splits ports into three ranges ([RFC 6335](https://www.rfc-editor.org/rfc/rfc6335), an official Internet document).

| Range | Name | Use |
|---|---|---|
| 0 to 1023 | System Ports (the "well-known" ones) | Classic services, assigned by the IANA |
| 1024 to 49151 | User Ports (the "registered" ones) | Assigned on request to applications |
| 49152 to 65535 | Dynamic Ports | Never assigned: free |

| Port | Service | Transport |
|---|---|---|
| 22 | SSH, encrypted connection to a remote machine | TCP |
| 53 | DNS, names | UDP and TCP |
| 80 | HTTP, the protocol of web pages | TCP |
| 443 | HTTPS, encrypted HTTP | TCP, and UDP for [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic) |

A client does not choose its source port: the system takes a free one, called **ephemeral** (used for the time of one exchange). By default Linux picks it between 32768 and 60999, the `ip_local_port_range` setting ([kernel documentation](https://docs.kernel.org/networking/ip-sysctl.html), the kernel being the heart of the system). This range differs from the IANA's.

```bash
# Display the ephemeral port range of this Linux machine
cat /proc/sys/net/ipv4/ip_local_port_range
```

```text
32768	60999
```

On Linux, reserving a port below 1024 requires administrator rights by default (the `ip_unprivileged_port_start` setting). A test without those rights, in [Python](/?c=langages&s=python&p=python) (a programming language), after creating a socket (defined below):

```python
import socket                        # standard socket library

sock = socket.socket()               # a TCP socket
sock.bind(("127.0.0.1", 80))         # reserve port 80
```

```text
PermissionError: [Errno 13] Permission denied
```

`127.0.0.1` is the [loopback](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#port-localhost-two-notions-to-know) address: the machine talks to itself.

## The four-tuple of a connection

A web server has only one port 443, and yet thousands of clients talk to it at the same time. A TCP connection is identified by **four** values ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293)): address and port on each side.

| Connection | Source address | Source port | Destination address | Destination port |
|---|---|---|---|---|
| Tab 1 | `192.168.1.10` | 50000 | `203.0.113.10` | 443 |
| Tab 2 | `192.168.1.10` | **50001** | `203.0.113.10` | 443 |
| Other computer | **`192.168.1.20`** | 50000 | `203.0.113.10` | 443 |

A single different value is enough: these are three distinct connections. This is also what the [home router with NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat#the-translation-table) uses, replacing the private address and sometimes the port.

## The socket

A **socket** is the access point to the network that the system gives a program. The program writes into it and reads from it; the system takes care of the packets. It is a [file descriptor](/?c=langages&s=c&p=appels-systeme-et-descripteurs), that is, a number designating an open resource.

```text
 program  <--- writes / reads --->  socket  <--->  system (TCP or UDP, then IP)  <--->  network
```

| Socket type | Name in Python | Transport |
|---|---|---|
| Stream | `SOCK_STREAM` | TCP |
| Datagram (separate message) | `SOCK_DGRAM` | UDP |

A server **binds** its socket to an address and a port (`bind`), so that people know where to reach it. The full cycle on the server side is detailed in [Sockets and Non-Blocking I/O](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante#the-lifecycle-of-a-server-socket), and complete programs in [Making two programs talk](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp).

## Reading `ss`

The Linux [`ss`](https://man7.org/linux/man-pages/man8/ss.8.html) command lists the machine's sockets. It is typed in a [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal).

| Option | Effect |
|---|---|
| `-t` | TCP sockets |
| `-u` | UDP sockets |
| `-l` | Only those that **listen** (wait for requests) |
| `-a` | All, listening or not |
| `-n` | Display numbers, without translating them into service names |
| `-p` | Indicate the owning program |

Output captured with a TCP server on port 8472 and a UDP server on port 8471, the other lines removed by `grep` (a filter that keeps the lines containing a text):

```bash
# -t TCP, -u UDP, -l listening, -n numeric; grep keeps ports 8471 to 8479
ss -tuln | grep ':847'
```

```text
udp   UNCONN 0      0          127.0.0.1:8471       0.0.0.0:*
tcp   LISTEN 0      128        127.0.0.1:8472       0.0.0.0:*
```

| Column | Example | Meaning |
|---|---|---|
| Netid | `tcp` | Transport |
| State | `LISTEN` | Listening (TCP); `UNCONN`: connectionless (UDP) |
| Recv-Q, Send-Q | `0`, `128` | On a listening socket: pending connections, and maximum size of that queue |
| Local Address:Port | `127.0.0.1:8472` | Address and port on this side |
| Peer Address:Port | `0.0.0.0:*` | Correspondent: none for now |

With `-p`, `ss` adds the program and its number (the **PID**, identifier of a [process](/?c=langages&s=c&p=processus), a running program):

```text
users:(("python3",pid=1234,fd=3))
```

`1234` is an example; `fd=3` is the socket's descriptor.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Believing a port has only one user at a time | Thousands of connections share the server's port 443 | Think with the four values |
| `Address already in use` at launch | The port is already reserved, or an old connection lingers | Search with `ss -tlnp`, see [`TIME-WAIT`](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#reset-and-time-wait) |
| Listening on `0.0.0.0` (all addresses) out of habit | The whole network can reach the program | Listen on `127.0.0.1` while developing |
| Picking a port below 1024 for a test | Administrator rights are needed | Take a port above |
| Believing an "open" port is safe | The program behind it may be vulnerable | Expose only what is necessary ([firewall](/?c=infrastructure-devops&s=administration-systeme&p=pare-feu-ufw-firewalld)) |

## Best practices

- Make a program's port configurable, with a default outside the system range.
- Check with `ss -tln` what the machine is really listening on, rather than assuming.
- Do not hard-code an ephemeral port: it changes on every run.

## Key Takeaways

| To remember | Detail |
|---|---|
| Port | Number from 0 to 65535 that designates a program |
| Ranges | 0-1023 system, 1024-49151 user, 49152-65535 dynamic |
| TCP connection | Four values: two addresses, two ports |
| Socket | Network access point given to the program |
| `ss` | Lists sockets and their state |
