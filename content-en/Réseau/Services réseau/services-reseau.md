---
order: 4
---

# Network services

A machine joining a network needs an address, to translate names into addresses, and the right time. Programs on the network provide these services automatically: this subsection presents them, along with other ways for machines to find each other and share.

## What a network provides automatically

A **network service** is a program that answers requests from other machines, each following a **protocol** (a set of exchange rules).

| Computer's need | Without the service | Service | Expanded acronym |
|---|---|---|---|
| An [IP address](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) | Type it by hand on each machine | **DHCP** | *Dynamic Host Configuration Protocol* |
| Translate a name into an address | Memorize the addresses | **DNS** | *Domain Name System* |
| The right time | Set each clock | **NTP** | *Network Time Protocol* |
| Find a neighboring printer | Know its address | **mDNS** and **DNS-SD** | *Multicast DNS*, *DNS-Based Service Discovery* |

## A computer arrives

The client of the [common thread](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) plugs in at home. Here, in a typical order, is what it asks for before displaying the page of `www.example.test`.

```text
client                              router 192.168.1.1         distant servers
  |  1. DHCP: "an address?"  ------------->|
  |<-- 192.168.1.10, gateway, DNS ---------|
  |  2. ARP: "the router's MAC?" --------->|
  |  3. DNS: "www.example.test?" --------->| ------------------> name servers
  |<-- 203.0.113.10 -----------------------|
  |  4. NTP: "what time?" ---------------------------------------> time server
  |  5. connection to the web server, port 443 -----------------> 203.0.113.10
```

| Step | Chapter |
|---|---|
| 1 | [DHCP](/?c=reseau&s=services-reseau&p=dhcp) |
| 2 | [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins), which finds the number of the network card (**MAC address**) |
| 3 | [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) |
| 4 | [NTP](/?c=reseau&s=services-reseau&p=ntp) |
| 5 | [TCP connection](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) |

## In this subsection

| Order | Chapter | The question addressed |
|---|---|---|
| 1 | [DHCP](/?c=reseau&s=services-reseau&p=dhcp) | Where does a computer's address come from? |
| 2 | [DNS: resolving a name](/?c=reseau&s=services-reseau&p=dns-resolution) | Who knows which address a name corresponds to? |
| 3 | [DNS: records and caching](/?c=reseau&s=services-reseau&p=dns-enregistrements-et-cache) | What does the DNS contain, and how long is it remembered? |
| 4 | [Synchronizing time with NTP](/?c=reseau&s=services-reseau&p=ntp) | How to set a clock over a network? |
| 5 | [Broadcast and multicast](/?c=reseau&s=services-reseau&p=diffusion-et-multidiffusion) | How to talk to several machines at once? |
| 6 | [Service discovery](/?c=reseau&s=services-reseau&p=decouverte-de-services) | How to find a service without knowing its address? |
| 7 | [Peer-to-peer protocols](/?c=reseau&s=services-reseau&p=protocoles-pair-a-pair) | How to share between machines that are both clients and servers? |
