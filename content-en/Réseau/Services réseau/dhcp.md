---
order: 1
---

# DHCP

A new computer on a network has no IP address: it can neither be designated nor reach the Internet. **DHCP** (*Dynamic Host Configuration Protocol*, [RFC 2131](https://www.rfc-editor.org/rfc/rfc2131), an Internet reference document) lends it an address and gives it the network settings. At home, the home router usually plays this **DHCP server** role; the requesting computer is the **client**.

## The four messages

The client does not yet have an address. So it talks to the whole local network by [broadcast](/?c=reseau&s=services-reseau&p=diffusion-et-multidiffusion) (a send to all machines), to the address `255.255.255.255`, with `0.0.0.0` as source address.

```text
client (no address)                                     server (router)
  |  DHCPDISCOVER  "is there a DHCP server?"       --->  |  broadcast
  |<---  DHCPOFFER  "I offer 192.168.1.10"               |
  |  DHCPREQUEST   "I take that one"               --->  |  broadcast
  |<---  DHCPACK    "granted, here are the settings"     |
```

| Message | Sent by | Meaning |
|---|---|---|
| `DHCPDISCOVER` | Client | Look for servers |
| `DHCPOFFER` | Server | Offer an address and settings |
| `DHCPREQUEST` | Client | Accept an offer. Broadcast: the other servers learn theirs is declined |
| `DHCPACK` | Server | Confirm |
| `DHCPNAK` | Server | Refuse (address became wrong, for example after a network change) |
| `DHCPDECLINE` | Client | Report that the address is already in use |
| `DHCPRELEASE` | Client | Give back the address |

These messages travel in [UDP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) (a transport with no connection to open). The server listens on [port](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) (the number designating a program) `67`, the client on `68`.

A broadcast does not cross a router. When the server is on another network, a **DHCP relay** receives the request and forwards it.

## The lease

The address is not given, it is **lent** for a duration: the **lease**. The client tries to extend it before the end.

```text
0 %                        50 % (T1)                   87.5 % (T2)        100 %
|---- address in use -----|--- request to the server ----|-- to any server --|
                                   that granted the lease                    expiry
```

| Instant | Default value | Client action |
|---|---|---|
| **T1** | 50% of the lease | Asks the server that granted it to extend it |
| **T2** | 87.5% of the lease | Without reply, asks any server by broadcast |
| Expiry | 100% | Stops using the address and starts over |

On reboot, a client may directly ask for its old address again with a `DHCPREQUEST`, without going through discovery again.

## Options: gateway, DNS

Besides the address, the server sends **options**, numbered settings ([RFC 2132](https://www.rfc-editor.org/rfc/rfc2132)).

| Option | Setting | Value in the common thread |
|---|---|---|
| 1 | The [mask](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr), which delimits the local network | `255.255.255.0` (`/24`) |
| 3 | The **gateway** (*router*), the way out of the local network | `192.168.1.1` |
| 6 | The [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) servers, which translate names | `192.168.1.1` |
| 12 | The client machine's name | |
| 51 | The lease duration | |
| 42 | The time servers ([NTP](/?c=reseau&s=services-reseau&p=ntp)) | |

On Linux, these settings can be read without special rights.

```bash
# addresses of each network card, with the remaining validity time (valid_lft)
ip address

# routing table: the "default" line gives the gateway
ip route
```

Excerpt of the `ip route` output (documentation values):

```text
default via 192.168.1.1 dev eth0 proto dhcp src 192.168.1.10
```

| Piece | Meaning |
|---|---|
| `default via 192.168.1.1` | Everything leaving the local network goes through the home router |
| `dev eth0` | The network card used |
| `proto dhcp` | This route comes from DHCP |
| `src 192.168.1.10` | The computer's address |

The exchange itself can only be observed with a traffic capture, which requires administrator rights: it has **not been replayed** here.

With no reply at all, some systems pick an address in `169.254.x.x` themselves ([RFC 3927](https://www.rfc-editor.org/rfc/rfc3927)), valid on the local network only. Seeing it usually means no DHCP server answered.

## DHCPv6

[IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) (version 6 of the IP protocol) has its own version, **DHCPv6** ([RFC 9915](https://www.rfc-editor.org/rfc/rfc9915)). It works with the advertisements that routers send by themselves ([neighbor discovery](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins)).

| | DHCP (IPv4) | DHCPv6 |
|---|---|---|
| Usual messages | Discover, Offer, Request, Ack | Solicit, Advertise, Request, Reply |
| Possible short exchange | | Solicit then Reply (*Rapid Commit* option) |
| Destination of the first request | Broadcast | Group `ff02::1:2` (DHCPv6 servers and relays) |
| Client and server ports | 68 and 67 | 546 and 547 |
| Gateway | Option 3 | Router advertisements, not DHCPv6 |
| DNS servers | Option 6 | DHCPv6, or router advertisements ([RFC 8106](https://www.rfc-editor.org/rfc/rfc8106)) |

## Rogue DHCP server

DHCP does not authenticate the server in its common use: RFC 2131 itself calls it not very secure. Any machine on the network can answer requests and hand out false settings.

```text
client ---- DHCPDISCOVER (broadcast) ----> real server: gateway = the home router
                              \----------> rogue server: gateway = the attacker
```

| False setting distributed | Effect |
|---|---|
| Gateway | Outgoing traffic goes through the attacker's machine |
| DNS server | Names lead to false addresses |
| Address already taken | Conflict, outages |

| Defense | Principle |
|---|---|
| **DHCP snooping** on the switch (the box connecting the network's cables) | Server replies are only accepted on the port where the real server is plugged in |
| **DHCPv6-Shield** ([RFC 7610](https://www.rfc-editor.org/rfc/rfc7610)) | The same idea for DHCPv6 |
| Encrypt exchanges and verify the server's identity ([certificates](/?c=securite&s=cybersecurite&p=cryptographie-appliquee)) | A redirection is no longer enough to pose as a site |

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Plugging in one more box or router with DHCP enabled | Two servers hand out contradictory settings | A single server per local network, disable the other |
| Manually fixing an address taken from the distributed range | The server may lend it to another | Reserve the address in the server, or choose it outside the range |
| Hunting an Internet outage with a `169.254.x.x` address | The configuration was not received | Check the cable, Wi-Fi and DHCP server |
| Believing a received address will never change | It is a lease | Create a reservation for a home server |

## Best practices

- Assign fixed addresses by reservation (the server associates an address with the [MAC address](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs), the number of the network card).
- On a shared network, enable DHCP snooping.
- Facing an outage, read the address first, then the default route, then the DNS.

## Key Takeaways

| To remember | Detail |
|---|---|
| Role | Lend an address and give mask, gateway and DNS |
| Exchange | Discover, Offer, Request, Ack |
| Lease | Extended from 50% of its duration by default |
| IPv6 | DHCPv6; the gateway comes from router advertisements |
| Risk | A rogue server can divert traffic |
