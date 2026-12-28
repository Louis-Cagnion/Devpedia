---
order: 2
---

# IP and the path of packets

The [previous subsection](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) stopped at the door of the local network. Here, the data crosses it: how an address designates a machine anywhere, how each relay chooses the rest of the path, and how the reply comes back.

## The role of IP

**IP** (*Internet Protocol*) is the protocol (a set of exchange rules) that gives an address to each machine and carries data from one network to another, cut into blocks called **packets**.

| IP does | IP does not |
|---|---|
| Address the source and the destination | Guarantee that the packet arrives |
| Move the packet forward from network to network | Guarantee that packets arrive in order |
| Accept networks of different natures (cable, Wi-Fi, fiber) | Resend a lost packet |

What is missing is added above, by the [transport](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip) layer (the one linking two programs, with TCP in particular).

There are two versions in service: **IPv4**, with 32-bit addresses (a **bit** is 0 or 1), and **IPv6**, with 128-bit addresses.

## Outbound and return diagram

The course's [common thread](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local): the client `192.168.1.10` asks the server `203.0.113.10` for a page.

```text
                    outbound: source 192.168.1.10, destination 203.0.113.10
   client ----> box (router) ----> Internet routers ----> server
   client <---- box (router) <---- Internet routers <---- server
                    return: the two addresses are swapped
```

A **router** is a device that links different networks and passes packets from one to the other. The box replaces the client's private address on the way: this is [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat).

## In this subsection

| Order | Chapter | The question addressed |
|---|---|---|
| 1 | [Network fundamentals](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) | IP address, mask, gateway: what are they? |
| 2 | [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) | How to write and obtain a 128-bit address? |
| 3 | [Computing subnets](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr) | How to split an address block? |
| 4 | [Choosing a route](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage) | Which way to send a packet? |
| 5 | [The path of a packet](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet) | What changes at each relay, and how does the reply come back? |
| 6 | [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp) | How does the network signal a problem? |
| 7 | [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) | How does a home router share a single public address? |
| 8 | [MTU and fragmentation](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation) | What to do with a packet that is too big? |
| 9 | [OSPF and BGP](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage-dynamique-ospf-bgp) | How do routers learn the paths? |
