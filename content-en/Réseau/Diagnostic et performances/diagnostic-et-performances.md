---
order: 8
---

# Diagnostics and performance

"It does not work" can come from any step of an exchange. This subsection teaches how to observe that exchange, isolate the failure step by step and measure the quality of a link.

## The method, layer by layer

An exchange goes through [layers](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip), that is, stacked steps each relying on the one below. **Diagnosing** (looking for the origin of a failure) consists in checking them one by one, from lowest to highest. The first step that fails designates the area to examine.

Here is the path of the common thread: the client `192.168.1.10` asks `www.example.test` (`203.0.113.10`, port 443) for a page, going through the router `192.168.1.1`.

```text
 client 192.168.1.10 ---- router 192.168.1.1 ---- Internet ---- server 203.0.113.10

 to check, from bottom to top:
   5. Application   does the server answer correctly?
   4. Transport     does port 443 accept the connection?
   3. DNS           does www.example.test give 203.0.113.10?
   2. Routes        does the packet know which way to leave?
   1. IP            does the client really have 192.168.1.10?
```

| Step | Question asked | Main Linux tool |
|---|---|---|
| 1. IP | Does the machine have an address? | `ip address` |
| 2. Routes | Does it know which way to send the packet? | `ip route`, `ping`, `tracepath` |
| 3. DNS (the directory that translates a name into an address) | Does the name give the right address? | `getent`, `dig` |
| 4. Transport | Is a program listening on the port? | `ss`, `nc` |
| 5. Application | What does the server answer? | `curl` |

A **packet** is a small block of data carrying its source and destination address. A **port** is the number that designates a program on a machine. These tools are typed in a [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal).

## In this subsection

| Order | Chapter | The question addressed |
|---|---|---|
| 1 | [Observing an exchange with tcpdump and Wireshark](/?c=reseau&s=diagnostic-et-performances&p=capturer-un-echange) | What really travels over the network? |
| 2 | [Diagnosing a failure step by step](/?c=reseau&s=diagnostic-et-performances&p=diagnostiquer-pas-a-pas) | At which step does the exchange stop? |
| 3 | [Latency, throughput, jitter and loss](/?c=reseau&s=diagnostic-et-performances&p=latence-debit-gigue-et-pertes) | It works, but is it good enough? |
