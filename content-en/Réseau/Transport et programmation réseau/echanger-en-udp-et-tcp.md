---
order: 4
---

# Making two programs talk

This chapter makes two programs on the same machine converse, first over **UDP** (separate messages, no guarantee), then over **TCP** (reliable stream). The programs are written in [Python](/?c=langages&s=python&p=python), a programming language, with its built-in [`socket`](https://docs.python.org/3/library/socket.html) module.

| Element | Choice |
|---|---|
| Address | `127.0.0.1`, the [loopback](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#port-localhost-two-notions-to-know): nothing leaves the machine |
| Ports | 8471 (UDP), 8472 (TCP) |
| Launch | Two [terminals](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal): the server first, then the client |

On a real network, only the address changes: the client would target `203.0.113.10` instead of `127.0.0.1`.

## A UDP datagram

A **datagram** is a self-contained message: it leaves with no prior connection ([RFC 768](https://www.rfc-editor.org/rfc/rfc768), an official Internet document). Its header fits in four fields.

```text
 +----------------+------------------+
 |  source port   | destination port |
 +----------------+------------------+
 |     length     |     checksum     |   then the data
 +----------------+------------------+
      (each field takes 16 bits, 8 bytes in total)
```

The **checksum** is a computed value that detects corruption.

The server, `udp_server.py`:

```python
import socket                                   # standard socket library

with socket.socket(socket.AF_INET,              # AF_INET: IPv4 addresses
                   socket.SOCK_DGRAM) as sock:  # SOCK_DGRAM: datagrams, so UDP
    sock.bind(("127.0.0.1", 8471))              # reserve the address and port
    sock.settimeout(30)                         # give up after 30 seconds of silence
    print("UDP server waiting on 127.0.0.1:8471", flush=True)

    data, client = sock.recvfrom(2048)          # a datagram and the sender's address
    print("received:", data.decode())           # received bytes, turned into text
    sock.sendto(b"got it", client)              # reply to that address
```

The client, `udp_client.py`:

```python
import socket                                   # standard socket library

with socket.socket(socket.AF_INET,              # AF_INET: IPv4 addresses
                   socket.SOCK_DGRAM) as sock:  # SOCK_DGRAM: UDP
    sock.settimeout(2)                          # do not wait more than 2 seconds
    sock.sendto(b"hello", ("127.0.0.1", 8471))  # send, with no prior connection
    print("my port:", sock.getsockname()[1])    # port chosen by the system

    data, server = sock.recvfrom(2048)          # wait for the reply
    print("reply:", data.decode(), "from", server)
```

Commands:

```bash
python3 udp_server.py   # terminal 1
python3 udp_client.py   # terminal 2
```

Output of terminal 1:

```text
UDP server waiting on 127.0.0.1:8471
received: hello
```

Output of terminal 2 (the port changes from one run to another):

```text
my port: 60844
reply: got it from ('127.0.0.1', 8471)
```

`b"hello"` is a sequence of bytes, not text: [the network only carries bytes](/?c=donnees&s=representation-des-donnees&p=encodage-des-textes). `encode()` and `decode()` do the translation.

## A TCP stream

TCP first requires a [connection](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp). The server then gets **one socket per client**, distinct from the listening one.

| Step | Server | Client |
|---|---|---|
| 1 | `socket`, `bind`, `listen` | |
| 2 | `accept` (waits) | `connect` |
| 3 | `recv` then `sendall` | `sendall` then `recv` |
| 4 | `close` | `close` |

The server, `tcp_server.py`:

```python
import socket                                   # standard socket library

with socket.socket(socket.AF_INET,              # IPv4
                   socket.SOCK_STREAM) as listener:  # SOCK_STREAM: byte stream, so TCP
    listener.setsockopt(socket.SOL_SOCKET,      # setting of the socket itself:
                        socket.SO_REUSEADDR, 1)  # be able to restart the server at once
    listener.bind(("127.0.0.1", 8472))          # reserve the address and port
    listener.listen()                           # accept connection requests
    listener.settimeout(30)                     # give up after 30 seconds with no client
    print("TCP server listening on 127.0.0.1:8472", flush=True)

    connection, client = listener.accept()      # new socket, specific to this client
    with connection:                            # closed on leaving the block
        connection.settimeout(30)               # timeout for reads on this connection
        received = b""                          # buffer: bytes already arrived
        while chunk := connection.recv(1024):   # b"" means: the client finished sending
            print("chunk of", len(chunk), "bytes")
            received += chunk                   # accumulate
        print("complete message:", received.decode())
        connection.sendall(b"got it")           # sendall sends everything
```

| Notation | Meaning |
|---|---|
| `with ... as listener` | The socket is closed automatically at the end of the block |
| `while chunk := ...` | Store the result in `chunk`, and continue while it is not empty |
| `recv(1024)` | Read **at most** 1024 bytes |

The client, `tcp_client.py`:

```python
import socket                                   # standard socket library

# create_connection creates the TCP socket and connects, with a 5-second timeout
with socket.create_connection(("127.0.0.1", 8472), timeout=5) as sock:
    print("my port:", sock.getsockname()[1])     # port chosen by the system
    sock.sendall(b"hello, ")                    # first send
    sock.sendall(b"server")                     # second send, same stream
    sock.shutdown(socket.SHUT_WR)               # "I have finished sending"

    reply = b""                                 # reply buffer
    while chunk := sock.recv(1024):             # read until the server closes
        reply += chunk
    print("reply:", reply.decode())
```

Server output:

```text
TCP server listening on 127.0.0.1:8472
chunk of 13 bytes
complete message: hello, server
```

Client output:

```text
my port: 45436
reply: got it
```

The client made **two** sends, the server received **one** chunk of 13 bytes. `shutdown(SHUT_WR)` sends the `FIN`: without it, the server would wait for more forever and the client for the reply.

## Message boundaries

The essential difference between the two transports: UDP keeps messages separate, TCP only keeps the **order of the bytes**. This program sends the same things both ways.

```python
import socket                                    # sockets

address = ("127.0.0.1", 8473)

# UDP: two sends
with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as receiver, \
        socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sender:
    receiver.bind(address)
    receiver.settimeout(2)
    sender.sendto(b"one", address)
    sender.sendto(b"two", address)
    print("UDP:", receiver.recv(1024), receiver.recv(1024))
    sender.sendto(b"abcdefgh", address)          # 8 bytes
    sender.sendto(b"xy", address)
    print("buffer too small:", receiver.recv(4), receiver.recv(4))

# TCP: two sends
with socket.create_server(address) as listener, \
        socket.create_connection(address, timeout=2) as sender:
    receiver, _ = listener.accept()
    with receiver:
        receiver.settimeout(2)
        sender.sendall(b"one")
        sender.sendall(b"two")
        sender.shutdown(socket.SHUT_WR)          # nothing more to send
        received = b""
        while chunk := receiver.recv(1024):
            received += chunk
        print("TCP:", received)
```

```text
UDP: b'one' b'two'
buffer too small: b'abcd' b'xy'
TCP: b'onetwo'
```

| Observation | Explanation |
|---|---|
| UDP returns `one` then `two` | One datagram per read |
| `efgh` disappeared | A datagram larger than the **buffer** (the memory area where `recv` stores the bytes, here 4) is truncated, the rest is discarded ([`recv`](https://man7.org/linux/man-pages/man2/recv.2.html)) |
| TCP returns `onetwo` | No boundary: it is up to the application to mark it |

A datagram also has a maximum size: 65507 bytes of data in IPv4 (the packet is 65535 at most, minus 20 of IP header and 8 of UDP header). At 65508, Python answers `[Errno 90] Message too long`. On a real network, beyond the [MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation) the packet is split, and losing one piece loses everything: stay under that size.

### Marking messages in a TCP stream

| Method | Principle | Limit |
|---|---|---|
| Separator | End each message with a character, often a line break | The message must not contain it |
| Length prefix | Send the size first, then the content | The announced size must be bounded |
| One connection per message | Closing marks the end | Costs an opening each time |

The second method, complete. `socketpair` provides two already connected sockets, handy for trying without a server.

```python
import socket                                    # sockets
import struct                                    # convert a number into bytes


def send_message(sock, text):
    """Sends a text preceded by its length."""
    data = text.encode()                         # the text becomes bytes
    header = struct.pack("!I", len(data))        # length on 4 bytes, network order
    sock.sendall(header + data)                  # header then content


def receive_exactly(sock, size):
    """Reads exactly `size` bytes from a TCP stream."""
    received = b""
    while len(received) < size:                  # a single recv may give fewer
        chunk = sock.recv(size - len(received))  # never read beyond the message
        if not chunk:                            # b"": connection closed too early
            raise ConnectionError("stream cut before the end of the message")
        received += chunk
    return received


def receive_message(sock):
    """Reads a message: first its length, then its content."""
    (length,) = struct.unpack("!I", receive_exactly(sock, 4))
    if length > 1_000_000:                       # bound: length comes from the other end
        raise ValueError("message too large")
    return receive_exactly(sock, length).decode()


a, b = socket.socketpair()                       # two connected sockets, for the test
with a, b:
    a.settimeout(2)
    b.settimeout(2)
    send_message(a, "one")                       # two sends in a row
    send_message(a, "two")
    print(receive_message(b))                    # two cleanly separated messages
    print(receive_message(b))
```

```text
one
two
```

`"!I"` asks [`struct`](https://docs.python.org/3/library/struct.html) for a positive integer on 4 bytes, in network order (the most significant byte, the largest, first). Here `socketpair` connects the sockets inside the machine without going through TCP; the three functions are used as is on a TCP connection.

## Timeouts

By default, `recv` and `accept` wait **without limit**. `settimeout` bounds the wait, and an error is raised on expiry. Here is what happens when no program listens on the target port.

```python
import socket                                    # sockets

address = ("127.0.0.1", 8476)                    # no program listens on this port

try:
    socket.create_connection(address, timeout=2)
except ConnectionRefusedError as error:
    print("TCP:", error)

with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
    sock.settimeout(1)
    sock.sendto(b"x", address)                   # no error on sending
    try:
        sock.recvfrom(100)
    except TimeoutError as error:
        print("UDP:", error)

with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
    sock.settimeout(1)
    sock.connect(address)                        # sets the peer, without sending anything
    sock.send(b"x")
    try:
        sock.recv(100)
    except ConnectionRefusedError as error:
        print("UDP after connect:", error)
```

```text
TCP: [Errno 111] Connection refused
UDP: timed out
UDP after connect: [Errno 111] Connection refused
```

| Case | Why |
|---|---|
| TCP refused | The machine answers with an [`RST`](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#reset-and-time-wait) |
| UDP silent | The send always succeeds; the [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp) "port unreachable" message is not reported to a socket with no peer |
| UDP after `connect` | The socket has a fixed peer: the system reports the error to it (observed on Linux) |

With UDP, nothing guarantees arrival: it is up to the program to resend after a delay, a limited number of times, and to recognize a duplicate reply (for example with a number in each message). It must also moderate its rate, because UDP has no [congestion control](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#congestion-control) ([RFC 8085](https://www.rfc-editor.org/rfc/rfc8085)).

The servers above handle **a single** client then stop. To serve several: [multiplexing](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante#i-o-multiplexing-watching-several-sockets-at-once), [threads](/?c=langages&s=c&p=threads) (several execution flows in a program) or separate [processes](/?c=langages&s=c&p=processus).

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| One `recv` = one message | TCP keeps no boundary | Separator or length prefix, and a read loop |
| `send` instead of `sendall` | `send` may send only part | Use `sendall` |
| Forgetting the `b""` case | The loop spins forever after closing | Exit when `recv` returns an empty sequence |
| No timeout | The program stays blocked forever | `settimeout` on each socket |
| Trusting a received length | A peer can announce billions of bytes | Bound it before reading |
| Waiting for a UDP reply without resending | A datagram can be lost | Timeout, then limited resend |
| Sending sensitive data in clear | Neither TCP nor UDP encrypts | Encrypt with [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), the web's encryption layer |

## Best practices

- Close sockets with `with`.
- Write the protocol before the code: who speaks first, where a message ends, how long to wait.
- Test with messages cut into several sends and larger than the read buffer.

## Key Takeaways

| To remember | Detail |
|---|---|
| UDP | `sendto` / `recvfrom`, one message per read, no guarantee |
| TCP | `connect` / `accept`, then a stream without boundaries |
| End of a stream | `recv` returns an empty sequence |
| Always | A timeout and a bound on sizes |
