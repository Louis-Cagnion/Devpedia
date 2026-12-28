---
order: 2
---

# IPv6

**IPv6** is version 6 of the [IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets) protocol. Its address is 128 bits long instead of 32 in [IPv4](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) (a **bit** is 0 or 1). It is written differently, and a machine can build it on its own.

## Why

| Version | Length | Number of possible addresses |
|---|---|---|
| IPv4 | 32 bits | 2 to the power of 32, about 4.3 billion |
| IPv6 | 128 bits | 2 to the power of 128, about 3.4 × 10 to the power of 38 |

With so few addresses, IPv4 forces sharing one among several machines through [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat). IPv6 makes it possible to give a public address to each machine. Its definition is [RFC 8200](https://www.rfc-editor.org/rfc/rfc8200) (an **RFC** is an Internet reference document).

## Writing an address

The 128 bits are written as 8 groups of 4 [hexadecimal](/?c=donnees&s=representation-des-donnees&p=binaire-et-hexadecimal) digits (base 16: from 0 to 9 then a to f), separated by `:`. A group is 16 bits.

```text
full form        :  2001:0db8:0000:0000:0000:0000:0000:0010
abbreviated form :  2001:db8::10
```

| Abbreviation rule ([RFC 5952](https://www.rfc-editor.org/rfc/rfc5952)) | Example |
|---|---|
| Remove leading zeros of a group | `0db8` becomes `db8`, `0010` becomes `10` |
| Replace the longest run of zero groups with `::` | `0000:0000:0000` becomes `::` |
| Only one `::` per address | Two `::` would make the length of each run unknown |
| Do not use `::` for a single zero group | Write `0` |
| Lowercase letters | `2001:db8::a`, not `2001:DB8::A` |

In a web page address, brackets avoid confusing the `:` of the address with the one preceding the **port** (the number designating a program on the machine): `http://[2001:db8:2::10]:8080/`.

## Prefix and address types

As in IPv4, `/64` indicates how many leftmost bits designate the network. In a local network, the rule is `/64`: the remaining 64 bits, the **interface identifier**, designate the network card within that network ([RFC 4291](https://www.rfc-editor.org/rfc/rfc4291)).

```text
2001:db8:1:1  :  0000:0000:0000:0010
|__________|     |_________________|
 prefix (64)      interface identifier (64)
```

| Type | Prefix | Scope | Example |
|---|---|---|---|
| **Global unicast** (*unicast*: a single recipient) | `2000::/3` currently | Whole Internet | `2a00:...` at a provider |
| **Link-local** | `fe80::/10` | The local network only | `fe80::200:5eff:fe00:5310` |
| **Unique local** (the equivalent of private addresses, [RFC 4193](https://www.rfc-editor.org/rfc/rfc4193)) | `fc00::/7`, in practice `fd...` | The networks of an organization | `fd12:3456:789a::1` |
| **Multicast** (a group) | `ff00::/8` | The registered machines | `ff02::1` (all machines of the local network) |
| **Loopback** | `::1/128` | The machine itself | `::1` |
| **Unspecified** | `::/128` | "No address yet" | `::` |
| **Documentation** ([RFC 3849](https://www.rfc-editor.org/rfc/rfc3849)) | `2001:db8::/32` | Examples only | `2001:db8:2::10` |

IPv6 has **no broadcast** (a send to all): multicast replaces it.

A network card therefore often bears several addresses at once: at least a link-local one, and one or more global ones.

## Obtaining your address

| Method | How | Reference |
|---|---|---|
| **SLAAC** (*Stateless Address Autoconfiguration*) | A router announces the network prefix; the machine adds the interface identifier itself | [RFC 4862](https://www.rfc-editor.org/rfc/rfc4862) |
| **[DHCPv6](/?c=reseau&s=services-reseau&p=dhcp)** | A server assigns the address or other settings | [RFC 9915](https://www.rfc-editor.org/rfc/rfc9915) |
| **Manual** | The administrator types it in | |

```text
1. the machine builds itself a link-local address fe80::...
2. it checks that no neighbor uses it
3. it asks: "is there a router?"
4. the router announces the prefix 2001:db8:1:1::/64
5. the machine composes 2001:db8:1:1:<its identifier>
```

These messages are those of [neighbor discovery](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins#neighbor-discovery-ndp). A router can indicate in them that DHCPv6 must be used.

An interface identifier derived from the card's address would make it possible to recognize a machine from one network to another. **Temporary addresses** ([RFC 8981](https://www.rfc-editor.org/rfc/rfc8981)) use a random identifier, replaced after a few hours or days, for the connections the machine initiates.

```bash
# -6: show only IPv6 addresses; -br: brief display
ip -6 -br address

# Test your own IPv6 stack with the loopback; -c 1: a single send
ping -c 1 ::1
```

```text
PING ::1 (::1) 56 data bytes
64 bytes from ::1: icmp_seq=1 ttl=64 time=0.028 ms
```

`ping` sends a request for a reply, detailed in [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp).

## IPv4 and IPv6 side by side

| Criterion | IPv4 | IPv6 |
|---|---|---|
| Address length | 32 bits | 128 bits |
| Header (the information in front of the data) | At least 20 bytes (a **byte** is 8 bits) | 40 bytes, fixed size |
| Header checksum (value detecting an alteration) | Yes | No |
| Finding a neighbor's card | [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins) | Neighbor discovery (NDP) |
| Broadcast | Yes | No, multicast |
| Cutting a packet that is too big | By the source or a router | By the source only ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) |

The two versions do not talk to each other directly. Most networks therefore run them at the same time: this is **dual stack**.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Believing an `fe80::` address works everywhere | It is only valid on its local network, and several cards can bear it | Specify the card: `fe80::1%eth0` |
| Blocking all ICMPv6 traffic | Neighbor and router discovery stops | Filter by type ([ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#filtering-icmp)) |
| Forgetting IPv6 firewall rules | A firewall filtering only IPv4 leaves the IPv6 door open | Write the rules for both versions |
| Counting on NAT to protect machines | In IPv6, they often have a public address | Filter at the router |

## Best practices

- Use the lowercase abbreviated notation in files and logs.
- Plan a `/64` per local network: stateless autoconfiguration depends on it on Ethernet.
- Test a service in IPv4 **and** in IPv6.
- Use `2001:db8::/32` in examples.

## Key Takeaways

| To remember | Detail |
|---|---|
| Address | 128 bits, 8 hexadecimal groups, `::` only once |
| Local network | `/64` prefix |
| Link-local | `fe80::/10`, always present |
| Obtaining | SLAAC, DHCPv6 or by hand |
| Coexistence | Dual stack with IPv4 |
