---
order: 2
---

# Opening and closing a TCP connection

**TCP** (*Transmission Control Protocol*) is the reliable transport of the Internet ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293), an official document). Before the first useful byte, both sides agree; at the end, each announces it is done. This chapter follows the connection between the client `192.168.1.10` and the server `203.0.113.10`, port 443.

## Three exchanges

TCP cuts the data into **segments**: blocks preceded by a [header](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip#encapsulation-on-the-common-thread) (control information). The header contains **flags**, boxes set to 0 or 1.

| Flag | Meaning |
|---|---|
| `SYN` | *Synchronize*: open, announcing one's starting number |
| `ACK` | *Acknowledgment*: acknowledge receipt |
| `FIN` | Nothing more to send from this side |
| `RST` | *Reset*: abandon immediately |

Each byte sent has a **sequence number**. Each side chooses a starting number and communicates it to the other: that is the role of the opening, called the **three-way handshake**.

```text
 client 192.168.1.10                             server 203.0.113.10:443
   SYN-SENT     ----- SYN, seq=100 --------------->   (listening: LISTEN)
                <---- SYN+ACK, seq=300, ack=101 ---   SYN-RECEIVED
   ESTABLISHED  ----- ACK, seq=101, ack=301 ------>   ESTABLISHED
```

The numbers 100 and 300 are those of the RFC 9293 example; in reality they are chosen unpredictably. `ack=101` means "I now expect byte 101": the `SYN` counts as one number.

| Step | Message | What the receiver knows |
|---|---|---|
| 1 | `SYN` | The server knows the client's starting number |
| 2 | `SYN+ACK` | The client knows the server heard it, and knows its number |
| 3 | `ACK` | The server knows the client heard it |

Three messages are needed so that **each** is sure its number was received. This mechanism also prevents an old stray `SYN` from wrongly opening a connection.

## Closing

Each direction closes **separately**: one side may have finished sending while still receiving.

```text
 side closing first                                     other side
   FIN-WAIT-1   ----- FIN ----------------------------->
                <---- ACK ------------------------------   CLOSE-WAIT
   FIN-WAIT-2        (the other side may still send data)
                <---- FIN ------------------------------   LAST-ACK
   TIME-WAIT    ----- ACK ----------------------------->   closed
```

The side that closes first is called **active**, the other **passive**. The passive side's `ACK` and `FIN` may travel in the same segment.

## The states

At any moment, each end is in a **state** ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293)).

| State | Meaning |
|---|---|
| `LISTEN` | Server waiting for a request |
| `SYN-SENT` | Request sent, no answer yet |
| `SYN-RECEIVED` | Request received, answer sent, `ACK` expected |
| `ESTABLISHED` | Connection open, data flows |
| `FIN-WAIT-1` | We sent `FIN`, no acknowledgment yet |
| `FIN-WAIT-2` | Our `FIN` is acknowledged, we await the other's |
| `CLOSE-WAIT` | The other closed; **our program** has not closed yet |
| `CLOSING` | Both closed at the same time |
| `LAST-ACK` | We await the acknowledgment of our `FIN` |
| `TIME-WAIT` | Waiting before forgetting the connection |
| `CLOSED` | No more connection |

