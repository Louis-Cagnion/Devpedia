---
order: 5
---

# The journey of a packet, there and back

The client `192.168.1.10` requests a page from the server `203.0.113.10` ([common thread](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local)). This chapter follows the packet hop by hop, then the reply.

## Encapsulation

An IP **packet** carries data, and itself travels inside a **frame** (the local network's message, with MAC addresses, that is, the numbers of the network cards). Adding one envelope around another like this is [encapsulation](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip#encapsulation-on-the-common-thread).

```text
[ Ethernet frame [ IP packet [ TCP segment [ HTTP request ] ] ] ]
```

**TCP** is the reliable transport protocol, **HTTP** that of web pages.

## IP header

The **header** is the series of information placed in front of the data. The IPv4 one is at least 20 bytes (a **byte** is 8 bits) ([RFC 791](https://www.rfc-editor.org/rfc/rfc791)).

| IPv4 field | Role |
|---|---|
| Version | 4 |
| Header length | The header may contain options |
| Type of service | Priority hint |
| Total length | Packet size, 65,535 bytes at most |
| Identification, flags, fragment offset | Splitting of a packet that is too big ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) |
| **TTL** | Lifetime, in number of hops |
| **Protocol** | What the data contains: 1 ICMP, 6 TCP, 17 UDP ([registry of the IANA](https://www.iana.org/assignments/protocol-numbers/), the body that manages Internet numbers) |
| Checksum | Detects corruption of the header |
| Source address | `192.168.1.10` |
| Destination address | `203.0.113.10` |

**ICMP** carries the [service messages](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp), **UDP** is a transport with no guarantee. The [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) header is 40 bytes: the TTL is called *Hop Limit* there, the protocol field *Next Header*, and it has no checksum ([RFC 8200](https://www.rfc-editor.org/rfc/rfc8200)).

## From router to router

The client first looks at its [routing table](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage): `203.0.113.10` is not on its network, it must go through the gateway `192.168.1.1`. It looks for the gateway's MAC using [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins), then sends.

At each **hop** (passage through a router), the router does the same thing:

| Step | Router action |
|---|---|
| 1 | Receives the frame addressed to its MAC and removes the envelope |
| 2 | Reads the destination IP address |
| 3 | Decreases the TTL by 1 and recalculates the checksum |
| 4 | Looks for the route with the longest prefix |
| 5 | Builds a **new** frame to the next hop and sends it |

```text
   network A                 network B                  network C
 client ------------> box ------------> router --------------> server

 frame 1: client MAC -> box MAC
 frame 2: box MAC (provider side) -> router MAC
 frame 3: router MAC -> server MAC
```

| Hop | Source to destination MAC | Source to destination IP | TTL (if 64 at start) |
|---|---|---|---|
| Client to box | `...53:10` to `...53:01` | `192.168.1.10` to `203.0.113.10` | 64 |
| Box to router | `...53:02` to `...53:a1` | `198.51.100.20` to `203.0.113.10` | 63 |
| Router to server | `...53:a2` to `...53:b1` | `198.51.100.20` to `203.0.113.10` | 62 |

The **MACs change** on each network. The **IPs stay**, except here at the box, which replaces the private address with its public address `198.51.100.20`: this is [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat). On the Internet, there are far more routers; this diagram keeps one.

A Linux router only forwards packets between its cards if the [`ip_forward`](https://docs.kernel.org/networking/ip-sysctl.html) setting is enabled.

## TTL

The **TTL** (*Time To Live*) is an 8-bit counter (255 at most). Each router decreases it by at least 1; at 0, the packet is discarded and the sender receives a "time exceeded" message. Without it, a routing error would make a packet go round forever.

```text
 router A  -->  router B
    ^              |
    +--------------+      loop: the TTL eventually drops to 0
```

Linux sets 64 by default (the `net.ipv4.ip_default_ttl` setting). You can observe it by forcing a TTL of 1: the first router replies.

```bash
# -c 1: a single send; -t 1: TTL of 1
ping -c 1 -t 1 203.0.113.10
```

```text
From 192.168.1.1 icmp_seq=1 Time to live exceeded
```

## The reply

The server replies with a **new** packet: the addresses (and the ports, the numbers that designate programs) are swapped.

| Field | Outbound | Return |
|---|---|---|
| Source IP | `198.51.100.20` (after NAT) | `203.0.113.10` |
| Destination IP | `203.0.113.10` | `198.51.100.20`, then `192.168.1.10` after the box |
| TTL | Counted down from the client | Counted down from the server |

The return follows the routing table of each hop, **independently** of the way out: the two paths may differ. The box, which remembered the exchange, hands the reply to the right computer.

To see the hops one by one, `tracepath` sends packets with increasing TTL and notes who replies ([manual](https://man7.org/linux/man-pages/man8/tracepath.8.html)):

```bash
# -n: show addresses, without looking up their names
tracepath -n 203.0.113.10
```

```text
 1:  192.168.1.1          1.2ms
 2:  198.51.100.1         8.4ms
 3:  203.0.113.10        12.0ms reached
     Resume: pmtu 1500 hops 3 back 3
```

Illustrative output (invented addresses and durations). The last line gives the maximum size on the path ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) and the number of hops. A line without a reply does not prove a failure: a router may send nothing back.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Believing the client knows the server's MAC | It does not leave the server's network | Look at the gateway's MAC |
| Assuming the return follows the same path | Each hop decides alone | Diagnose both directions |
| Taking a number of hops for a distance | One hop can cross an ocean or a room | Measure the response time |
| Reading a silent hop as an outage | The message may be filtered or rate-limited | Check whether the following hops reply |

## Best practices

- Reason in two columns: what changes at each hop (MAC, TTL) and what stays (IP, apart from NAT).
- Before diagnosing, note the source address actually seen by the server: with NAT, it is not the computer's.
- Do not filter "time exceeded" messages: path diagnosis depends on them.

## Key Takeaways

| To remember | Detail |
|---|---|
| Per hop | New frame, TTL decreased |
| IP addresses | Kept, unless rewritten by NAT |
| TTL | Prevents endless loops |
| Return | Another packet, routed independently |
