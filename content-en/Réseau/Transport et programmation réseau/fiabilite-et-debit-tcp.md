---
order: 3
---

# TCP acknowledgments, retransmissions and throughput

[IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets) may lose, duplicate or reorder packets. **TCP** (the reliable transport) repairs all that, without the program noticing, and also regulates the sending speed. This chapter starts from an [already open connection](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp).

## Sequence numbers

Each **byte** (8 bits) of the stream has a number. A **segment** (TCP block) announces the number of its first byte ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293), an official Internet document). The recipient puts the blocks back in order and removes duplicates.

```text
 stream to send:  bytes 101 .............................................. 3100
                   [ segment seq=101 ][ segment seq=1101 ][ segment seq=2101 ]
                        1000 bytes         1000 bytes          1000 bytes
```

The maximum size of a segment's data is the **MSS** (*Maximum Segment Size*): 1460 bytes on an [Ethernet](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) network in IPv4 (see [the MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation), the maximum size of a packet). The examples below take 1000 for simplicity.

## Acknowledgments

The recipient sends back an **acknowledgment** (`ACK`): the number of the **next byte expected**. It is **cumulative**: `ack=2101` means "I have everything up to 2100".

```text
 sender                                     receiver
   seq=101   (1000 bytes)   ------------->
   seq=1101  (1000 bytes)   ------------->
                            <-------------  ack=2101
```

