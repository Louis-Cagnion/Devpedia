---
order: 6
---

# VLANs

A [switch](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) (the device that links the computers of a local network) puts all its sockets in the same network by default: a message sent to everyone reaches everyone. **VLANs** (*Virtual Local Area Network*) cut this hardware into several separate networks.

## Splitting a local network

A VLAN is a **logical** local network: it groups ports (the switch sockets) independently of the cabling. Each VLAN bears a number.

```text
          a single switch

   port 1   port 2   port 3   port 4
     PC       PC    camera   printer
     |        |        |        |
     +---VLAN 10 ---+  +--- VLAN 20 ---+
        (offices)         (devices)
```

| Without VLAN | With VLAN |
|---|---|
| A single network: broadcast reaches all devices | A broadcast stays in its VLAN |
| A poorly protected device sees its neighbors | VLANs do not see each other without a router |
| Separating requires extra hardware | A switch setting is enough |

**Broadcast** is a send to all network cards of a local network. Each VLAN forms its own **broadcast domain**: the set of cards that a broadcast reaches.

## The 802.1Q tag

When a single cable carries several VLANs, each frame (the Ethernet message) must say which VLAN it belongs to. The [IEEE 802.1Q](https://standards.ieee.org/ieee/802.1Q/10323/) standard (IEEE: an engineers' association that standardizes) adds a 4-byte **tag** to the frame for this.

```text
without tag: [dest. MAC][source MAC][Type][Data][FCS]

with tag:    [dest. MAC][source MAC][0x8100][Info][Type][Data][FCS]
                                     \______ 4 bytes _____/
```

| Part of the tag | Size | Role |
|---|---|---|
| Tag identifier `0x8100` | 16 bits | Signals that the frame is tagged (the `0x` prefix signals a base-16 number) |
| Priority | 3 bits | Rank the most urgent frames |
| Drop eligible indicator | 1 bit | Signal a frame that can be discarded first in case of congestion |
| **VLAN number** (*VLAN ID*) | 12 bits | The VLAN of the frame |

12 bits give 4,096 values (2 to the power of 12), two of which are reserved: **4094** usable VLANs remain, from 1 to 4094 (the limit is recalled by [RFC 7348](https://www.rfc-editor.org/rfc/rfc7348)).

## Access ports and trunk ports

| Port type | Linked to | Frames | Role |
|---|---|---|---|
| **Access** | An ordinary device (computer, printer) | **Untagged**: the device knows nothing about VLANs | Belongs to a single VLAN |
| **Trunk** (link shared by several VLANs) | Another switch, a router | **Tagged** | Carries several VLANs on a single cable |

```text
PC --(access, VLAN 10)--+                        +--(access, VLAN 10)-- PC
                        |                        |
                   switch A ====== trunk ====== switch B
                        |     (frames tagged 10 and 20)
camera --(access, VLAN 20)--+                    +--(access, VLAN 20)-- camera
```

Path of a frame from one PC to the other:

| Step | Tag | Explanation |
|---|---|---|
| PC to switch A | None | The access port knows that what enters belongs to VLAN 10 |
| A to B, on the trunk | 10 | The tag carries the information |
| B to PC | Removed | The access port strips it on the way out |

On Linux, the **bridge** (a software switch) can do these two port types. The commands below require administrator rights (`sudo`) and **have not been replayed** for this chapter. They assume an existing bridge, with VLAN filtering enabled, of which `eth1` and `eth2` are members.

```bash
# Access port: eth1 is in VLAN 10; pvid = VLAN of frames arriving untagged,
# untagged = remove the tag on the way out
sudo bridge vlan add dev eth1 vid 10 pvid untagged

# Trunk port: eth2 carries VLAN 10 with its tag
sudo bridge vlan add dev eth2 vid 10
# Same port, VLAN 20 also tagged
sudo bridge vlan add dev eth2 vid 20
```

A machine can also be plugged into a trunk itself and handle the tags (commands not replayed):

```bash
# Create a virtual card eth0.10 that adds and removes tag 10 on eth0
sudo ip link add link eth0 name eth0.10 type vlan id 10

# Give it an address in the VLAN 10 network
sudo ip address add 192.168.10.2/24 dev eth0.10

# Enable the card
sudo ip link set eth0.10 up
```

An **IP address** identifies the machine on the network, and `/24` indicates that its first 24 bits designate the network ([fundamentals](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)). References: manuals of [`ip link`](https://man7.org/linux/man-pages/man8/ip-link.8.html) and [`bridge`](https://man7.org/linux/man-pages/man8/bridge.8.html).

## Going from one VLAN to another

Two VLANs are two separate networks: to go from one to the other, a **router** (the device that links different networks) is needed, or a switch capable of routing.

```text
PC (VLAN 10, 192.168.10.x) --> switch --trunk--> router
                                                   |
camera (VLAN 20, 192.168.20.x) <-- switch <--------+
```

| Point | Consequence |
|---|---|
| Each VLAN has its own IP network | Here `192.168.10.0/24` and `192.168.20.0/24` |
| Passage happens at the router | Filtering rules can be placed there (a **firewall**) |
| No router between two VLANs | They do not communicate at all |

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Believing VLANs encrypt | They separate, without hiding the content from whoever accesses the trunk | Encrypt sensitive data |
| Leaving a port as trunk toward an uncontrolled device | It can reach several VLANs | Set user sockets as access |
| Forgetting a VLAN on one side of the trunk | The frame is dropped without a clear message | Check the VLAN list on both sides |
| Believing separating is enough if a router links everything | Without filtering, the router lets everything through | Add rules at the crossing point |

## Best practices

- Group by use: computers, connected devices, guests, administration.
- Keep a table "VLAN, number, IP network, ports" up to date.
- Disable unused ports.
- Apply default deny on the router between sensitive VLANs: everything is blocked except what is explicitly allowed.

## Key Takeaways

| To remember | Detail |
|---|---|
| VLAN | Several logical networks on the same hardware |
| 802.1Q | 4-byte tag, number on 12 bits |
| Access, trunk | Untagged toward the device, tagged between switches |
| Passage | Only through a router, where filtering happens |
