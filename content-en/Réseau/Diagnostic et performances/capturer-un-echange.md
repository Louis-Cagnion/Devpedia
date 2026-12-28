---
order: 1
---

# Observing an exchange with tcpdump and Wireshark

A program only says "connection impossible". A **capture** (a copy of the packets passing through a network card) shows what really left and what came back. A **packet** is a block of data carrying its source and destination addresses; the **network card** is the component, wired or wireless, that connects the machine to the network.

| Tool | Form | Typical use |
|---|---|---|
| [`tcpdump`](https://www.tcpdump.org/manpages/tcpdump.1.html) | [Terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) command | On a server, without a graphical screen |
| [Wireshark](https://www.wireshark.org/docs/wsug_html_chunked/) | Window with menus | Explore a capture packet by packet |

Both read the same file format, **pcap** (a capture file, `.pcap` extension). You can therefore capture with one and read with the other.

## Capturing

Capturing requires special rights, because data of other programs is then seen. Without them, on Linux:

```bash
# -i lo : listen on the loopback interface (the machine talking to itself)
# -c 1  : stop after one packet
tcpdump -i lo -c 1
```

```text
tcpdump: lo: You don't have permission to perform this capture on that device
(socket: Operation not permitted)
```

An **interface** is a network entry point of the machine: `lo` is the loopback (`127.0.0.1`), `eth0` a common name for a wired card.

With administrator rights (`sudo`, which runs a command as administrator), the following commands are **not replayed** here.

```bash
# list the interfaces on which you can capture
sudo tcpdump -D

# display live the packets of port 8495 on the loopback
# -n: keep addresses and ports as numbers, without translating them into names
sudo tcpdump -i lo -n port 8495

# save 100 packets to a file, to read them later
sudo tcpdump -i eth0 -c 100 -w capture.pcap

# reread the file (no special right if the file belongs to you)
tcpdump -n -r capture.pcap
```

| Option | Effect ([manual](https://man7.org/linux/man-pages/man8/tcpdump.8.html)) |
|---|---|
| `-i` | Choose the interface |
| `-n` | Do not translate addresses and ports into names |
| `-c` | Stop after this number of packets |
| `-w` | Write the packets to a file |
| `-r` | Read a file instead of listening to the network |
| `-v` | Show more detail ([TTL](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#ttl), length, checks) |
| `-e` | Add the header of the [frame](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs#the-frame-field-by-field) (MAC addresses) |
| `-A` | Show the content of packets as text |

A **MAC address** is the identifier of a network card on the local network. A **header** is the part of a packet that precedes the data and says who it is for.

In Wireshark, you choose an interface in the welcome list to start capturing. On Linux, capture goes through a small separate program, `dumpcap`, which is given the rights; do not run the whole graphical interface as administrator ([capture privileges](https://wiki.wireshark.org/CaptureSetup/CapturePrivileges)).

## Filters

A machine exchanges data constantly. A **filter** keeps only the packets that meet a condition. tcpdump and Wireshark do not use the same notation.

| Meaning of the filter | `tcpdump` ([syntax](https://www.tcpdump.org/manpages/pcap-filter.7.html)) | Wireshark display ([syntax](https://www.wireshark.org/docs/wsug_html_chunked/ChWorkBuildDisplayFilterSection.html)) |
|---|---|---|
| One address | `host 192.168.1.1` | `ip.addr == 192.168.1.1` |
| One TCP port | `tcp port 80` | `tcp.port == 80` |
| DNS | `udp port 53` | `dns` |
| Connection requests | `tcp[tcpflags] & tcp-syn != 0` | `tcp.flags.syn == 1` |
| Two conditions | `host 192.168.1.1 and udp` | `ip.addr == 192.168.1.1 and dns` |

**TCP** is the transport that opens a connection and resends what gets lost; **UDP** sends messages without guarantee; **DNS** translates a name into an address. `tcp-syn` designates the `SYN` flag (a box of the header that asks to open a [TCP connection](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#three-exchanges)).

Wireshark also has a [**capture filter**](https://www.wireshark.org/docs/wsug_html_chunked/ChCapCaptureFilterSection.html), set before capturing, which uses the `tcpdump` syntax. The **display filter** of the table, for its part, hides already recorded packets without deleting them.

## Reading a local exchange

Without administrator rights, you can practice on a fabricated file. The [Python](/?c=langages&s=python&p=python) program (a programming language) below writes `exchange.pcap`: a fake exchange of the common thread, with the name request, then a page requested in **HTTP** (the protocol of web pages), on port 80 and therefore in clear. This is **not** a capture: the addresses are documentation values.

```python
import socket
import struct

CLIENT, ROUTER, SERVER = "192.168.1.10", "192.168.1.1", "203.0.113.10"
MAC_CLIENT, MAC_ROUTER = "00005e005310", "00005e005301"
SYN, ACK, PSH, FIN = 0x02, 0x10, 0x08, 0x01      # the TCP flags

def ip(src, dst, protocol, content):
    """Wraps the content in an IPv4 header then an Ethernet header."""
    # struct.pack stores numbers as bytes (one byte = 8 bits); TTL = 64
    header = struct.pack("!BBHHHBBH4s4s", 0x45, 0, 20 + len(content), 0, 0, 64,
                         protocol, 0, socket.inet_aton(src), socket.inet_aton(dst))
    # the frame goes from the machine to the router, or from the router to the machine
    macs = MAC_ROUTER + MAC_CLIENT if src == CLIENT else MAC_CLIENT + MAC_ROUTER
    return bytes.fromhex(macs + "0800") + header + content

def udp(src, sp, dst, dp, data):
    """A UDP datagram (a message) from src:sp to dst:dp."""
    header = struct.pack("!HHHH", sp, dp, 8 + len(data), 0)
    return ip(src, dst, 17, header + data)

def tcp(src, sp, dst, dp, seq, ack, flags, data=b""):
    """A TCP segment; the checksum (error guard) stays zero."""
    header = struct.pack("!HHIIBBHHH", sp, dp, seq, ack, 5 << 4, flags, 64240, 0, 0)
    return ip(src, dst, 6, header + data)

name = b"\x03www\x07example\x04test\x00"
question = name + struct.pack("!HH", 1, 1)                 # type A, Internet class
query = struct.pack("!6H", 4242, 0x0100, 1, 0, 0, 0) + question
answer = struct.pack("!6H", 4242, 0x8180, 1, 1, 0, 0) + question
answer += struct.pack("!HHHIH", 0xC00C, 1, 1, 300, 4) + socket.inet_aton(SERVER)
get = b"GET / HTTP/1.1\r\nHost: www.example.test\r\n\r\n"
ok = b"HTTP/1.1 200 OK\r\nContent-Length: 7\r\n\r\nwelcome"

c, s = (CLIENT, 50000, SERVER, 80), (SERVER, 80, CLIENT, 50000)
end_get, end_ok = 1 + len(get), 1 + len(ok)

# each pair: (instant in milliseconds, frame)
exchange = [
    (0, udp(CLIENT, 53124, ROUTER, 53, query)),
    (3, udp(ROUTER, 53, CLIENT, 53124, answer)),
    (4, tcp(*c, 0, 0, SYN)),
    (24, tcp(*s, 0, 1, SYN | ACK)),
    (24, tcp(*c, 1, 1, ACK)),
    (25, tcp(*c, 1, 1, PSH | ACK, get)),
    (45, tcp(*s, 1, end_get, ACK)),
    (47, tcp(*s, 1, end_get, PSH | ACK, ok)),
    (47, tcp(*c, end_get, end_ok, ACK)),
    (48, tcp(*c, end_get, end_ok, FIN | ACK)),
    (68, tcp(*s, end_ok, end_get + 1, FIN | ACK)),
    (68, tcp(*c, end_get + 1, end_ok + 1, ACK)),
]

with open("exchange.pcap", "wb") as file:
    # pcap format header; the last number, 1, means "Ethernet"
    file.write(struct.pack("<IHHiIII", 0xA1B2C3D4, 2, 4, 0, 0, 65535, 1))
    for instant, frame in exchange:
        size = len(frame)
        file.write(struct.pack("<IIII", 1, instant * 1000, size, size) + frame)
```

Save it under the name `make.py`, then:

```bash
# build the exchange.pcap file
python3 make.py

# -n: numbers; -r: read the file; -ttttt: time elapsed since the first packet
tcpdump -n -r exchange.pcap -ttttt
```

```text
reading from file exchange.pcap, link-type EN10MB (Ethernet), snapshot length 65535
 00:00:00.000000 IP 192.168.1.10.53124 > 192.168.1.1.53: 4242+ A? www.example.test. (34)
 00:00:00.003000 IP 192.168.1.1.53 > 192.168.1.10.53124: 4242 1/0/0 A 203.0.113.10 (50)
 00:00:00.004000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [S], seq 0, win 64240, length 0
 00:00:00.024000 IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [S.], seq 0, ack 1, win 64240, length 0
 00:00:00.024000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [.], ack 1, win 64240, length 0
 00:00:00.025000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [P.], seq 1:43, ack 1, win 64240, length 42: HTTP: GET / HTTP/1.1
 00:00:00.045000 IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [.], ack 43, win 64240, length 0
 00:00:00.047000 IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [P.], seq 1:46, ack 43, win 64240, length 45: HTTP: HTTP/1.1 200 OK
 00:00:00.047000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [.], ack 46, win 64240, length 0
 00:00:00.048000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [F.], seq 43, ack 46, win 64240, length 0
 00:00:00.068000 IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [F.], seq 46, ack 44, win 64240, length 0
 00:00:00.068000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [.], ack 47, win 64240, length 0
```

Each line follows the same model.

```text
 time         IP  source.port     >  destination.port : details
 00:00:00.004 IP 192.168.1.10.50000 > 203.0.113.10.80 : Flags [S], seq 0, ...
                 \__________/ \___/   \__________/ \_/
                   address    port      address    port
```

| Piece | Meaning |
|---|---|
| `4242+ A?` | DNS question number 4242; `+` asks to look for the complete answer; `A?` asks for the IPv4 address |
| `1/0/0` | 1 answer, 0 authoritative servers, 0 additional information |
| `[S]`, `[S.]`, `[.]` | `SYN`, `SYN` with acknowledgment (`ACK`, noted `.`), acknowledgment alone |
| `[P.]`, `[F.]` | Data to transmit right away (`PSH`), end of sending (`FIN`), with acknowledgment |
| `seq 1:43` | Bytes 1 to 42 of the send ([sequence numbers](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#sequence-numbers)) |
| `ack 43` | "I received everything up to 42, send 43" |
| `win 64240` | Space available at the sender to receive, in bytes |
| `length 42` | Number of data bytes |

By default, `seq` and `ack` are counted from the start of the connection and not with the real values; `-S` shows the real ones.

Three immediate readings on this file:

| Observation | What it says |
|---|---|
| `[S]`, `[S.]`, `[.]` | The connection is open |
| 20 ms between `[S]` and `[S.]` | Round-trip time to the server |
| `HTTP: HTTP/1.1 200 OK` | The server accepted the request |

And what you would see if it failed:

| What you see | Probable reading |
|---|---|
| The `[S]` repeats without reply | Lost packet, machine off or silent filter ([retries](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#when-the-request-gets-no-reply)) |
| `[S]` then `[R.]` | Connection refused: `R` (`RST`, reset), no program on the port |
| The DNS question without reply | The name server is unreachable |
| The connection opens, the request leaves, nothing comes back | The failure is on the application side |

To keep only a part, add a filter at the end of the command:

```bash
# only the packets carrying SYN (the first two of the connection)
tcpdump -n -r exchange.pcap -t 'tcp[tcpflags] & tcp-syn != 0'
```

```text
reading from file exchange.pcap, link-type EN10MB (Ethernet), snapshot length 65535
IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [S], seq 0, win 64240, length 0
IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [S.], seq 0, ack 1, win 64240, length 0
```

And `-A` shows the carried text:

```bash
# to port 80, packets of at least 90 bytes (those carrying the request)
tcpdump -n -r exchange.pcap -t -A 'dst port 80 and greater 90'
```

```text
reading from file exchange.pcap, link-type EN10MB (Ethernet), snapshot length 65535
IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [P.], seq 1:43, ack 1, win 64240, length 42: HTTP: GET / HTTP/1.1
E..R....@......
..q
.P.P........P.......GET / HTTP/1.1
Host: www.example.test
```

The first unreadable lines are the header bytes, displayed as text. Then comes the request.

With Wireshark, open `exchange.pcap`: each line becomes clickable and detailed layer by layer. The `Analyze` menu then [`Follow`](https://www.wireshark.org/docs/wsug_html_chunked/ChAdvFollowStreamSection.html) gathers the data of a connection in order (**not replayed**: Wireshark is not installed on the writing machine).

On port 443, the same exchange would be encrypted by [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats): you would see the addresses, ports and sizes, but not the requested page.

## Privacy and authorization

A capture contains what people send: names of requested sites, and, in clear, passwords or messages. It is a sensitive file.

| Rule | Why |
|---|---|
| Capture only your machines, or with written authorization | Listening to other people's network without consent is not a test ([legal framework](/?c=securite&s=cybersecurite&p=signaler-une-faille-trouvee)) |
| Filter from the capture (`host`, `port`) | You do not keep what you do not need |
| Never publish a raw `.pcap` | It may contain credentials and private addresses |
| Delete the file after the diagnosis | A forgotten copy remains [personal data](/?c=securite&s=cybersecurite&p=donnees-personnelles-dans-les-journaux) to protect |

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Capturing on the wrong interface | No packet, you wrongly conclude nothing leaves | Check the route with [`ip route get`](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage#reading-ip-route) |
| Looking for a local exchange on `eth0` | Exchanges with `127.0.0.1` go through `lo` | `-i lo` |
| Capturing without a filter on a busy server | Huge file, hard to read | Filter and `-c` |
| Believing you see the content of an HTTPS page | It is encrypted | Look at the application side (logs, browser tools) |
| Running the whole Wireshark interface with `sudo` | A complex program gets all rights | Give the rights to `dumpcap` only |

## Best practices

- Note the time and the filter with each capture.
- Capture on both sides (client and server) when possible: you see where the packet disappears.
- Practice on the loopback with your own server.

## Key Takeaways

| To remember | Detail |
|---|---|
| Capture | Copy of the packets, in pcap format |
| Rights | Needed to capture, not to read a file |
| tcpdump line | Source, destination, flags, numbers, size |
| Filters | Two syntaxes: tcpdump and Wireshark display |
| Caution | Authorization, filter, deletion |
