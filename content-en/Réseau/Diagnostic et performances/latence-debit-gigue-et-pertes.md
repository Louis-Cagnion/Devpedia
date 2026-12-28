---
order: 3
---

# Latency, throughput, jitter and loss

The page displays, but slowly, or the voice in a call gets choppy. "Slow" covers four different quantities, which are not fixed the same way.

## Definitions

| Quantity | The question | Common unit | Pipe image |
|---|---|---|---|
| **Latency** (delay) | How long does a piece of data take to arrive? | ms (millisecond, a thousandth of a second) | The length of the pipe |
| **Throughput** | How much passes per second? | Mbit/s (millions of bits per second) | What comes out of the tap |
| **Jitter** | Is latency regular? | ms | Jolts |
| **Loss** | What share of packets never arrives? | % | Leaks |

A **packet** is a block of data carrying its addresses; a **bit** is 0 or 1, and a **byte** is 8 bits. **Bandwidth** (or capacity) is the maximum throughput a link can carry; the measured throughput is what you actually get.

Latency is measured in two ways.

```text
 client                                server
   | ---------- outbound ---------------> |   one-way latency
   | <--------- return ------------------ |
   |<-------------- round trip -------------->|   RTT (Round-Trip Time)
```

The **RTT** is measured with a single clock. One-way latency needs two well [synchronized](/?c=reseau&s=services-reseau&p=ntp) clocks. The two directions do not necessarily take the same path: dividing the RTT by 2 is only an estimate ([RFC 2681](https://www.rfc-editor.org/rfc/rfc2681), an Internet reference document).

**Jitter** has no single definition. The [RFC 3393](https://www.rfc-editor.org/rfc/rfc3393) standard speaks of delay variation between packets and avoids this word, deemed ambiguous. The protocol for live voice and video, RTP ([RFC 3550](https://www.rfc-editor.org/rfc/rfc3550)), computes it like this, for each packet:

```text
jitter = previous jitter + (|D| - previous jitter) / 16
```

`D` is the difference between the travel time of this packet and that of the previous one; the bars `| |` remove the minus sign. Dividing by 16 smooths isolated jolts.

| Use | Mostly sensitive to |
|---|---|
| Downloading a large file | Throughput |
| Web page with many small files | Latency |
| Voice call, online game | Latency, jitter and loss |

## Measuring

### Latency with `ping`

```bash
# -c 20: 20 sends; -i 0.2: one every 0.2 s; -q: summary only
ping -c 20 -i 0.2 -q 127.0.0.1
```

```text
PING 127.0.0.1 (127.0.0.1) 56(84) bytes of data.

--- 127.0.0.1 ping statistics ---
20 packets transmitted, 20 received, 0% packet loss, time 3945ms
rtt min/avg/max/mdev = 0.041/0.080/0.140/0.019 ms
```

| Value | Meaning ([manual](https://man7.org/linux/man-pages/man8/ping.8.html)) |
|---|---|
| `0% packet loss` | No missing reply |
| `min`, `avg`, `max` | Shortest, average, longest RTT |
| `mdev` | Standard deviation: by how much, on average, the RTTs differ from the mean |

`mdev` indicates variability, but is not the jitter of RFC 3550. The measurement here is on the machine itself (`127.0.0.1`): the values are tiny.

### Throughput with `curl`

[`curl`](https://curl.se/docs/manpage.html) downloads an address and can display its timers. Prepare a file of 10 million bytes, then start in a first terminal a small [local server](/?c=fondamentaux&s=bases-de-l-informatique&p=serveur-local-de-developpement):

```bash
# write 10,000,000 zero bytes into a file
head -c 10000000 /dev/zero > file.bin

# serve the current folder, for this machine only
python3 -m http.server 8495 --bind 127.0.0.1
```

In a second terminal:

```bash
# -s: silent; -o /dev/null: discard the file; -w: write the measurements
F='%{size_download} bytes in %{time_total} s: %{speed_download} bytes/s\n'
curl -s -o /dev/null -w "$F" http://127.0.0.1:8495/file.bin

# --limit-rate 1M: cap at about one mebibyte (1,048,576 bytes) per second
curl -s -o /dev/null -w "$F" --limit-rate 1M http://127.0.0.1:8495/file.bin
```

```text
10000000 bytes in 0.009672 s: 1033912324 bytes/s
10000000 bytes in 8.701694 s: 1149201 bytes/s
```

The cap turned a fast link into a slow one. To convert to Mbit/s: `1,149,201 × 8 = 9,193,608 bits/s`, that is about 9.2 Mbit/s.

`curl` also gives the moment each step completes, counted from the start:

| Variable | Instant reached |
|---|---|
| `time_namelookup` | The name is translated into an address |
| `time_connect` | The TCP connection (reliable transport) is open |
| `time_appconnect` | [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats) encryption is established (`0` without encryption) |
| `time_starttransfer` | The first byte of the response arrives |
| `time_total` | Everything is received |

Stop the server with `Ctrl+C`, then delete `file.bin`.

### Jitter and loss with a program

The loopback shows almost no delay or loss. This [Python](/?c=langages&s=python&p=python) program simulates a bad network: a [UDP](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#a-udp-datagram) server (messages without guarantee) answers with 20 to 30 ms of delay and ignores about one message in ten.

```python
import random
import socket
import statistics
import threading
import time

ADDRESS = ("127.0.0.1", 8496)
SENDS = 50

def reply(server, rng):
    """Sends back each message, with variable delay and a few deliberate losses."""
    while True:
        message, client = server.recvfrom(100)
        if rng.random() < 0.1:                       # about 10 % never sent back
            continue
        time.sleep(0.020 + rng.random() * 0.010)     # between 20 and 30 ms
        server.sendto(message, client)

server = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
server.bind(ADDRESS)
# the same seed (1) gives the same draws at each run
threading.Thread(target=reply, args=(server, random.Random(1)), daemon=True).start()

client = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
client.settimeout(0.2)                               # beyond it, the message is lost
delays = []                                          # round trips, in ms
for number in range(SENDS):
    start = time.monotonic()                         # clock that never goes backwards
    client.sendto(str(number).encode(), ADDRESS)
    try:
        client.recvfrom(100)
    except TimeoutError:
        continue
    delays.append((time.monotonic() - start) * 1000)

jitter = 0.0                                         # formula of RFC 3550
for previous, following in zip(delays, delays[1:]):
    jitter += (abs(following - previous) - jitter) / 16

loss = (SENDS - len(delays)) / SENDS * 100
percentiles = statistics.quantiles(delays, n=100)    # 99 thresholds: 1 %, 2 %, ... 99 %
print(f"received : {len(delays)} of {SENDS} (loss {loss:.0f} %)")
print(f"minimum  : {min(delays):.1f} ms")
print(f"median   : {statistics.median(delays):.1f} ms")
print(f"95th pct : {percentiles[94]:.1f} ms")
print(f"maximum  : {max(delays):.1f} ms")
print(f"jitter   : {jitter:.1f} ms")
```

```text
received : 42 of 50 (loss 16 %)
minimum  : 20.9 ms
median   : 25.9 ms
95th pct : 30.3 ms
maximum  : 30.7 ms
jitter   : 3.0 ms
```

Durations vary a little from one run to another. The loss set at 10 % gives 16 % here: over 50 tries, chance weighs heavily. Jitter is computed on the round trip, an approximation of the formula intended for one direction only.

### The throughput of a link with iperf3

To measure between two machines of your own, [iperf3](https://software.es.net/iperf/invoking.html) sends test data (**not replayed**: not installed here).

```bash
# on machine A: wait for the tests (port 5201 by default)
iperf3 -s

# on machine B: send to A (here 203.0.113.10)
iperf3 -c 203.0.113.10

# -R: reverse direction, from A to B
iperf3 -c 203.0.113.10 -R

# -u: run the test in UDP instead of TCP
iperf3 -c 203.0.113.10 -u
```

## Reading the results

| Indicator | What it says |
|---|---|
| **Minimum** | The path without waiting: mostly distance and transmission |
| **Median** | The middle value: half of the measurements are faster |
| **95th percentile** | 95 % of the measurements are faster; it shows the bad moments |
| **Maximum** | The worst case observed, sensitive to a single incident |
| Gap between the minimum and the rest | Sign of congestion ([RFC 2681](https://www.rfc-editor.org/rfc/rfc2681)) |

The mean alone misleads: nine measurements at 20 ms and one at 500 ms give 68 ms, a value nobody experienced.

```text
 latency
   |                              x        <- jolts: strong jitter
   |   x  x           x    x   x
   |  x x  xx x x  x x xxx xx x  x xx      <- floor: base latency
   +------------------------------------> time
```

## Causes

The latency of a packet adds up in four parts.

| Part | What it is | How to act |
|---|---|---|
| **Propagation** | The time to travel the distance | Bring the server closer ([CDN](/?c=reseau&s=reseaux-en-production&p=proxys-repartition-de-charge-et-cdn#cdn), nearby copies) |
| **Transmission** | The time to push all bits onto the link | Faster link, smaller sends |
| **Queueing** | Waiting behind other packets in a [router](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs#switch-or-router) | Reduce congestion |
| **Processing** | The decision time of each device and of the server | Optimize the server |

Transmission example: 10 million bytes (80 million bits) at 10 Mbit/s require at least `80,000,000 / 10,000,000 = 8` seconds.

| Symptom | Causes to look for |
|---|---|
| High and stable latency | Distance, detoured path |
| Latency rising during a large transfer | Queues filling up |
| Loss | Saturated link, crowded [Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi#sharing-the-air), damaged cable |
| Jitter | Variable waiting in queues, sharing of the air |
| Low throughput but fast link | [TCP window divided by RTT](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#what-this-changes-for-throughput), losses |

TCP resends what gets lost and slows down when losses appear ([congestion control](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#congestion-control)): a few losses are therefore enough to reduce throughput.

With many small exchanges, latency matters more than throughput: see [latency overlapping](/?c=qualite-performance-et-outils&s=performance&p=recouvrement-de-latence) (sending requests without waiting for the previous one) and [measuring before optimizing](/?c=qualite-performance-et-outils&s=performance&p=mesurer-avant-d-optimiser).

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Confusing Mbit/s and MB/s | There is a factor of 8 (`MB`: million bytes) | Write the unit in full |
| Believing a faster link always reduces latency | Distance does not change | Measure both separately |
| Concluding on a single measurement | The network varies | Repeat, at different times |
| Reading the mean alone | Bad moments disappear | Look at median and 95th percentile |
| Measuring throughput with `ping` | It sends small packets | `curl` or iperf3 |
| Running a throughput test on a shared network without warning | It saturates others' link | Choose a moment and a short duration |

## Best practices

- Keep a reference measurement when all is well, to compare.
- Note the time, size, direction and link (wired or Wi-Fi) with each measurement.
- Change a single setting between two measurements.

## Key Takeaways

| To remember | Detail |
|---|---|
| Latency | A delay; the RTT counts the outbound and return trip |
| Throughput | A quantity per second, at most equal to the bandwidth |
| Jitter | The regularity of the delay |
| Loss | Packets that never arrived |
| Reading | Minimum, median, 95th percentile rather than the mean alone |
