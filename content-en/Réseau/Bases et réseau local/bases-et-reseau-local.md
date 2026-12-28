---
order: 1
---

# Basics and local network

A **computer network** is a set of machines linked so that they can exchange data. This subsection starts with the machines of a single place: who asks and who answers, how data travels over a cable or over radio waves, and how a machine finds another one next to it.

## What a network is

To exchange data, machines need three things.

| Need | What it is | Example |
|---|---|---|
| A **medium** | What carries the signal from one machine to another | A cable, or the Wi-Fi radio waves |
| An **address** | A number that designates the target machine | `192.168.1.10` |
| A **protocol** | A set of rules both sides follow to understand each other | HTTP, the protocol of web pages |

It is the same logic as mail: a means of transport, an address on the envelope, and a language the recipient reads.

```text
computer ---- medium ---- linking device ---- medium ---- other machine
(address)                 (forwards)                      (address)
```

## The common thread

The whole Networking course follows the same exchange: a home computer asks a remote server for a page. All the addresses below are **reserved for documentation**: they designate no real machine, you can copy them without risk.

```text
  local network (the home)                              Internet

  client                         router                   server
  192.168.1.10/24 ------------ 192.168.1.1 ---- ... ---- www.example.test
  MAC 00:00:5e:00:53:10        MAC 00:00:5e:00:53:01      203.0.113.10, port 443
```

| Element | Value | Meaning, in one sentence |
|---|---|---|
| Client | `192.168.1.10/24` | The computer that asks; `/24` says that the first 24 bits of the address designate the local network ([see the fundamentals](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)) |
| **Gateway** | `192.168.1.1` | The exit door of the local network, here the home router |
| Server | `www.example.test`, `203.0.113.10` | The machine that answers; a readable name and its address |
| **Port** | `443` | A number that designates the targeted program on the machine (here the encrypted web server) |
| **MAC address** | `00:00:5e:00:53:10` | The number of the network card, used inside the local network |

The `203.0.113.x` addresses are reserved for documentation by [RFC 5737](https://www.rfc-editor.org/rfc/rfc5737) and `.test` names by [RFC 6761](https://www.rfc-editor.org/rfc/rfc6761). An **RFC** is a document published by the IETF, the body that defines Internet protocols. MAC addresses in `00:00:5e:00:53:..` are reserved by [RFC 9542](https://www.rfc-editor.org/rfc/rfc9542).

## In this subsection

| Order | Chapter | The question addressed |
|---|---|---|
| 1 | [Client, server and network shapes](/?c=reseau&s=bases-et-reseau-local&p=client-serveur-lan-wan-et-topologies) | Who asks, who answers, and how are machines linked? |
| 2 | [From disk to signal](/?c=reseau&s=bases-et-reseau-local&p=du-disque-au-signal) | How does a file become a current, a light or a wave? |
| 3 | [Ethernet, frames and switches](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) | How does data travel over a cable? |
| 4 | [Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi) | What changes without a wire? |
| 5 | [ARP and neighbor discovery](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins) | How to find the network card of a neighboring IP address? |
| 6 | [VLANs](/?c=reseau&s=bases-et-reseau-local&p=vlan) | How to split one local network into several? |
| 7 | [OSI and TCP/IP layers](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip) | How does everything fit together on a complete exchange? |