| Mechanism | What it does |
|---|---|
| Delayed acknowledgment | The receiver does not acknowledge every segment: at least every second full one, and within 500 ms ([RFC 5681](https://www.rfc-editor.org/rfc/rfc5681)) |
| Selective acknowledgment (**SACK**) | It additionally reports blocks received after a gap ([RFC 2018](https://www.rfc-editor.org/rfc/rfc2018)) |

Without SACK, the sender learns of only one loss per round trip. With it, it resends only what is missing.

## Retransmission

The sender keeps a copy of everything unacknowledged. It resends it in two cases.

### The timer expires

The **RTT** (*Round-Trip Time*) is the time of a round trip. TCP measures it continuously, smooths its value and variation, and derives the **RTO** (*Retransmission TimeOut*), the delay beyond which a segment is deemed lost ([RFC 6298](https://www.rfc-editor.org/rfc/rfc6298)).

| RFC 6298 rule | Detail |
|---|---|
| Before any measure | RTO of 1 second |
| After a measure | RTO = smoothed RTT + 4 times the variation |
| Recommended minimum | 1 second (Linux goes lower: about 0.2 s observed below) |
| Each expiry | The RTO **doubles** |
| Measuring | Never on a retransmitted segment: you do not know which copy the acknowledgment answers (Karn's algorithm) |

Linux abandons an open connection after 15 unacknowledged retransmissions (the `tcp_retries2` setting, [kernel documentation](https://docs.kernel.org/networking/ip-sysctl.html), the kernel being the heart of the system), that is at least 924 seconds.

### Three identical acknowledgments

If a segment is lost but the following ones arrive, the receiver repeats the same acknowledgment for each. At the **third duplicate acknowledgment**, the sender resends without waiting for the timer: this is **fast retransmit** ([RFC 5681](https://www.rfc-editor.org/rfc/rfc5681)).

```text
 seq=101   ---->                    <---- ack=1101
 seq=1101  ----X  (lost)
 seq=2101  ---->                    <---- ack=1101   (duplicate 1)
 seq=3101  ---->                    <---- ack=1101   (duplicate 2)
 seq=4101  ---->                    <---- ack=1101   (duplicate 3)
 seq=1101  ----> (resent)           <---- ack=5101
```

## Flow control

It protects the **receiver**: a fast sender must not overflow a program that reads slowly. Each acknowledgment announces a **window**: the number of bytes the receiver still accepts.

| Element | Value |
|---|---|
| Window field | 16 bits, so 65535 at most |
| Enlargement option (*window scale*) | Multiplies by 2 to the power n, n from 0 to 14, that is about 1 GiB (about one billion bytes) at most ([RFC 7323](https://www.rfc-editor.org/rfc/rfc7323)) |
| Window at 0 | The sender stops, then sends periodic **probes** to learn when it reopens |

You can see it: this [Python](/?c=langages&s=python&p=python) program sends without anyone reading.

```python
import socket                                    # sockets
import subprocess                                # run another command
import time                                      # wait

address = ("127.0.0.1", 8475)

listener = socket.create_server(address)
sender = socket.create_connection(address, timeout=2)
receiver, _ = listener.accept()                  # this side reads nothing
sender.setblocking(False)                        # send fails instead of waiting

accepted = 0
try:
    while True:
        accepted += sender.send(b"x" * 65536)    # fill while it is accepted
except BlockingIOError:                          # no more room
    print("accepted before blocking:", accepted, "bytes", flush=True)
time.sleep(1)
subprocess.run("ss -tano | grep :8475 | grep ESTAB", shell=True)

receiver.settimeout(1)
read = 0
try:
    while True:
        read += len(receiver.recv(65536))        # the receiver finally starts reading
except TimeoutError:                             # nothing more for 1 second
    print("read:", read, "bytes", flush=True)
sender.close()
receiver.close()
listener.close()
```

Output on the Linux test machine (sizes depend on system settings):

```text
accepted before blocking: 2612608 bytes
ESTAB 0  2485440  127.0.0.1:51740  127.0.0.1:8475  timer:(persist,693ms,1)
ESTAB 127168  0   127.0.0.1:8475   127.0.0.1:51740
read: 2612608 bytes
```

| Piece | Meaning |
|---|---|
| `2485440` (2nd column, Send-Q) | Bytes the sender still keeps: sent or not, unacknowledged |
| `127168` (Recv-Q) | Bytes arrived at the receiver, not yet read |
| `persist` | Timer of zero-window probes |
| `read` equal to `accepted` | Nothing was lost: sending was only throttled |

## Congestion control

It protects the **network**: overloaded routers drop packets. The sender keeps a second limit, the **congestion window** (`cwnd`), which it adjusts according to losses. It never sends more than the smaller of the two: receiver window and `cwnd` ([RFC 5681](https://www.rfc-editor.org/rfc/rfc5681)).

| Phase | When | Change of `cwnd` |
|---|---|---|
| Slow start | At the beginning, below the `ssthresh` threshold | Grows by at most one segment per acknowledgment: about doubles each round trip |
| Congestion avoidance | Above the threshold | Grows by about one segment per round trip |
| Three duplicate acknowledgments | Probably an isolated loss | The threshold becomes half the data in flight, `cwnd` restarts from there |
| Timer expired | Serious loss | `cwnd` drops back to 1 segment, then slow start |

```text
 cwnd
  |                  loss (3 duplicate acknowledgments)
  |                 /|          /|
  |               /  |        /  |
  |          ___/    |______/    |______
  |        /
  |      /  slow start then avoidance
  |    /
  +------------------------------------------------> time
```

This diagram is the classic model, called **Reno**. The actual algorithm is replaceable; Linux uses **CUBIC** by default ([RFC 9438](https://www.rfc-editor.org/rfc/rfc9438)), which grows the window along a cubic curve (elapsed time to the power 3: t × t × t) from the last backoff. The standard initial window is 2 to 4 segments; [RFC 6928](https://www.rfc-editor.org/rfc/rfc6928), experimental, proposes 10.

## Reading TCP measurements

`ss` displays these values for each connection. This program sends 100,000 bytes then looks.

```python
import socket                                    # sockets
import subprocess                                # run another command
import time                                      # wait

address = ("127.0.0.1", 8473)

listener = socket.create_server(address)
sender = socket.create_connection(address, timeout=2)
receiver, _ = listener.accept()
sender.sendall(b"x" * 100000)                    # send 100,000 bytes
time.sleep(0.3)
receiver.recv(65536)                             # read only part of it
# -t: TCP; -n: numbers; -i: internal TCP details
subprocess.run("ss -tni dport = :8473", shell=True)
sender.close()
receiver.close()
listener.close()
```

`dport = :8473` keeps only the connections whose destination port is 8473. Excerpt of the output (the detail line is long):

```text
cubic wscale:7,7 rto:206 rtt:5.12/10.174 mss:47168 cwnd:10
bytes_sent:100000 bytes_acked:100001 segs_out:6
```

| Field | Meaning ([ss manual](https://man7.org/linux/man-pages/man8/ss.8.html)) |
|---|---|
| `cubic` | Congestion algorithm |
| `wscale:7,7` | Windows multiplied by 2 to the power 7, that is 128, in each direction |
| `rto:206` | Retransmission timeout, in milliseconds |
| `rtt:5.12/10.174` | Average round trip / variation, in milliseconds |
| `mss:47168` | Segment size; very large here, because the internal link has an MTU of 65536 |
| `cwnd:10` | Congestion window, in segments |
| `bytes_acked:100001` | Acknowledged bytes; the 100001st is the number taken by the `SYN` |

## What this changes for throughput

The sender can only have **one window** of unacknowledged data. The **throughput** (quantity transmitted per second) is therefore at most **window divided by RTT**.

| Window | RTT | Maximum throughput |
|---|---|---|
| 65535 bytes | 10 ms | about 52 Mbit/s (millions of bits per second) |
| 65535 bytes | 100 ms | about 5.2 Mbit/s |

This is why window enlargement exists: over a long distance, a fast link would stay underused.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Believing a successful `send` proves reception | The data is only handed to the system | Have the application answer (an acknowledgment of its own) |
| Sending to a peer that no longer reads | The send eventually blocks | Read continuously, and set a timeout |
| Confusing flow control with congestion control | One protects the receiver, the other the network | Look at `Recv-Q` then at losses |
| Expecting the throughput of a fast link over a long distance | Window and RTT cap it | Measure the RTT, send large blocks |
| Sending many tiny messages | The header costs more than the data | Group before sending |

## Best practices

- Let TCP retransmit: do not reinvent its acknowledgments, but answer at the application level when what follows depends on it.
- Set a timeout on exchanges: TCP can insist for minutes before giving up.
- Facing slowness, compare RTT, window and retransmissions before blaming the network.

## Key Takeaways

| To remember | Detail |
|---|---|
| Acknowledgment | Number of the next byte expected, cumulative |
| Loss | Timer (RTO) or three duplicate acknowledgments |
| Flow | The window announced by the receiver |
| Congestion | `cwnd`, grows then backs off after a loss |
| Throughput | At most one window per round trip |
