---
order: 7
---

# Network address translation (NAT)

A home router usually receives a single [public](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#private-and-public-addresses) IPv4 address (usable on the Internet) for all its devices. **NAT** (*Network Address Translation*) rewrites addresses along the way so they can share it ([RFC 3022](https://www.rfc-editor.org/rfc/rfc3022), an Internet reference document).

## The need

Private addresses (`192.168.1.10`) are not carried over the Internet. The server could not reply to an address that thousands of networks use.

```text
  192.168.1.10 ---+
                   \
  192.168.1.20 ------ router (NAT) - 198.51.100.20 ----> server 203.0.113.10
                   /
  192.168.1.30 ---+
```

| Form | What is rewritten |
|---|---|
| **Basic NAT** | The IP address only: one public address per active machine |
| **NAPT** (*Network Address Port Translation*) | The address **and the port**: a single public address for everyone. This is what a home router does |

A **port** is a number that designates a program on a machine.

## The translation table

When a packet goes out, the router records the mapping. On the way back, it reads it in reverse.

| Private address and port | Public address and port | Destination |
|---|---|---|
| `192.168.1.10:50000` | `198.51.100.20:50000` | `203.0.113.10:443` |
| `192.168.1.20:50000` | `198.51.100.20:50001` | `203.0.113.10:443` |

Both computers picked the same port `50000`: the router changes one to tell them apart.

```text
outbound: source 192.168.1.10:50000       -> rewritten to 198.51.100.20:50000
return  : destination 198.51.100.20:50000 -> rewritten to 192.168.1.10:50000
```

An unused entry is deleted after a delay. For **UDP** (a connectionless transport), [RFC 4787](https://www.rfc-editor.org/rfc/rfc4787) requires that it be no less than 2 minutes, with some exceptions. A program that stays silent longer sends small periodic messages to keep its entry.

The rewrite changes the header: the router recalculates the IP and TCP or UDP checksums (the values that detect corruption).

## Inbound forwarding

Without an entry in the table, a packet coming from the Internet does not know which computer to go to: it is dropped. To host a service at home, you create a fixed entry, **port forwarding**.

```text
Internet -> 198.51.100.20:8443  ==forwarding==>  192.168.1.20:443
```

| Setting of a forwarding rule | Example |
|---|---|
| External port | `8443` |
| Internal machine | `192.168.1.20` (**fixed** address) |
| Internal port | `443` |
| Protocol | TCP |

It is configured in the home router's administration interface. On a Linux router, the [`nft`](https://www.netfilter.org/projects/nftables/manpage.html) tool sets it up; the following commands require administrator rights (`sudo`) and have **not been replayed**. `eth1` designates here the Internet-side card.

```bash
# Allow the router to forward packets between its cards
sudo sysctl -w net.ipv4.ip_forward=1

# Create a "nat" table for IPv4
sudo nft add table ip nat

# Chain applied on the way out, after the route is chosen
sudo nft add chain ip nat postrouting '{ type nat hook postrouting priority srcnat; }'

# Leaving through eth1: replace the source with the address of this card
sudo nft add rule ip nat postrouting oifname "eth1" masquerade

# Chain applied on arrival, before the route is chosen
sudo nft add chain ip nat prerouting '{ type nat hook prerouting priority dstnat; }'

# Arriving on eth1, TCP port 8443: send to the internal machine
sudo nft add rule ip nat prerouting iifname "eth1" tcp dport 8443 dnat to 192.168.1.20:443
```

The same idea exists between a machine and its virtual machines: see [QEMU and forwarding](/?c=infrastructure-devops&s=administration-systeme&p=qemu-kvm-et-disques-qcow2). An [SSH tunnel](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) forwards ports without touching the home router.

## Limits

| Limit | Explanation |
|---|---|
| No spontaneous inbound connection | A forwarding rule is needed, or the inside must have spoken first |
| Protocols that write an address inside their data (FTP, a file transfer) | The router must understand and fix them, which encryption prevents |
| **Double NAT** | Two boxes in series: two forwarding rules to set up |
| **Carrier-grade NAT** (*CGNAT*) | The provider itself shares one address among subscribers, using the `100.64.0.0/10` block ([RFC 6598](https://www.rfc-editor.org/rfc/rfc6598)): forwarding on your router is no longer enough to be reachable |
| Logs | The server only sees one address for a whole household |

NAT **is not a firewall**: it blocks unexpected arrivals as a side effect, with no explicit security rule. In [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6), public addresses make this sharing unnecessary: protection falls back to the firewall (the traffic filter).

[Peer-to-peer](/?c=reseau&s=services-reseau&p=protocoles-pair-a-pair) applications, where two individuals reach each other directly, are the first to be hampered by NAT.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Forwarding to a randomly assigned address | It may change | Reserve a fixed address for the machine |
| Testing the forwarding from your own network | Some home routers do not handle it from the inside | Test from an outside connection |
| Opening a port to an outdated service | The whole Internet can reach it | Update, authenticate, or go through an encrypted tunnel |
| Confusing the computer's address with the one seen by the server | The router replaces it | Look at both |

## Best practices

- Only open the necessary ports, and close them after use.
- List the active forwarding rules from time to time.
- For remote access, prefer an encrypted tunnel to an exposed port.

## Key Takeaways

| To remember | Detail |
|---|---|
| Role | Sharing one public address among several machines |
| Mechanism | A "private, public" table, read in both directions |
| Inbound | Only through explicit forwarding |
| Security | NAT does not replace a firewall |
