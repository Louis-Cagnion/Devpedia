---
order: 5
---

# Broadcast and multicast

Most exchanges go from one machine to another. Some address several at once: looking for a [DHCP](/?c=reseau&s=services-reseau&p=dhcp) server (the one that distributes addresses), finding a printer, sending the same video to a room.

## One, all, a group

| Mode | Recipients | Example |
|---|---|---|
| **Unicast** | One machine | Loading a page |
| **Broadcast** | All machines of the local network | [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins), which looks up the number of a network card |
| **Multicast** | The machines subscribed to a **group** | Service discovery |

```text
unicast     A ----> C
broadcast   A ----> B, C, D, E          (the whole local network)
multicast   A ----> C, E                (only the group members)
```

## IPv4 broadcast

| Address | Name | Scope |
|---|---|---|
| `255.255.255.255` | **Limited** broadcast | The local network; a router never forwards it ([RFC 919](https://www.rfc-editor.org/rfc/rfc919), an Internet reference document) |
| `192.168.1.255` | **Directed** broadcast to the network `192.168.1.0/24` | The last address of the [subnet](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr) |

Routers must not, by default, relay a directed broadcast coming from afar ([RFC 2644](https://www.rfc-editor.org/rfc/rfc2644)): it was used to drown a victim under the replies of a whole network.

On the network card, the broadcast targets the MAC address (the number of the card) `ff:ff:ff:ff:ff:ff`. Every machine of the local network receives it and must process it.

A program must explicitly ask for the right to broadcast. Without it, the system refuses:

```python
import socket                          # network access from Python

# a socket is a program's entry point to the network
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)   # SOCK_DGRAM: UDP
try:
    s.sendto(b"to all", ("255.255.255.255", 50007))    # message, then (address, port)
except PermissionError as error:
    print("refused:", error.strerror)
```

```text
refused: Permission denied
```

The permission is requested with the `SO_BROADCAST` option of the [socket](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets). This safeguard avoids flooding a whole network by mistake.

## Multicast and IGMP

IPv4 groups occupy the block `224.0.0.0/4`, from `224.0.0.0` to `239.255.255.255` ([RFC 1112](https://www.rfc-editor.org/rfc/rfc1112)). A group address is never that of a machine.

| Address or block | Use |
|---|---|
| `224.0.0.0/24` | Local network control, never relayed by a router ([RFC 5771](https://www.rfc-editor.org/rfc/rfc5771)) |
| `224.0.0.1` | All machines of the local network |
| `224.0.0.251` | [Discovery by mDNS](/?c=reseau&s=services-reseau&p=decouverte-de-services) |
| `239.0.0.0/8` | Internal use within an organization ([RFC 2365](https://www.rfc-editor.org/rfc/rfc2365)) |

**IGMP** (*Internet Group Management Protocol*, [RFC 9776](https://www.rfc-editor.org/rfc/rfc9776) for version 3) is used to tell routers which groups interest the machines of a network.

```text
machine  --- "I join group 239.255.0.1"        --->  router
router   --- "who is still listening to what?" --->  local network
machine  --- "I leave the group"               --->  router
```

Between several networks, routers need one more protocol to carry groups, for example **PIM** ([RFC 7761](https://www.rfc-editor.org/rfc/rfc7761)).

A switch (the box connecting the cables) can listen to IGMP to send a group only to interested ports: **IGMP snooping** ([RFC 4541](https://www.rfc-editor.org/rfc/rfc4541)). Without it, it usually treats multicast as a broadcast.

Test replayable on a single machine, through the local interface `127.0.0.1`, without special rights:

```python
import socket

GROUP = "239.255.0.1"   # group address chosen in the 239.0.0.0/8 block
PORT = 50007

receiver = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)   # SOCK_DGRAM: UDP
receiver.bind((GROUP, PORT))                                  # listen to the group
# subscription to the group on the local interface 127.0.0.1
# inet_aton: address written as text -> its 4 bytes
request = socket.inet_aton(GROUP) + socket.inet_aton("127.0.0.1")
receiver.setsockopt(socket.IPPROTO_IP, socket.IP_ADD_MEMBERSHIP, request)
receiver.settimeout(2)                                        # wait only 2 s

sender = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
sender.setsockopt(
    socket.IPPROTO_IP,
    socket.IP_MULTICAST_IF,              # which interface to send through
    socket.inet_aton("127.0.0.1"),
)
sender.sendto(b"hello group", (GROUP, PORT))

data, (address, _) = receiver.recvfrom(100)   # 100 bytes at most
print(address, data.decode())                 # decode: bytes -> text
```

```text
127.0.0.1 hello group
```

The groups of an interface are read with `ip maddr` (excerpt for the local interface `lo`):

```bash
# maddr: multicast addresses; dev lo: only the local interface
ip maddr show dev lo
```

```text
1:  lo
    inet  224.0.0.1
    inet6 ff02::1
```

## IPv6 without broadcast

[IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) (version 6 of IP) has **no broadcast**: groups replace it. All start with `ff`.

| Group | Members ([RFC 4291](https://www.rfc-editor.org/rfc/rfc4291)) |
|---|---|
| `ff02::1` | All machines of the local network |
| `ff02::2` | All routers of the local network |
| `ff02::1:ffXX:XXXX` | The group computed to look for a neighbor ([NDP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins#neighbor-discovery-ndp)) |

| | IPv4 | IPv6 |
|---|---|---|
| Broadcast | Yes | No |
| Group subscription | IGMP | **MLD** (*Multicast Listener Discovery*, [RFC 9777](https://www.rfc-editor.org/rfc/rfc9777)) |

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Expecting a broadcast to cross a router | It stays in its local network | Use a relay (as for DHCP) or a specific address |
| Expecting a group message to always arrive | It often travels over UDP, without acknowledgment | Plan for loss and repetition |
| Multicasting a lot over Wi-Fi | These messages often go out at the slowest rate ([Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi)) | Limit the volume |
| Forgetting the interface when subscribing | The system picks another | Specify it when the machine has several |

## Best practices

- Prefer a group over broadcast: uninvolved machines are not disturbed.
- Choose a private group in `239.0.0.0/8`.
- Separate networks with [VLANs](/?c=reseau&s=bases-et-reseau-local&p=vlan) to limit the reach of broadcasts.

## Key Takeaways

| To remember | Detail |
|---|---|
| Three modes | One, all, a group |
| Scope | Broadcast stays in the local network |
| IPv4 groups | `224.0.0.0/4`, subscription by IGMP |
| IPv6 | No broadcast, groups and MLD |
