---
order: 8
---

# MTU and fragmentation

Each network limits the size of what it carries at once. When a [packet](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet) (a block of data with its IP header) exceeds this limit, it must be cut up or a smaller one sent.

## MTU

The **MTU** (*Maximum Transmission Unit*) is the size of the largest IP packet a link can carry, in **bytes** (groups of 8 bits). On [Ethernet](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs#the-frame-field-by-field), it is usually 1500.

| Value | Meaning | Reference |
|---|---|---|
| 1500 | Usual Ethernet MTU | [RFC 894](https://www.rfc-editor.org/rfc/rfc894) (an RFC is an Internet reference document) |
| 1280 | Minimum MTU required of every IPv6 link | [RFC 8200](https://www.rfc-editor.org/rfc/rfc8200) |
| 68 | Size every IPv4 device must be able to forward without cutting | [RFC 791](https://www.rfc-editor.org/rfc/rfc791) |
| 576 | Packet size every IPv4 machine must be able to receive | [RFC 791](https://www.rfc-editor.org/rfc/rfc791) |

The **path MTU** is the smallest MTU met between the source and the destination. A **tunnel** (a packet carried inside another, for example for an encrypted private network) adds headers and therefore lowers it.

```text
client --(1500)-- box --(1400)-- router --(1500)-- server
                        ^^^^^^ the path has an MTU of 1400
```

```bash
# Shows the cards and their MTU (here the loopback, the machine itself)
ip link show lo
```

```text
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN [...]
```

## IPv4 fragmentation

In IPv4, a source or a router can cut a packet into **fragments**, each with its header. **Only the destination** reassembles them.

| Header field | Role |
|---|---|
| Identification | The same number for all fragments of a packet |
| **MF** flag (*More Fragments*) | "More fragments follow" |
| **Offset** | Position of the data in the original packet, in blocks of 8 bytes |
| **DF** flag (*Don't Fragment*) | Forbids cutting |

Example: a 4000-byte packet (20 of header, 3980 of data) on a link with MTU 1500.

| Fragment | Data | Header + data | Offset | MF |
|---|---|---|---|---|
| 1 | 1480 bytes | 1500 | 0 | 1 |
| 2 | 1480 bytes | 1500 | 185 (1480 / 8) | 1 |
| 3 | 1020 bytes | 1040 | 370 (2960 / 8) | 0 |

This cutting is expensive: losing a single fragment loses the whole packet, and the reassembly delay eventually expires.

## No fragmentation by IPv6 routers

In [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6), **a router never cuts**. Too big, the packet is dropped and the router replies *Packet Too Big* with the link's MTU, by [ICMPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#icmpv6) (the service messages of IPv6). The source alone can cut, with an extra header.

| Case | IPv4 | IPv6 |
|---|---|---|
| Who can cut | The source and routers | The source only |
| Packet too big on the way | Cut, except with DF | Dropped, with a message to the source |
| Minimum MTU | 68 | 1280 |

## MTU discovery

To avoid cutting, the sender looks for the path MTU: this is **Path MTU Discovery** ([RFC 1191](https://www.rfc-editor.org/rfc/rfc1191) in IPv4, [RFC 8201](https://www.rfc-editor.org/rfc/rfc8201) in IPv6).

```text
1. the sender sends 1500 bytes, with DF (in IPv4)
2. a router with a 1400 link drops the packet
3. it replies: "too big, MTU 1400" (ICMP type 3 code 4, or Packet Too Big)
4. the sender now sends packets of 1400
```

A size can be tested with `ping` ([manual](https://man7.org/linux/man-pages/man8/ping.8.html)). You have to subtract 28 bytes from the MTU: 20 of IPv4 header and 8 of [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp).

```bash
# -M do: forbid cutting; -s 1472: 1472 bytes of data, that is 1500 in total
ping -c 1 -M do -s 1472 192.0.2.1

# One more byte exceeds the MTU of 1500
ping -c 1 -M do -s 1473 192.0.2.1
```

The second command, on a card with MTU 1500, prints without even sending the packet:

```text
ping: local error: message too long, mtu=1500
```

`192.0.2.1` is a documentation address, which does not answer: replace it with a real machine to measure a path. [`tracepath`](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#the-reply) also displays the MTU found (`pmtu`).

This discovery depends on ICMP messages. If a firewall (traffic filter) blocks them, large packets vanish without error: this is the **black hole** ([RFC 2923](https://www.rfc-editor.org/rfc/rfc2923)). The connection opens, then freezes at the first large transfer. A fallback method probes increasing sizes without relying on ICMP ([RFC 4821](https://www.rfc-editor.org/rfc/rfc4821), [RFC 8899](https://www.rfc-editor.org/rfc/rfc8899)).

TCP (reliable transport) also limits the size of its blocks, the **MSS** (*Maximum Segment Size*): at most 1460 bytes on a 1500 link in IPv4 (20 of IP header and 20 of TCP header).

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Small requests succeed, large transfers freeze | MTU black hole | Test with `ping -M do`, reducing the size |
| Blocking all ICMP messages | Discovery no longer works | Let "too big" through |
| Forgetting the cost of a tunnel | It reduces the available room | Lower the MTU of the tunnel card |
| Raising the MTU of a single machine | The others do not support it | Set it across the whole network, devices included |

## Best practices

- Keep 1500 on Ethernet as long as no precise reason imposes another value.
- Check the path MTU when a tunnel or a [VPN](/?c=reseau&s=reseaux-en-production&p=vpn) (private network through another) is involved.
- Avoid fragmentation: send UDP messages (transport without cutting or retransmission) smaller than the path MTU.

## Key Takeaways

| To remember | Detail |
|---|---|
| MTU | Maximum size of a packet on a link; 1500 on Ethernet |
| IPv4 | Fragmentation possible, reassembly on arrival |
| IPv6 | Never by routers, minimum 1280 |
| Discovery | Through ICMP "too big" messages; blocking them creates a black hole |
