---
order: 3
---

# Calculating subnets

A **subnet** is a piece of an address block, treated as a network of its own. This chapter shows how to find its limits and how to split a block. It assumes you know the [mask and CIDR notation](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#cidr-notation-a-shorthand-for-the-mask) (`/24`: the first 24 bits identify the network).

## Mask in binary

An IPv4 address has 32 **bits** (each is 0 or 1), grouped into 4 **bytes** of 8 bits. Each position in a byte has a [value](/?c=donnees&s=representation-des-donnees&p=binaire-et-hexadecimal), from left to right: 128, 64, 32, 16, 8, 4, 2, 1.

| Bits set to 1 in a byte | Binary form | Value |
|---|---|---|
| 0 | `00000000` | 0 |
| 1 | `10000000` | 128 |
| 2 | `11000000` | 192 |
| 3 | `11100000` | 224 |
| 4 | `11110000` | 240 |
| 5 | `11111000` | 248 |
| 6 | `11111100` | 252 |
| 7 | `11111110` | 254 |
| 8 | `11111111` | 255 |

A **mask** is a run of bits set to 1 followed by bits set to 0. So `/26` equals `255.255.255.192`: three full bytes (24 bits) then 2 bits.

## Network and broadcast addresses

In a subnet, two addresses are reserved:

| Address | Host part bits | Role |
|---|---|---|
| **Network address** | All 0 | Designates the subnet itself |
| **Broadcast address** | All 1 | Reaches every machine of the subnet |

The network address is obtained with a bitwise **AND** between the address and the mask: the result is 1 only when both bits are 1.

```text
address 192.168.1.130   11000000.10101000.00000001.10000010
mask    /26             11111111.11111111.11111111.11000000
AND                     11000000.10101000.00000001.10000000  -> 192.168.1.128
broadcast (host all 1)  11000000.10101000.00000001.10111111  -> 192.168.1.191
```

The mental method, without writing out the bits:

| Step | Calculation for `192.168.1.130/26` |
|---|---|
| 1. Host bits | 32 - 26 = 6 |
| 2. Block size | 2 to the power 6 = 64 addresses |
| 3. Blocks start at multiples of 64 | 0, 64, 128, 192 |
| 4. Block containing 130 | from 128 to 191 |
| 5. Result | network `.128`, broadcast `.191`, machines `.129` to `.190` |

The number of usable machines is the block size minus 2, here 62.

## Splitting a block

Each bit added to the prefix cuts the block in two.

```text
192.168.1.0/24  (256 addresses)
├── 192.168.1.0/25      (128)
│     ├── 192.168.1.0/26    (64)
│     └── 192.168.1.64/26   (64)
└── 192.168.1.128/25    (128)
```

| Prefix | Mask | Addresses | Usable machines |
|---|---|---|---|
| `/24` | `255.255.255.0` | 256 | 254 |
| `/25` | `255.255.255.128` | 128 | 126 |
| `/26` | `255.255.255.192` | 64 | 62 |
| `/27` | `255.255.255.224` | 32 | 30 |
| `/28` | `255.255.255.240` | 16 | 14 |
| `/29` | `255.255.255.248` | 8 | 6 |
| `/30` | `255.255.255.252` | 4 | 2 |

Example: splitting `192.168.1.0/24` for 100 workstations, 50 cameras and 20 guests. The largest are served first.

| Need | Chosen block | Range | Possible machines |
|---|---|---|---|
| 100 workstations | `192.168.1.0/25` | `.0` to `.127` | 126 |
| 50 cameras | `192.168.1.128/26` | `.128` to `.191` | 62 |
| 20 guests | `192.168.1.192/27` | `.192` to `.223` | 30 |
| Free | `192.168.1.224/27` | `.224` to `.255` | 30 |

Each block starts at a multiple of its size. Machines of two different subnets only talk to each other through a [router](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage) (the device that links networks).

You can check your calculations with Python's [`ipaddress`](https://docs.python.org/3/library/ipaddress.html) module:

```python
import ipaddress  # standard library module for addresses

# strict=False: accept a machine address and find its network
network = ipaddress.ip_network("192.168.1.130/26", strict=False)

print(network)                    # 192.168.1.128/26
print(network.broadcast_address)  # 192.168.1.191
print(network.num_addresses)      # 64
```

## The /31 and /32 cases

| Prefix | Addresses | Use |
|---|---|---|
| `/31` | 2 | Link between two routers only: the two addresses designate the two ends, with no network or broadcast address ([RFC 3021](https://www.rfc-editor.org/rfc/rfc3021)) |
| `/32` | 1 | A single machine: route to a specific host, or firewall rule (traffic filter) |

Without RFC 3021, a two-router link requires a `/30` and wastes 2 addresses out of 4.

## IPv6 prefixes

The calculation is the same over 128 bits ([IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6)). A local network takes a `/64`; so you split between the prefix you received and 64.

```text
2001:db8:abcd::/48            received block (example)
2001:db8:abcd:0001::/64       workstation network
2001:db8:abcd:0002::/64       camera network
              ^^^^ 16 free bits: 65,536 /64 networks
```

| Prefix received | Number of `/64` networks |
|---|---|
| `/48` | 2 to the power 16 = 65,536 |
| `/56` | 2 to the power 8 = 256 |
| `/60` | 2 to the power 4 = 16 |

There is neither a broadcast address to subtract nor hosts to count: a `/64` holds far more than enough.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Giving a machine the network or broadcast address | It will not be reached correctly | Pick between the two bounds |
| Starting a block anywhere (`192.168.1.100/26`) | It is not the start of a block | Check that the start is a multiple of the size |
| Letting two subnets overlap | Routing becomes inconsistent | Draw the ranges before configuring |
| Different masks on the same network | A machine believes the other is outside the network | Apply the same prefix to all |

## Best practices

- Keep a "block, use, range" table up to date.
- Keep some headroom: plan for growth before choosing the prefix.
- Allocate the largest blocks first.
- Check a doubtful calculation with `ipaddress`.

## Key Takeaways

| To remember | Detail |
|---|---|
| Block size | 2 to the power (32 minus the prefix) |
| Network address | Address AND mask |
| Machines | Size minus 2, except `/31` and `/32` |
| IPv6 | `/64` networks, split between the prefix received and 64 |
