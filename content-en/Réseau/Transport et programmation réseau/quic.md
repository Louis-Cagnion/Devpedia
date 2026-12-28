---
order: 6
---

# QUIC

**QUIC** is a recent transport protocol ([RFC 9000](https://www.rfc-editor.org/rfc/rfc9000), an official Internet document): reliable like [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp), encrypted by default, and able to run several independent exchanges over a single connection. **HTTP/3**, the recent version of the web page protocol, relies on it ([RFC 9114](https://www.rfc-editor.org/rfc/rfc9114)).

This chapter describes what these documents say: no QUIC exchange is run here, as the Python standard library does not offer it.

## Why on top of UDP

QUIC travels in [UDP datagrams](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#a-udp-datagram) (self-contained messages, no guarantee). RFC 9000 explains this choice: it eases deployment on existing systems and networks.

```text
      TCP + encryption                        QUIC
  +----------------------+          +----------------------------+
  | application (HTTP/2) |          | application (HTTP/3)       |
  +----------------------+          +----------------------------+
  | TLS (encryption)     |          | QUIC: reliability, streams,|
  +----------------------+          |       congestion, TLS      |
  | TCP                  |          +----------------------------+
  +----------------------+          | UDP (ports)                |
  | IP                   |          +----------------------------+
  +----------------------+          | IP                         |
                                    +----------------------------+
```

**TLS** (*Transport Layer Security*) is the web's encryption layer: it makes exchanges unreadable in transit and lets the client check whom it is talking to (see [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats)).

| Job | Who does it under TCP | Who does it under QUIC |
|---|---|---|
| Designating the program | TCP port | UDP port |
| Numbering, acknowledging, retransmitting | TCP, in the system | QUIC |
| Flow and [congestion](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#congestion-control) control | TCP | QUIC ([RFC 9002](https://www.rfc-editor.org/rfc/rfc9002)) |
| Encrypting | TLS, separately | QUIC, with TLS 1.3 built in |

UDP only brings ports: everything else, QUIC redoes.

## Handshake with TLS

Under TCP, you first need the [TCP handshake](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#three-exchanges), then the encryption one. QUIC merges both ([RFC 9001](https://www.rfc-editor.org/rfc/rfc9001)).

```text
 TCP then TLS 1.3                        QUIC
 SYN        -------->                    first packet (with TLS)    -------->
            <-------- SYN+ACK                       <--------  reply (with TLS)
 ACK        -------->                    application data           -------->
 TLS start  -------->
            <-------- TLS reply
 data       -------->
```

A **round trip** (**RTT**, *Round-Trip Time*) is the time for a message to leave and the reply to come back.

| Mode | Before sending data | Condition |
|---|---|---|
| **1-RTT** | One round trip | First meeting |
| **0-RTT** | No waiting | The client already talked to this server and keeps information from last time |

0-RTT has a price: an attacker can **replay** this early data (send it a second time). RFC 9001 therefore reserves it for requests without harmful effect if repeated: reading a page, yes; placing an order, no.

The client's first datagram must weigh at least 1200 bytes. And as long as the peer's address is not verified, the server does not send back more than three times what it received: this prevents using it to flood a victim whose address was spoofed ([RFC 9000](https://www.rfc-editor.org/rfc/rfc9000)).

## Independent streams

A **stream** is an ordered sequence of bytes inside the connection. A QUIC connection carries several, numbered.

With [HTTP/2 over TCP](https://www.rfc-editor.org/rfc/rfc9113), several files share **a single** TCP stream. If a packet is lost, everything after waits for the retransmission, even unrelated files: this is **head-of-line blocking**.

```text
 TCP  :  [image][style][image X lost][script][style]    everything stops at the X

 QUIC :  stream 0  [image][image X lost]                only stream 0 waits
         stream 4  [style][style]                       delivered
         stream 8  [script]                             delivered
```

| | HTTP/2 over TCP | HTTP/3 over QUIC |
|---|---|---|
| Simultaneous exchanges | Yes, on one TCP stream | Yes, one QUIC stream each |
| A loss blocks | All exchanges | Only the affected stream |
| Packet number after a resend | Original sequence number | Always a new number |

The last point helps measure the round-trip time: an acknowledgment unambiguously designates the copy received ([RFC 9002](https://www.rfc-editor.org/rfc/rfc9002)), which TCP cannot do out of the box.

## Network change

A TCP connection is tied to [four values](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#the-four-tuple-of-a-connection): addresses and ports. A phone moving from [Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi) to the mobile network changes address, and the connection dies.

QUIC identifies the connection with a **connection ID**, carried in its packets. The address may change: this is **connection migration** ([RFC 9000](https://www.rfc-editor.org/rfc/rfc9000)).

```text
 before:  192.168.1.10:50000  --- ID A --->  203.0.113.10:443
 after :  198.51.100.77:61000 --- ID B --->  203.0.113.10:443
          same connection: the streams continue
```

| Rule | Detail |
|---|---|
| Who may migrate | The **client** only, in this version |
| Privacy | The ID changes with the path, so that an observer does not link the two addresses |
| Verification | The server tests the new path before sending much on it |
| [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) | A port change by the home router is tolerated the same way |

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Opening only TCP port 443 on the firewall (the traffic filter) | HTTP/3 goes over **UDP** 443 (or another advertised port) | Also allow UDP, or accept fallback to TCP |
| Sending in 0-RTT an action that modifies data | It can be replayed | Reserve 0-RTT for reading |
| Believing UDP means "unreliable" here | QUIC adds reliability | Distinguish the carrier from the protocol |
| Expecting order between streams | Only order **within** a stream is guaranteed | Do not make one stream depend on another |
| Believing QUIC removes all waiting after a loss | The affected stream waits for its retransmission | Spread independent data over separate streams |

## Best practices

- Use a library or web server that implements QUIC, do not write it yourself.
- Keep HTTP/2 over TCP access: a network may filter UDP.
- Check the version used in the browser's tools before diagnosing slowness.

## Key Takeaways

| To remember | Detail |
|---|---|
| Carrier | UDP; reliability and encryption are inside QUIC |
| Opening | 1-RTT, or 0-RTT if already known (replayable) |
| Streams | Independent: a loss blocks only one |
| Migration | The connection survives an address change |
| Use | HTTP/3 |
