---
order: 5
---

# ARP and IPv6 neighbor discovery

The client of our [common thread](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) knows the router's IP address, `192.168.1.1`. But to hand it a [frame](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) (the message of the local network), it needs its **MAC address** (the number of its network card). This chapter explains how it finds it.

## Two addresses to connect

| Address | Scope | Used to |
|---|---|---|
| **IP** (for example `192.168.1.1`) | End to end | Say **who** we want to reach ([fundamentals](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)) |
| **MAC** (for example `00:00:5e:00:53:01`) | The local network only | Say **to which card** to hand the frame |

A machine on the **same network** is reached directly: we look for its MAC. A machine on **another network** is not reached directly: we look for the MAC of the gateway (the router), and the destination IP stays that of the server.

```text
destination 192.168.1.20 (same network)  -->  look for the MAC of 192.168.1.20
destination 203.0.113.10 (elsewhere)     -->  look for the MAC of 192.168.1.1 (the router)
```

## ARP

**ARP** (*Address Resolution Protocol*) answers the question "which card has this IPv4 address?" ([RFC 826](https://www.rfc-editor.org/rfc/rfc826), an Internet reference document). **IPv4** is version 4 of the IP protocol, that of the addresses with four numbers.

```text
client 192.168.1.10                          router 192.168.1.1
     |                                              |
     |  frame to ff:ff:ff:ff:ff:ff (broadcast)      |
     |  "who has 192.168.1.1? tell .10"  ---------->|  (the whole local network receives)
     |                                              |
     |<---  "192.168.1.1 is at 00:00:5e:00:53:01"   |  (reply to .10 only)
     |                                              |
     +-- records the pair in its table, then sends the frame
```

**Broadcast** is a send to all cards of the local network. The reply goes to the only machine that asked.

| Field of the ARP message | Question (request) | Reply |
|---|---|---|
| Operation | 1 (request) | 2 (reply) |
| Sender MAC | `00:00:5e:00:53:10` | `00:00:5e:00:53:01` |
| Sender IP | `192.168.1.10` | `192.168.1.1` |
| Target MAC | Unknown, that is what is sought | `00:00:5e:00:53:10` |
| Target IP | `192.168.1.1` | `192.168.1.10` |

The recipient of the request records the sender's pair on the way: it will need it to reply. The table filled this way is the **ARP cache**: a temporary memory of IP and MAC pairs, which avoids asking again for every frame.

## Neighbor discovery (NDP)

**IPv6** (version 6 of IP, whose addresses are written with hexadecimal groups separated by `:`) does not use ARP. It uses **NDP** (*Neighbor Discovery Protocol*, [RFC 4861](https://www.rfc-editor.org/rfc/rfc4861)). NDP messages are carried by **ICMPv6**, the protocol of IPv6 service messages.

To look for a MAC, NDP does not send to everyone: it sends to a **group** (**multicast**: a send only to the machines registered in that group). This group is computed from the last 24 bits of the address sought.

```text
address sought       : fe80::20
solicited group      : ff02::1:ff00:20      (fixed prefix + last 24 bits)
MAC of the frame     : 33:33:ff:00:00:20    (33:33 + last 4 bytes of the group)

client --- neighbor solicitation ("who has fe80::20?") ---> group
client <-- neighbor advertisement ("it's me, MAC ...:20") - neighbor
```

| NDP message | ICMPv6 number | Role |
|---|---|---|
| Router solicitation | 133 | "Is there a router?" |
| Router advertisement | 134 | The router gives its parameters |
| **Neighbor solicitation** | 135 | "Who has this address?" |
| **Neighbor advertisement** | 136 | "It's me, here is my MAC" |

A **link-local** address starts with `fe80::` and is only valid on the local network. [RFC 4862](https://www.rfc-editor.org/rfc/rfc4862) specifies that a machine builds it on its own at startup, then checks with a neighbor solicitation that no other one already uses it (**duplicate address detection**). The translation of the group into the `33:33:...` MAC comes from [RFC 2464](https://www.rfc-editor.org/rfc/rfc2464).

| Criterion | ARP (IPv4) | NDP (IPv6) |
|---|---|---|
| Sending the request | Broadcast to all | Multicast to the solicited group |
| Transport | Directly in the frame | In ICMPv6, thus in an IPv6 packet |
| Also finds routers | No | Yes |

## Reading the neighbor table

On Linux, the ARP table and the NDP table are read with `ip`, without special rights.

```bash
# neigh (neighbour): the table of IP address / MAC address pairs
ip neigh

# -6: show only IPv6 neighbors
ip -6 neigh
```

Example output (documentation values):

```text
192.168.1.1 dev eth0 lladdr 00:00:5e:00:53:01 REACHABLE
192.168.1.20 dev eth0 lladdr 00:00:5e:00:53:20 STALE
fe80::1 dev eth0 lladdr 00:00:5e:00:53:01 router REACHABLE
```

| Piece | Meaning |
|---|---|
| `192.168.1.1` | The neighbor's IP address |
| `dev eth0` | The network card through which it is reached |
| `lladdr` | *Link layer address*: its MAC address |
| `router` | This neighbor is a router |
| Final state | The degree of confidence in the pair |

| State | Meaning |
|---|---|
| `INCOMPLETE` | The request has gone, no reply yet |
| `REACHABLE` | The neighbor was reached recently |
| `STALE` | Known pair but no longer checked; it will be rechecked on use |
| `DELAY`, `PROBE` | Check pending, then in progress |
| `FAILED` | No reply after the attempts |
| `PERMANENT` | Entry set by hand, without expiry |

Detail in the [`ip neighbour` manual](https://man7.org/linux/man-pages/man8/ip-neighbour.8.html).

## ARP spoofing

ARP and NDP **do not check who answers**. A machine on the local network can therefore answer in place of another, for example "I am the router".

```text
normal:         client ----------------------> router ---> Internet
spoofing:       client ---> rogue machine ---> router ---> Internet
                            (it reads or alters on the way)
```

This is **ARP spoofing**, a form of [man-in-the-middle attack](/?c=securite&s=cybersecurite&p=desactiver-la-verification-tls) (a third party slips between two correspondents). It assumes that the attacker is already on the same local network. [RFC 4861](https://www.rfc-editor.org/rfc/rfc4861) reports the same risk for NDP.

| Defense | Effect |
|---|---|
| Encrypt exchanges (HTTPS for the web, [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) for remote access) | The interceptor does not read the content and cannot pose as the server without an alert |
| Separate networks ([VLAN](/?c=reseau&s=bases-et-reseau-local&p=vlan)) | Reduces the number of neighbors able to attack |
| Control who joins the network | A solid Wi-Fi password, no free wall socket |

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Looking for the MAC of the remote server | ARP does not leave the local network | Look at the MAC of the gateway |
| Reading `STALE` as a failure | It is a normal state after a while without traffic | Worry about a persistent `FAILED` or `INCOMPLETE` |
| Blocking all ICMPv6 in a firewall (the network traffic filter) | NDP stops working | Let messages 133 to 136 through on the local network |
| Trusting the ARP table | It accepts unverified replies | Encrypt, do not rely on the MAC |

## Best practices

- Faced with an unreachable machine, read `ip neigh`: a `FAILED` state indicates that the card does not answer on the local network.
- Do not ignore an alert on a server's identity (certificate of a site, key of an SSH server): it may signal an interception.
- Administer networks carrying sensitive data with VLANs.

## Key Takeaways

| To remember | Detail |
|---|---|
| Goal | Find the MAC corresponding to a neighboring IP |
| IPv4 | ARP: broadcast request, direct reply |
| IPv6 | NDP, in ICMPv6, by multicast |
| Outside the network | We look for the MAC of the gateway |
| Risk | No identity check: spoofing possible |
