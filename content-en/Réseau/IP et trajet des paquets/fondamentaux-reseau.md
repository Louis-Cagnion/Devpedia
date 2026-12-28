---
order: 1
---

# Network Fundamentals

A **computer network** is a set of machines connected to each other, able to exchange data. Before looking at how two programs communicate (see [Sockets and Non-Blocking I/O](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante)), you need to understand how a machine is identified on that network, and how its data finds its way to the right destination. A **router** is a device that links different networks ([switch or router](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs#switch-or-router)).

## The IP address: identifying a machine

An **IP address** (*Internet Protocol*) uniquely identifies a machine on a network, a bit like a phone number identifies a caller. The most common version, **IPv4**, is written as 4 numbers between 0 and 255, separated by dots. Each one fits in 8 **bits** (a bit is 0 or 1), that is a **byte**:

```text
192.168.1.10
 |    |  | |
 └────┴──┴─┴─ 4 blocks of 8 bits (0-255) = 32 bits total
```

> **Note:** IPv4 only allows about 4.3 billion distinct addresses (2 to the power of 32), too few for all connected devices. Its more recent version, [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) (128-bit addresses, e.g. `2001:db8::1`), lifts this limit; this chapter covers IPv4.

## The subnet mask: splitting an address into two parts

An IP address on its own does not say which machines are on the **same** local network. The **subnet mask** answers that question: it splits the IP address into a **network** part (identical for every machine on the same local network) and a **host** part (unique to each machine on that network).

```text
IP address    :  192.168.1  .  10
Mask          :  255.255.255.0
                 └─────────┘ └┘
                  network      host
                   part        part
```

| Element | Role | Example |
|---|---|---|
| Network part | Identifies the local network itself | `192.168.1` |
| Host part | Identifies one specific machine inside that network | `10` |

Two machines whose network part (once the mask is applied) is identical can talk to each other **directly**, without going through a router. If the network part differs, their data must pass through a router to reach each other.

## CIDR notation: a shorthand for the mask

Rather than writing the mask in dotted-decimal notation (`255.255.255.192`), it can be expressed as a simple count of leading 1 bits: **CIDR notation** (*Classless Inter-Domain Routing*).

```text
255.255.255.192
= 11111111.11111111.11111111.11000000  (in binary)
= 26 bits set to 1 (network part) + 6 bits set to 0 (host part)
-> written /26
```

An address is then written directly with its mask attached: `192.168.1.10/26`. This notation is the most common one in practice (network card configuration, rules of a **firewall**, the network traffic filter, or routing tables), largely preferred over the mask's dotted-decimal form.

| Decimal mask | CIDR notation | Network bits |
|---|---|---|
| `255.255.255.0` | `/24` | 24 |
| `255.255.255.128` | `/25` | 25 |
| `255.255.255.192` | `/26` | 26 |

> **Pitfall:** confusing the number after the `/` with the number of available addresses. `/26` denotes the number of **network** bits, not the number of hosts: a `/26` leaves 6 bits for the host part, i.e. 2⁶ = 64 addresses (2 of which are reserved, network and broadcast). The full calculation is in [subnets](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr).

## Private and public addresses

Not all addresses are usable everywhere. A **public** address is routed on the Internet; a **private** address is only used inside a network, and thousands of homes can use the same one.

| Block reserved for private networks | From | To |
|---|---|---|
| `10.0.0.0/8` | `10.0.0.0` | `10.255.255.255` |
| `172.16.0.0/12` | `172.16.0.0` | `172.31.255.255` |
| `192.168.0.0/16` | `192.168.0.0` | `192.168.255.255` |

These three blocks come from [RFC 1918](https://www.rfc-editor.org/rfc/rfc1918) (an **RFC** is a reference document that defines the rules of the Internet). Other blocks have a particular use:

| Block | Use |
|---|---|
| `127.0.0.0/8` | The **loopback**: the machine talks to itself (`127.0.0.1`) |
| `169.254.0.0/16` | **Link-local** address, valid on the local network only, which a machine can give itself without configuration ([RFC 3927](https://www.rfc-editor.org/rfc/rfc3927)) |
| `100.64.0.0/10` | Reserved for operators, between them and their subscribers ([RFC 6598](https://www.rfc-editor.org/rfc/rfc6598)) |
| `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24` | Documentation and examples ([RFC 5737](https://www.rfc-editor.org/rfc/rfc5737)) |

A machine with a private address reaches the Internet thanks to [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat).

To see your addresses on Linux, in a [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), without special rights:

```bash
# -br: brief display, one line per card; address: the cards' addresses
ip -br address
```

Example output (documentation values):

```text
lo      UNKNOWN  127.0.0.1/8 ::1/128
eth0    UP       192.168.1.10/24 2001:db8:1:1::10/64 fe80::200:5eff:fe00:5310/64
```

| Column | Meaning |
|---|---|
| `lo`, `eth0` | The network card's name; `lo` is the loopback |
| `UP`, `UNKNOWN` | The card's state; `UNKNOWN` is usual for `lo` |
| The rest | The addresses, IPv4 and [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6), with their prefix |

## The default gateway: the local network's exit

The **default gateway** is the IP address a machine sends its data to as soon as the destination is **not** on its local network (different network part). It is almost always the address of the local router.

```text
Computer (192.168.1.10)
        |
        | destination on the same network (192.168.1.x) -> sent directly
        | destination outside the network (e.g. a website) -> sent to the gateway
        v
Gateway / router (192.168.1.1) --------> the rest of the Internet
```

## The routing table: several possible routes

As soon as a network has more than one router, a machine no longer knows a single gateway but a **routing table**: a list of entries, each mapping a destination subnet to the gateway to use to reach it.

| Destination | Gateway |
|---|---|
| `10.0.0.0/24` | `192.168.1.5` |
| `172.16.0.0/16` | `192.168.1.9` |
| `0.0.0.0/0` (default route) | `192.168.1.1` |

The packet follows the entry whose destination subnet matches the target address most precisely. The **default route** (`0.0.0.0/0`, which matches any address since it imposes no prefix bits) is used as a last resort, when no more specific route matches: it is the generalization of the single default gateway seen above, to the case of several competing explicit routes. The detail is in [Choosing a route](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage).

> **Best practice:** facing a connectivity problem between two networks through several routers, check the routing table of every machine involved before suspecting a hardware failure: a missing or incorrect route produces exactly the same symptoms as an unplugged cable.

## Two complementary mechanisms: DHCP and NAT

| Service | What it automates |
|---|---|
| **[DHCP](/?c=reseau&s=services-reseau&p=dhcp)** (*Dynamic Host Configuration Protocol*, [RFC 2131](https://www.rfc-editor.org/rfc/rfc2131)) | Assigns an IP address, a mask and a gateway to every machine that joins the network |
| **[NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat)** (*Network Address Translation*) | Makes several machines with private addresses share one public address; this is the home router's job |

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Reading `/26` as 26 addresses | It is the number of network bits | Compute 2 to the power of (32 minus 26) = 64 addresses |
| Believing a private address identifies a machine worldwide | Thousands of networks use `192.168.1.10` | Specify which network you mean |
| Giving the same address to two machines of one network | Local network messages go sometimes to one, sometimes to the other | Let DHCP assign, or reserve a range for fixed addresses |
| Forgetting the gateway | The local network answers, not the Internet | Check the `default` line of `ip route` |

## Best practices

- First check whether two machines have the same network part before looking for why they cannot communicate directly.
- Choose internal addresses in the RFC 1918 blocks, never at random.
- Write documentation examples with the blocks reserved for that use.

## Key Takeaways

| To remember | Detail |
|---|---|
| IPv4 address | 32 bits, 4 numbers from 0 to 255 |
| Mask and CIDR | They separate the network part from the host part (`/24`) |
| Private addresses | `10/8`, `172.16/12`, `192.168/16` |
| Gateway | The router to which you hand what leaves the local network |
| Routing table | A list of destination and gateway; `0.0.0.0/0` as a last resort |
