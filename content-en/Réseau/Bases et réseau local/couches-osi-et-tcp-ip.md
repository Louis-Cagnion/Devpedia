---
order: 7
---

# OSI and TCP/IP layers on one exchange

The previous chapters saw signals, frames and addresses. **Layers** put all this in order: each one has a task, and relies on the one below. This chapter applies them to the page request of the [common thread](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local).

## Why layers

A **protocol** is a set of exchange rules. Instead of one giant protocol, several are stacked, each with one responsibility.

| Advantage | Example |
|---|---|
| Changing one layer without touching the others | Moving from cable to [Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi): the web page does not change |
| Reusing | The same IP protocol carries the web, mail, games |
| Diagnosing | Looking for the failure layer by layer |

It is like sending a parcel: you write the letter, it is put in an envelope, then in a mail bag, then in a truck. The truck does not read the letter.

## The two models face to face

Two divisions are common. The **OSI model** (*Open Systems Interconnection*), standardized by the [ITU](https://www.itu.int/rec/T-REC-X.200) (the United Nations telecommunications agency, recommendation X.200), has 7 layers. The **TCP/IP model**, the Internet one, has 4 ([RFC 1122](https://www.rfc-editor.org/rfc/rfc1122), an Internet reference document).

| OSI layer | TCP/IP layer | Role | Examples |
|---|---|---|---|
| 7. Application | Application | The program's protocol | HTTP (web), DNS (names) |
| 6. Presentation | Application | Data format and encryption | TLS, placed here by approximation |
| 5. Session | Application | Open and follow a conversation | Rarely a separate protocol |
| 4. Transport | Transport | Exchange between two programs | **TCP**, **UDP** |
| 3. Network | Internet | Address and route between networks | **IP**, the router |
| 2. Data link | Link | Hand over to a neighbor of the local network | Ethernet, MAC addresses, switch |
| 1. Physical | Link | The signal on the medium | Cable, fiber, radio waves |

RFC 1122 specifies that its application layer gathers the functions of the OSI presentation and application layers. In practice, people talk in OSI numbers ("a layer 2 problem") even though the Internet follows TCP/IP.

| Acronym | Meaning |
|---|---|
| **HTTP** | *HyperText Transfer Protocol*, the protocol of web pages ([API and HTTP](/?c=infrastructure-devops&s=infrastructure&p=api-et-http)) |
| **[DNS](/?c=reseau&s=services-reseau&p=dns-resolution)** | *Domain Name System*, translates a name such as `www.example.test` into an IP address |
| **TLS** | *Transport Layer Security*, encrypts exchanges |
| **TCP** | *Transmission Control Protocol*, reliable transport: it numbers and resends what gets lost ([sockets](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante)) |
| **UDP** | *User Datagram Protocol*, transport without arrival guarantee |
| **IP** | *Internet Protocol*, addresses and routing ([fundamentals](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)) |

## Encapsulation on the common thread

On sending, each layer adds its **header** (information placed in front of the data) around what it receives from the layer above. This is **encapsulation**. The recipient does the reverse: it removes the headers one by one, **decapsulation**.

```text
application                                      [ HTTP request ]
transport                              [ TCP header ][ HTTP request ]
internet                  [ IP header ][ TCP header ][ HTTP request ]
link       [ Ethernet header ][ IP header ][ TCP header ][ HTTP request ][ FCS ]
physical                        signal on the cable or in the air
```

The **FCS** is the check value placed at the end of a [frame](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs). Each level has a name for its unit.

| Layer | Name of the unit | Address used | Value in the common thread |
|---|---|---|---|
| Application | Message | Name | `www.example.test` |
| Transport | **Segment** (TCP) or **datagram** (UDP) | **Port**, number of the targeted program | 443 |
| Internet | **Packet** | IP address | `192.168.1.10` to `203.0.113.10` |
| Link | **Frame** | MAC address | `...53:10` to `...53:01` |

IPv4 and TCP headers are each at least 20 bytes ([RFC 791](https://www.rfc-editor.org/rfc/rfc791), [RFC 9293](https://www.rfc-editor.org/rfc/rfc9293)). A frame carries at most 1500 bytes of data: so at most 1460 bytes remain for the application when both headers are minimal.

The complete path:

| Step | Who | Layers read | What changes |
|---|---|---|---|
| 1 | Client `192.168.1.10` | 7 to 1 | Adds all headers; destination MAC = that of the router |
| 2 | Switch | 1 and 2 | Nothing, it forwards according to the MAC |
| 3 | Box (router) | 1 to 3 | Discards the frame, builds a new one for the next network |
| 4 | Internet routers | 1 to 3 | Same at each **hop** (passage through a router) |
| 5 | Server `203.0.113.10` | 1 to 7 | Removes the headers and reads the request |

Two rules to remember from this table:

| Address | During the path |
|---|---|
| **MAC** | Changes at each network crossed |
| **IP** | Stays the same end to end, **except** when a device rewrites it: this is **NAT**, done by the router for private addresses such as `192.168.1.10` ([NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat)) |

Before the first frame, two other mechanisms acted: DNS translated the name into `203.0.113.10`, and [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins) found the router's MAC.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Believing the models are a strict law | Some protocols straddle layers (TLS, ARP) | Use them as a map, not as a rule |
| Confusing packet, frame and segment | They designate different levels | Use the name of the level concerned |
| Saying the IP address never changes | NAT rewrites it | Check whether there is a NAT on the path |
| Looking for the failure at the top while the cable is unplugged | Upper layers depend on lower ones | Work up from the bottom |

## Best practices

- Diagnose from bottom to top: link (card `UP`), IP, transport, application.
- In an error message, spot the layer at stake (address not found, connection refused, error page).
- Encrypt at the application or transport level (HTTPS) without relying on the lower layers.

## Key Takeaways

| To remember | Detail |
|---|---|
| Two models | OSI in 7 layers, TCP/IP in 4 |
| Encapsulation | Each layer adds its header, the recipient removes them |
| Units | Message, segment or datagram, packet, frame |
| Path | The MAC changes at each hop, the IP only with a NAT |
