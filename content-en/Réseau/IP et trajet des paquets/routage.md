---
order: 4
---

# Choosing a route

**Routing** a packet means deciding where to send it. Each machine and each router (a device that links networks) makes this decision alone, for the next hop only, by consulting its **routing table**.

## Routing table

A **route** is a line saying "for this destination, go through there". The destination is a block of addresses written with a [prefix](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr) (`192.168.1.0/24`).

| Destination | Next hop | Card | Meaning |
|---|---|---|---|
| `192.168.1.0/24` | none | `eth0` | The local network: send directly to the target machine |
| `default` | `192.168.1.1` | `eth0` | Everything else: hand over to the gateway (the home router) |

The **next hop** is the neighboring router the packet is handed to. The **card** is the network interface it leaves through.

## Longest prefix

Several routes may match the same destination. The rule: the most specific one wins, that is, the one with the **longest prefix** ([RFC 1812](https://www.rfc-editor.org/rfc/rfc1812), the reference document for routers).

| Route | Covers `10.1.2.3`? | Prefix |
|---|---|---|
| `0.0.0.0/0` | Yes (everything) | 0 |
| `10.0.0.0/8` | Yes | 8 |
| `10.1.0.0/16` | Yes | 16 |
| `10.1.2.0/24` | Yes | 24, **chosen** |
| `10.9.0.0/16` | No | Ruled out |

```text
packet for 10.1.2.3
  -> 0.0.0.0/0, /8, /16, /24 match
  -> /24 is the most specific: it decides
```

When two routes have the **same** prefix, Linux prefers the one with the lowest **metric** (a numeric cost).

## Default route

The route `0.0.0.0/0` (`default` on screen, `::/0` in IPv6) has a prefix of length 0: it matches any address and loses against every other route. Without it, a router drops the packet for an unknown destination and warns the sender with an [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#destination-unreachable) message (IP's service messages); on the sending machine, the program directly receives a "network unreachable" error.

An ordinary machine often has only two kinds of routes: its local network and the default route.

## Reading `ip route`

On Linux, these commands run without special rights ([manual](https://man7.org/linux/man-pages/man8/ip-route.8.html)).

```bash
# Show the IPv4 routing table
ip route

# Ask the kernel (the heart of the system) which route would serve this address
ip route get 203.0.113.10

# -6: the IPv6 table
ip -6 route
```

Sample output (documentation values):

```text
default via 192.168.1.1 dev eth0 proto dhcp src 192.168.1.10 metric 600
192.168.1.0/24 dev eth0 proto kernel scope link src 192.168.1.10 metric 600
```

```text
203.0.113.10 via 192.168.1.1 dev eth0 src 192.168.1.10 uid 1000
    cache
```

| Piece | Meaning |
|---|---|
| `default` | The default route |
| `via 192.168.1.1` | The next hop |
| `dev eth0` | The outgoing card |
| `scope link` | The destination is directly on the local network |
| `src 192.168.1.10` | The source address used |
| `proto dhcp` | Route received through [DHCP](/?c=reseau&s=services-reseau&p=dhcp) (the service that configures the machine when it arrives) |
| `proto kernel` | Route added by the kernel when the card received its address |
| `proto ra` | Route received from an [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) router advertisement |
| `metric 600` | Cost; the lowest is preferred |
| `linkdown` | The card of this route has no link anymore |
| `uid 1000` | Number of the user who asked the question |

Adding or removing a route requires administrator rights (`sudo`); commands **not replayed** here:

```bash
# Send the 10.20.0.0/16 network to a second router on the local network
sudo ip route add 10.20.0.0/16 via 192.168.1.2

# Remove this route
sudo ip route del 10.20.0.0/16
```

A route added this way disappears on reboot: to keep it, you must declare it in the system's network configuration.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Checking only the way out | The return follows the table of the other side | Check the routes at both ends |
| Two default routes (cable and Wi-Fi) | The metric decides, sometimes not as expected | Read `ip route get` |
| Giving a next hop outside the local network | The machine cannot hand it a frame (the local network's message) | Choose a directly reachable next hop |
| Adding a route that is too broad | It diverts other destinations | Use the most specific useful prefix |

## Best practices

- Facing an unreachable destination, run `ip route get <address>` first.
- Document every route added by hand and its reason.
- Keep the table short: one broad prefix rather than ten small contiguous ones, when they lead to the same next hop.

## Key Takeaways

| To remember | Detail |
|---|---|
| Decision | Local, for the next hop only |
| Priority | Longest prefix, then lowest metric |
| Default route | `0.0.0.0/0`, as a last resort |
| Commands | `ip route`, `ip route get`, `ip -6 route` |

How a router fills its table by itself: [OSPF and BGP](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage-dynamique-ospf-bgp).
