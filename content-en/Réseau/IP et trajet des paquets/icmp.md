---
order: 6
---

# ICMP, the service messages

[IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets) guarantees nothing, but it can warn. **ICMP** (*Internet Control Message Protocol*) carries these warnings and test requests ([RFC 792](https://www.rfc-editor.org/rfc/rfc792), an Internet reference document).

An ICMP message travels **inside an IP packet** and bears a **type** (the family) and a **code** (the detail).

```text
[ IP header (protocol 1) ][ type | code | checksum | data ]
```

| ICMPv4 type | Name | Meaning |
|---|---|---|
| 8 | Echo request | "Are you there?" |
| 0 | Echo reply | "Yes" |
| 3 | Destination unreachable | The packet could not be delivered |
| 5 | Redirect | "Go through this router instead" |
| 11 | Time exceeded | The TTL fell to 0 |

A **router** is a device that links networks; the **TTL** is the counter of [remaining relays](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#ttl) of a packet.

## Echo

The `ping` command sends an echo request and measures the reply time.

```bash
# -c 1: a single send; 127.0.0.1: the loopback, the machine itself
ping -c 1 127.0.0.1
```

```text
PING 127.0.0.1 (127.0.0.1) 56(84) bytes of data.
64 bytes from 127.0.0.1: icmp_seq=1 ttl=64 time=0.039 ms

--- 127.0.0.1 ping statistics ---
1 packets transmitted, 1 received, 0% packet loss, time 0ms
rtt min/avg/max/mdev = 0.039/0.039/0.039/0.000 ms
```

| Piece | Meaning |
|---|---|
| `56(84)` | 56 bytes of data (a **byte** is 8 bits), 84 with the ICMP (8) and IP (20) headers |
| `icmp_seq=1` | Number of the send, to spot a loss |
| `ttl=64` | TTL remaining on the received reply |
| `time=0.039 ms` | Round trip, in milliseconds |
| `0% packet loss` | Share of requests left without reply |
| `rtt` | *Round-Trip Time*: minimum, average, maximum and dispersion |

A reply proves that the machine is reachable. No reply does not prove the opposite: a setting or a firewall (traffic filter) can ignore requests.

## Destination unreachable

Type 3 specifies why, through its code.

| Code | Meaning | Who usually sends it |
|---|---|---|
| 0 | Network unreachable | A router with no route to that network |
| 1 | Host unreachable | The last router, which gets no reply from the machine |
| 2 | Protocol unreachable | The destination does not handle this protocol |
| 3 | **Port** unreachable (the number of a program) | The destination: no program is waiting there |
| 4 | Fragmentation needed but forbidden | A router ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) |

The message contains the start of the faulty packet (its header and at least 8 bytes of data), which lets the sender find the exchange concerned. No ICMP **error** message is sent about another ICMP error message, to avoid loops (an echo request, however, can cause one).

## Time exceeded

Type 11 has two codes.

| Code | Case |
|---|---|
| 0 | TTL fell to 0 on the way |
| 1 | Reassembly time of a cut packet exceeded |

The first serves to discover the path: a packet is sent with a TTL of 1, then 2, then 3, and each router reports itself in turn. This is the principle of [`tracepath`](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#the-reply).

```text
TTL 1  -->  router 1 replies "time exceeded"
TTL 2  ----------> router 2 replies "time exceeded"
TTL 3  -----------------> the destination replies
```

## ICMPv6

[IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) has its own version ([RFC 4443](https://www.rfc-editor.org/rfc/rfc4443)), indicated by protocol number 58. It has a broader role: without it, IPv6 does not work.

| ICMPv6 type | Meaning |
|---|---|
| 1 | Destination unreachable |
| 2 | **Packet Too Big** |
| 3 | Time exceeded |
| 4 | Parameter problem (incomprehensible header) |
| 128, 129 | Echo request and reply |
| 133 to 136 | [Neighbor and router discovery](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins#neighbor-discovery-ndp) |

Types 0 to 127 signal errors, those from 128 to 255 are informational messages.

## Filtering ICMP

Blocking all ICMP "for safety" breaks useful functions. For traffic crossing an IPv6 firewall, [RFC 4890](https://www.rfc-editor.org/rfc/rfc4890) recommends **not** dropping the following messages.

| IPv6 message to let through | If you block it |
|---|---|
| Destination unreachable (type 1) | Programs wait until timeout instead of failing fast |
| Packet Too Big (type 2) | Large sends stay stuck without error |
| Time exceeded, code 0 (type 3) | Loops become invisible |
| Parameter problem, codes 1 and 2 (type 4) | Header errors go unnoticed |
| Echo (128, 129) | The reachability test no longer works |

In IPv4, the "fragmentation needed" message (type 3, code 4) must likewise reach the sender.

On Linux, the `icmp_echo_ignore_all` setting makes IPv4 echo requests be ignored ([manual](https://man7.org/linux/man-pages/man7/icmp.7.html)).

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| "No reply to ping, so the machine is off" | The echo can be filtered | Also try the targeted service |
| Blocking all ICMP at the firewall | MTU discovery and IPv6 fail | Filter by type |
| Believing an ICMP redirect without checking | A malicious neighbor can divert traffic | Disable it on servers that do not need it |
| Believing `ping` measures transfer speed | It measures a delay, on small packets | Measure throughput with another tool |

## Best practices

- Read the exact message: "network unreachable", "host unreachable" and "port unreachable" designate three different failures.
- Allow at least the ICMP errors needed for operation.
- Limit the rate of replies rather than forbidding everything.

## Key Takeaways

| To remember | Detail |
|---|---|
| Role | Signal problems and test reachability |
| `ping` | Echo, with round-trip time |
| Time exceeded | Basis of path discovery |
| IPv6 | ICMPv6 is indispensable, neighbors included |