You can observe them on your own machine. This [Python](/?c=langages&s=python&p=python) program opens a connection with itself, on `127.0.0.1` (the machine talks to itself), and displays the output of [`ss`](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#reading-ss) at each step.

```python
import socket                                    # sockets
import subprocess                                # run another command
import time                                      # wait

address = ("127.0.0.1", 8474)


def show(title):
    """Displays the `ss` lines concerning port 8474."""
    time.sleep(0.2)                              # let the segments arrive
    print("#", title, flush=True)
    subprocess.run("ss -tan | grep :8474", shell=True)


listener = socket.create_server(address)         # socket, bind and listen in one call
client = socket.create_connection(address, timeout=2)
server, _ = listener.accept()
show("connection open")
client.close()                                   # the client closes first
show("the client closed")
server.close()                                   # the server closes in turn
show("both closed")
listener.close()
```

Output (columns tightened; the client's port `52878` is chosen by the system and changes each time):

```text
# connection open
LISTEN     0  128  127.0.0.1:8474    0.0.0.0:*
ESTAB      0  0    127.0.0.1:52878   127.0.0.1:8474
ESTAB      0  0    127.0.0.1:8474    127.0.0.1:52878
# the client closed
LISTEN     0  128  127.0.0.1:8474    0.0.0.0:*
FIN-WAIT-2 0  0    127.0.0.1:52878   127.0.0.1:8474
CLOSE-WAIT 1  0    127.0.0.1:8474    127.0.0.1:52878
# both closed
LISTEN     0  128  127.0.0.1:8474    0.0.0.0:*
TIME-WAIT  0  0    127.0.0.1:52878   127.0.0.1:8474
```

`ss` writes `ESTAB` for `ESTABLISHED`. A connection between two programs on the same machine appears twice, once per end.

## When the request gets no reply

If the `SYN` gets nothing (machine off, filter dropping silently, full queue), the client **resends** it, at longer and longer intervals, then gives up. This program fills the queue of a server that accepts nothing, then observes a second request.

```python
import socket                                    # sockets
import subprocess                                # run another command
import time                                      # wait

address = ("127.0.0.1", 8477)

listener = socket.create_server(address, backlog=0)  # queue reduced to the minimum
first = socket.create_connection(address, timeout=2)  # fills the queue
second = socket.socket()
second.setblocking(False)                        # do not wait for the result
second.connect_ex(address)                       # connection request left unanswered
for pause in (0.5, 3, 4):                        # observe at 0.5 then 3.5 then 7.5 seconds
    time.sleep(pause)
    subprocess.run("ss -tano | grep SYN-SENT | grep :8477", shell=True)
second.close()
first.close()
listener.close()
```

```text
SYN-SENT 0 1  127.0.0.1:50732  127.0.0.1:8477  timer:(on,494ms,0)
SYN-SENT 0 1  127.0.0.1:50732  127.0.0.1:8477  timer:(on,552ms,3)
SYN-SENT 0 1  127.0.0.1:50732  127.0.0.1:8477  timer:(on,3.636ms,6)
```

`-o` adds the **timer**: `(on, time left, number of resends)`. The dot in `3.636ms` here separates seconds from milliseconds, that is about 3.6 seconds. The resend counter goes from 0 to 3 then 6. Linux starts with a few resends at a fixed interval (the `tcp_syn_linear_timeouts` setting), then doubles the wait; by default it resends 6 more times after these 4, and gives up after 131 seconds (the `tcp_syn_retries` setting, [kernel documentation](https://docs.kernel.org/networking/ip-sysctl.html)).

A program must therefore never wait for a connection without a **timeout** (see [timeouts](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#timeouts)).

## Reset and `TIME-WAIT`

### `RST`

An `RST` segment cuts the connection without ceremony.

| Situation | What the program sees |
|---|---|
| No program listens on the requested port: the machine answers `RST` | `Connection refused` |
| The other side abandons an open connection | `Connection reset by peer` |

The difference from no answer is clear: `refused` arrives immediately, silence ends in an exceeded timeout.

### `TIME-WAIT`

The side that closes first stays in `TIME-WAIT`, for two reasons.

| Reason | Detail |
|---|---|
| The last `ACK` may be lost | The other side then resends its `FIN`; one must be able to answer |
| Late segments may still circulate | They must not be taken for those of a new connection |

RFC 9293 sets the duration to twice the **MSL** (*Maximum Segment Lifetime*, the maximum lifetime of a segment on the network), which it takes as 2 minutes. On the Linux machine used here, the timer starts at 60 seconds:

```bash
# -o: show timers; run right after a closed connection
ss -tano | grep 127.0.0.1:8478
```

```text
TIME-WAIT 0  0  127.0.0.1:8478  127.0.0.1:42748  timer:(timewait,59sec,0)
```

Practical consequence: restarting a server right after stopping it may fail. The socket's `SO_REUSEADDR` setting allows it. On Linux, it must be enabled on the old socket **and** on the new one. The program below shows it.

```python
import socket                                    # sockets

address = ("127.0.0.1", 8478)

listener = socket.create_server(address)         # enables SO_REUSEADDR on Linux
client = socket.create_connection(address, timeout=2)
server, _ = listener.accept()
server.close()                                   # the server closes first
client.recv(10)                                  # the client sees the end, then closes
client.close()
listener.close()

without = socket.socket()                        # restart without the setting
try:
    without.bind(address)
except OSError as error:
    print("without SO_REUSEADDR:", error)
without.close()

with socket.create_server(address):              # restart with the setting
    print("with SO_REUSEADDR: port reused")
```

```text
without SO_REUSEADDR: [Errno 98] Address already in use
with SO_REUSEADDR: port reused
```

`create_server` is a function of the [Python standard library](https://docs.python.org/3/library/socket.html#socket.create_server): it enables `SO_REUSEADDR` itself on Linux.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| `CLOSE-WAIT`s piling up | The program does not call `close` after the other left | Close the socket as soon as reading signals the end (`with` block) |
| Taking `TIME-WAIT` for a failure | It is the normal state of the side that closed first | Let it be, and enable `SO_REUSEADDR` on a server |
| Confusing "refused" with "no answer" | Immediate `RST` versus silence | Read the exact message before diagnosing |
| Waiting for a connection without limit | The system insists for more than two minutes | Always set a timeout |
| Opening a connection per small message | Each opening costs a round trip before the data | Reuse the connection |

## Best practices

- Close each socket in a `with` block (or the language's equivalent).
- Let the client close first when the protocol allows it: the `TIME-WAIT` stays on its side.
- Monitor a server's `CLOSE-WAIT` count: its rise signals a forgotten close.

## Key Takeaways

| To remember | Detail |
|---|---|
| Opening | `SYN`, `SYN+ACK`, `ACK` |
| Closing | One `FIN` and one `ACK` per direction |
| `CLOSE-WAIT` | It is up to our program to close |
| `TIME-WAIT` | Deliberate wait on the active side |
| `RST` | Immediate cut, closed port included |
