---
order: 3
---

# Transport and network programming

The [previous subsection](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets) brings a packet from one machine to another. What remains is to hand it to the right **program**, then to decide what to do if it gets lost. That is the job of the **transport** layer, and this subsection shows how a program makes use of it.

## The role of transport

A machine runs many programs at the same time: browser, mail, game. The IP address designates the machine; the **port**, a number, designates the program.

```text
   client 192.168.1.10                          server 203.0.113.10
  +---------------------+                     +---------------------+
  | browser     :50000 -|----- IP (packets) --|--> :443 web server  |
  | mail        :50001  |                     |    :22  SSH access  |
  +---------------------+                     +---------------------+
        programs              the machine             programs
```

SSH is the protocol that lets you open a [remote session](/?c=reseau&s=acces-distant-et-transferts&p=ssh) on a machine.

| Layer | Question | Answer |
|---|---|---|
| [Link](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip) | To which neighbor to hand it? | The MAC address, the number of the network card |
| [IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets) | To which machine? | The IP address |
| **Transport** | To which program? And if it gets lost? | The port, and the transport protocol |

## TCP, UDP, QUIC

A **protocol** is a set of exchange rules. Three transport protocols come up everywhere.

| | **TCP** | **UDP** | **QUIC** |
|---|---|---|---|
| Full name | *Transmission Control Protocol* | *User Datagram Protocol* | QUIC (a name, not an acronym) |
| Connection to open before sending | Yes | No | Yes |
| Arrival and order guaranteed | Yes | No | Yes, stream by stream |
| What the program receives | A continuous byte stream | Separate messages (**datagrams**) | Several independent streams |
| Encryption included | No | No | Yes |
| Carried by | IP | IP | UDP |
| Example use | Web pages, SSH, mail | Name resolution, live voice and video | HTTP/3, the recent version of the web protocol |
| Reference (official document, an **RFC**) | [RFC 9293](https://www.rfc-editor.org/rfc/rfc9293) | [RFC 768](https://www.rfc-editor.org/rfc/rfc768) | [RFC 9000](https://www.rfc-editor.org/rfc/rfc9000) |

A **byte** is 8 bits (8 digits each 0 or 1). A **stream** is a sequence of bytes that arrives in the order sent, with no separation between sends.

## In this subsection

| Order | Chapter | The question addressed |
|---|---|---|
| 1 | [Ports and sockets](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) | How to designate a program? |
| 2 | [Opening and closing a TCP connection](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) | What is exchanged before and after the data? |
| 3 | [TCP acknowledgments, retransmissions and throughput](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp) | How is nothing lost, and at what speed? |
| 4 | [Making two programs talk](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp) | How to write a UDP exchange and a TCP exchange? |
| 5 | [Sockets and Non-Blocking I/O](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante) | How to serve several clients at once? |
| 6 | [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic) | What does a transport built on UDP bring? |
