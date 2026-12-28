---
order: 3
---

# Ethernet, frames and switches

On a wired local network, data almost always travels according to the rules of **Ethernet**. This chapter shows how it is packed, addressed and routed to the right socket. It follows [From disk to signal](/?c=reseau&s=bases-et-reseau-local&p=du-disque-au-signal).

## Ethernet

**Ethernet** is the family of standards of wired local networks, published by the IEEE (an engineers' association that standardizes) under number [802.3](https://standards.ieee.org/ieee/802.3/10422/). It defines the cables, the signals and the format of messages.

| Element | Role |
|---|---|
| **Network card** | The component of the machine that sends and receives the signal |
| **Cable** | The medium; copper carries voltages, fiber carries light |
| **Switch** | The central device the machines are plugged into |
| **Frame** | The complete Ethernet message, addresses included |

## The MAC address

Each network card bears a **MAC address** (*Media Access Control*): a 48-bit number, that is 6 bytes, written as six groups of two [hexadecimal](/?c=donnees&s=representation-des-donnees&p=binaire-et-hexadecimal) digits (a base-16 notation, with digits 0 to 9 then letters a to f).

```text
00:00:5e:00:53:10
|______| |______|
prefix      number within this prefix
```

| Address | Meaning |
|---|---|
| `00:00:5e:00:53:10` | The card of the client of our common thread (address reserved for documentation) |
| `00:00:5e:00:53:01` | The router's card, home side |
| `ff:ff:ff:ff:ff:ff` | **Broadcast**: all cards of the local network receive the frame |

The MAC is used **only inside a local network**. To go further, it is the IP address that counts ([network fundamentals](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)). The comparison: the IP is the postal address of the final recipient, the MAC is the name on the door of the next neighbor to whom the parcel is handed.

A MAC address can be changed by software on many cards: it is not proof of identity.

## The frame field by field

A **frame** is an envelope: a **header** (the information placed in front), the carried data, then a check ending.

```text
+---------------+---------------+-----------+------------------------+------+
| destination   | source        | Type      | Data                   | FCS  |
| MAC           | MAC           |           | (the IP packet, etc.)  |      |
| 6 bytes       | 6 bytes       | 2 bytes   | 46 to 1500 bytes       | 4 b. |
+---------------+---------------+-----------+------------------------+------+
 <------------- header: 14 bytes ---------->
```

| Field | Size | Role |
|---|---|---|
| Destination MAC | 6 bytes | Which card to hand the frame to |
| Source MAC | 6 bytes | Who sends it |
| **Type** (*EtherType*) | 2 bytes | What the data contains |
| **Data** | 46 to 1500 bytes | The payload; padded with zeros if too short |
| **FCS** (*Frame Check Sequence*) | 4 bytes | Value computed over the frame; the recipient recomputes it to detect a damaged frame |

| Type value | Content |
|---|---|
| `0x0800` | An IPv4 **packet** (the message of the IP protocol; [IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) version 4) |
| `0x86DD` | An IPv6 packet (version 6) |
| `0x0806` | An [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins) message |
| `0x8100` | A frame tagged for a [VLAN](/?c=reseau&s=bases-et-reseau-local&p=vlan) |

The `0x` prefix signals a number written in hexadecimal.

The maximum data size, **1500 bytes**, is the usual Ethernet **MTU** (*Maximum Transmission Unit*). A complete frame therefore goes from 64 to 1518 bytes (14 of header, the data, 4 of FCS). How IP is carried over Ethernet is described by [RFC 894](https://www.rfc-editor.org/rfc/rfc894) (an RFC is an Internet reference document).

## The switch and its table

A switch does not copy everything everywhere. It **learns** which MAC sits behind which socket (or **port**: here a physical socket, not to be confused with a program's port number).

```text
                 +---------------------------+
   PC A ---- 1 --|                           |-- 3 ---- router
                 |          switch           |
   PC B ---- 2 --|                           |
                 +---------------------------+
```

| Step | The switch receives | What it does |
|---|---|---|
| 1. It learns | A frame from A arrives on port 1 | It notes "A's MAC is on port 1" (the **source** MAC) |
| 2. It searches | The destination MAC | It consults its table |
| 3a. Known | It is on port 3 | It sends the frame to port 3 only |
| 3b. Unknown | It is not in the table | It sends it to all other ports (**flooding**) |
| 3c. Broadcast | Destination `ff:ff:ff:ff:ff:ff` | It sends it to all other ports |

The table looks like this:

| Learned MAC | Port |
|---|---|
| `00:00:5e:00:53:10` | 1 |
| `00:00:5e:00:53:20` | 2 |
| `00:00:5e:00:53:01` | 3 |

In a switched network, each cable is a separate channel: machines do not have to wait their turn to send, unlike a single shared cable.

On Linux, a software switch exists: the **bridge**, whose learning and flooding are the two settings `learning` and `flood` of the [`bridge`](https://man7.org/linux/man-pages/man8/bridge.8.html) tool.

## Switch or router

Both carry data, at different levels.

| Criterion | Switch | **Router** |
|---|---|---|
| Links | Machines of **one same** local network | **Different** networks |
| Decides on | The MAC address | The IP address (the network part) |
| Changes the frame? | No, it forwards it as is | Yes: it removes the frame and builds a new one for the next network |
| Example | Linking the computers of an office | Linking the home to the Internet |

```text
same local network:      A ---[switch]--- B
different networks:      A ---[switch]--- [router] ======== other network
```

The "box" combines both in one case, with a [Wi-Fi access point](/?c=reseau&s=bases-et-reseau-local&p=wifi).

## Observing your cards

The `ip` command, in a Linux [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), lists the cards without special rights.

```bash
# -br: brief display, one line per card; link: the network cards
ip -br link
```

Example output (documentation values):

```text
lo    UNKNOWN  00:00:00:00:00:00 <LOOPBACK,UP,LOWER_UP>
eth0  UP       00:00:5e:00:53:10 <BROADCAST,MULTICAST,UP,LOWER_UP>
```

| Column | Meaning |
|---|---|
| `lo`, `eth0` | The card's name; `lo` is the **loopback**, a virtual card through which the machine talks to itself |
| `UP`, `DOWN` | The card works or not; `UNKNOWN` is usual for `lo` |
| `00:00:5e:...` | The MAC address |
| `<...>` | Flags: `UP` enabled, `BROADCAST` capable of broadcast, `NO-CARRIER` (when it appears) no signal on the medium |

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Believing a MAC identifies a person | It can be modified by software | Never use it alone to grant access |
| Believing the MAC travels to the server | Each router replaces it | Look for it only in the local network |
| Confusing a switch port and a program port | The first is a socket, the second a number | Say which one you mean |
| Thinking a switch hides traffic from neighbors | It floods unknown addresses and broadcast | Encrypt sensitive exchanges |

## Best practices

- Check that the card is `UP` and without `NO-CARRIER` before looking higher (unplugged cable).
- Avoid linking two ports of the same switch together: a broadcast frame can then loop if the switch cannot detect this case.
- Label the cables of a network you administer.

## Key Takeaways

| To remember | Detail |
|---|---|
| Frame | Destination MAC, source MAC, type, 46 to 1500 bytes of data, FCS |
| MAC | 48 bits, local to the network |
| Switch | Learns source MACs, floods when the destination is unknown |
| Router | Links networks and decides on the IP address |
