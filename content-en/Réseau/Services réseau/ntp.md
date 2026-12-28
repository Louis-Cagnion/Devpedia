---
order: 4
---

# Synchronizing time with NTP

A computer clock drifts: it gradually runs fast or slow. **NTP** (*Network Time Protocol*, [RFC 5905](https://www.rfc-editor.org/rfc/rfc5905), an Internet reference document) sets it by querying a time server over the network. The exchanges go through [UDP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) (a connectionless transport), [port](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) (program number) `123`.

## Why

| Without the right time | Consequence |
|---|---|
| Certificates (identity cards of sites, valid between two dates) | A safe site is rejected as "not yet valid" or "expired" |
| Logs (files where programs record events) | Impossible to put two machines' events back in order |
| Expiring access tokens ([tokens](/?c=securite&s=sessions-et-tokens&p=jwt-et-tokens)) | Refused too early or accepted too late |
| Comparing file dates | A recent file looks old |

NTP carries universal time (**UTC**, *Coordinated Universal Time*). The time zone is a display setting of the machine: it does not change the time exchanged.

## Strata

The **stratum** says how many relays away from the reference source a clock is (atomic clock, GPS receiver, that is, satellite positioning).

```text
reference source (stratum 0, hardware)
        |
   stratum 1 server  (directly connected to the source)
        |
   stratum 2 server  (set from stratum 1)
        |
      computer        (stratum 3)
```

| Stratum in a message | Meaning |
|---|---|
| 0 | Unspecified or invalid |
| 1 | Primary server, connected to a reference source |
| 2 to 15 | Secondary server, set by NTP |
| 16 | Unsynchronized |

A smaller number is closer to the source, without guaranteeing better precision: the network path counts too.

## Computing the offset

Asking "what time is it?" is not enough: the answer takes time to arrive. NTP records **four instants**.

```text
client   t1 |\                            /| t4
            | \  request                 / |
            |  \                        /  |  reply
server      |   t2 ------ process ---- t3  |
```

| Instant | Recorded by | Moment |
|---|---|---|
| `t1` | Client | Request leaves |
| `t2` | Server | Request arrives |
| `t3` | Server | Reply leaves |
| `t4` | Client | Reply arrives |

```text
offset = ((t2 - t1) + (t3 - t4)) / 2     how far the server is ahead of the client
delay  = (t4 - t1) - (t3 - t2)           time spent on the network, round trip
```

The following program, in [Python](/?c=langages&s=python&p=python) (a programming language), applies these two formulas to a client that is 5 seconds late.

```python
# recorded times, in seconds after 12:00:00
t1 = 0.000   # request leaves, client clock
t2 = 5.010   # arrival at the server, server clock
t3 = 5.011   # reply leaves, server clock
t4 = 0.021   # reply arrives, client clock

offset = ((t2 - t1) + (t3 - t4)) / 2     # how far the server is ahead of the client
delay = (t4 - t1) - (t3 - t2)            # time spent on the network, round trip
print(f"offset: {offset:+.3f} s")        # :+.3f: sign and three decimals
print(f"delay : {delay:.3f} s")
```

```text
offset: +5.000 s
delay : 0.020 s
```

The formula assumes the outbound and return trips take equally long. If they differ, part of the difference ends up in the computed offset.

The client then corrects its clock: by a jump for a large gap, by speeding it up or slowing it down gently for a small one.

## Checking

Several programs fill this role on Linux. `systemd-timesyncd` is the one provided by `systemd` (the service manager of many distributions); it applies **SNTP**, the simplified form of NTP ([its manual](https://man7.org/linux/man-pages/man8/systemd-timesyncd.service.8.html)).

```bash
# is the clock set over the network? (-p: only show these properties)
timedatectl show -p NTP -p NTPSynchronized

# detail of the last exchange with the time server
timedatectl timesync-status
```

Output of the first command:

```text
NTP=yes
NTPSynchronized=yes
```

| Output line | Meaning |
|---|---|
| `NTP=yes` | Synchronization is enabled |
| `NTPSynchronized=yes` | The clock has been set |

The second command displays notably these fields:

| Field | Meaning |
|---|---|
| `Server` | The server queried |
| `Stratum` | Its stratum |
| `Offset` | The measured offset |
| `Delay` | The round-trip time |
| `Jitter` | The variation from one measure to the next |

Enabling synchronization (`timedatectl set-ntp true`) usually requires administrator rights: **not replayed**. A home router or a DHCP server can also indicate which time servers to use ([DHCP](/?c=reseau&s=services-reseau&p=dhcp), option 42).

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Correcting the time by hand | The drift starts again | Enable synchronization |
| Confusing wrong time with wrong time zone | UTC may be right with a shifted display | Check both separately |
| Blocking outgoing UDP 123 | The machine can no longer set itself | Allow to the chosen servers |
| Trusting a classic NTP reply | It is not authenticated by default | Use **NTS** (*Network Time Security*, [RFC 8915](https://www.rfc-editor.org/rfc/rfc8915)) when possible |

## Best practices

- Synchronize all machines of one system on the same sources.
- Write logs in UTC.
- Monitor `NTPSynchronized` on servers.

## Key Takeaways

| To remember | Detail |
|---|---|
| Role | Set a clock over the network |
| Stratum | Distance to the reference source |
| Computation | Four instants give offset and delay |
| Assumption | Outbound and return of equal duration |
| Transport | UDP, port 123 |
