---
order: 2
---

# Diagnosing a failure step by step

The page `https://www.example.test` does not display. Rather than trying everything at random, we check the [five steps](/?c=reseau&s=diagnostic-et-performances&p=diagnostic-et-performances#the-method-layer-by-layer) in order. The commands are for Linux; the [Windows equivalents](#windows-equivalents) are at the end.

The outputs whose values are `192.168.1.x`, `203.0.113.10` or `eth0` are **documentation examples**. The others were recorded by addressing the machine itself (`127.0.0.1`).

## IP: does the machine have an address?

```bash
# -br (brief): one line per interface (network entry point of the machine)
ip -br address
```

```text
lo               UNKNOWN        127.0.0.1/8
eth0             UP             192.168.1.10/24
```

| What you read | Meaning |
|---|---|
| `UP` | The interface is active (`lo`, the loopback, shows `UNKNOWN`, that is normal) |
| `DOWN` | Interface down: cable, Wi-Fi disabled |
| `192.168.1.10/24` | Address and [network size](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#cidr-notation-a-shorthand-for-the-mask) |
| `169.254.x.x` | The machine gave itself an address for lack of [DHCP](/?c=reseau&s=services-reseau&p=dhcp), the service that hands out addresses |
| No IPv4 address | Nothing is configured |

## Routes: does the packet know which way to leave?

A **route** says which neighbor to send a packet (block of data with its addresses) to in order to reach a destination. The **gateway** is the neighbor that leads out of the local network, here the router.

```bash
# which route would serve for this destination?
ip route get 203.0.113.10
```

```text
203.0.113.10 via 192.168.1.1 dev eth0 src 192.168.1.10 uid 1000
    cache
```

Without a default route, the answer is a network unreachable error ([reading routes](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage#reading-ip-route)).

We then test step by step with `ping`, which sends an [echo](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#echo) request and waits for the reply.

| Order | Target | If it fails, the failure is probably |
|---|---|---|
| 1 | `127.0.0.1` | In the machine |
| 2 | `192.168.1.1`, the gateway | On the local network (cable, Wi-Fi, router) |
| 3 | `203.0.113.10`, the server | Beyond the router, or the echo is filtered |

```bash
# -c 2: two sends; -W 1: wait at most 1 second for a reply
# 192.0.2.1 is reserved for examples: nobody answers there
ping -c 2 -W 1 192.0.2.1
```

```text
PING 192.0.2.1 (192.0.2.1) 56(84) bytes of data.

--- 192.0.2.1 ping statistics ---
2 packets transmitted, 0 received, 100% packet loss, time 1020ms
```

`ping` returns an **exit code** (a number left at the end of the command, readable with `echo $?`): `0` if it received at least one reply, `1` if it received none, `2` for another error ([manual](https://man7.org/linux/man-pages/man8/ping.8.html)).

To see where the path stops, `tracepath` queries the relays one after the other by increasing the [TTL](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#time-exceeded) (the number of relays allowed), without special rights.

```bash
# -n: display addresses, not names
tracepath -n 127.0.0.1
```

```text
 1:  127.0.0.1                                             0.057ms reached
     Resume: pmtu 65535 hops 1 back 1
```

| Piece | Meaning |
|---|---|
| `1:` | First relay (here the destination itself) |
| `0.057ms` | Round-trip time to it |
| `reached` | The destination is reached |
| `pmtu 65535` | Largest packet accepted along the whole path ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) |
| `no reply` | This relay did not answer (it may filter without blocking the passage) |

`traceroute` provides the same service ([manual](https://man7.org/linux/man-pages/man8/traceroute.8.html)). It is not always installed. It sends **UDP** messages (connectionless transport) by default; `-I` uses echo and `-T` [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) connection requests, useful when a filter blocks the rest (these two variants may require administrator rights; **not replayed**). A star `*` means "no reply in time".

## DNS: does the name give the right address?

**DNS** is the directory that translates a name into an address. A telling test: if `ping 203.0.113.10` answers but `ping www.example.test` fails with "Name or service not known", the failure is in the names.

```bash
# getent follows the same chain as programs: hosts file, then DNS
getent hosts localhost
```

```text
127.0.0.1       localhost
```

For an unknown name, `getent` writes nothing and returns exit code `2`.

```bash
# dig queries DNS directly and shows all the detail
# .invalid is a suffix reserved for names that do not exist
dig nonexistent.invalid
```

Excerpt of the output (the `id` number changes each time):

```text
;; ->>HEADER<<- opcode: QUERY, status: NXDOMAIN, id: 44980
```

| `status` | Meaning |
|---|---|
| `NOERROR` | The question was processed |
| `NXDOMAIN` | The name does not exist: check the spelling |
| `SERVFAIL` | The name server did not manage to answer |

If the name server does not answer at all, the message changes:

```bash
# @: query this server; -p: its port; nothing listens there
# +tries=1: a single attempt; +time=2: wait 2 seconds at most
dig @127.0.0.1 -p 8497 www.example.test +tries=1 +time=2
```

```text
;; communications error to 127.0.0.1#8497: connection refused
[...]
;; no servers could be reached
```

Comparing with another name server (`dig @address name`) tells a broken server from a wrong name ([the detail of `dig`](/?c=reseau&s=services-reseau&p=dns-resolution#dig)). `nslookup name` does a similar lookup.

## Transport: is a program listening?

The address answers: it remains to reach the **port**, the number of the targeted program. On the **server**, we look at what is listening. To try it, start in a first terminal a small web server provided with [Python](/?c=fondamentaux&s=bases-de-l-informatique&p=serveur-local-de-developpement):

```bash
# file server of the current folder, reachable by this machine only
python3 -m http.server 8495 --bind 127.0.0.1
```

In a second terminal:

```bash
# -t TCP, -l listening, -n numeric; grep keeps the header and port 8495
ss -tln | grep -E 'State|:8495'
```

```text
State  Recv-Q Send-Q Local Address:Port  Peer Address:PortProcess
LISTEN 0      5          127.0.0.1:8495       0.0.0.0:*
```

`LISTEN` on `127.0.0.1` means that only programs on the same machine can connect to it: a frequent cause of access being impossible from the network ([reading `ss`](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#reading-ss)).

From the **client**, `nc` (netcat, [manual](https://man.openbsd.org/nc.1)) attempts a TCP connection without sending anything:

```bash
# -z: only test; -v: state the result; -w 2: give up after 2 s
nc -zv -w 2 127.0.0.1 8495
nc -zv -w 2 127.0.0.1 8499
```

```text
Connection to 127.0.0.1 8495 port [tcp/*] succeeded!
nc: connect to 127.0.0.1 port 8499 (tcp) failed: Connection refused
```

| Result | Probable meaning |
|---|---|
| Success | A program accepts the connection |
| Immediate refusal | The machine is there, nothing listens on this port (or a filter rejects) |
| Waiting then giving up | Packet silently dropped by a [firewall](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) (filter), or machine absent |

With **UDP**, there is no connection to open: silence proves nothing. On Linux, a "port unreachable" error is only reported to the socket (a program's access point to the network) after a `connect`, which fixes the correspondent ([full test](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#timeouts)).

## Application reply: what does the server say?

The connection opens. [`curl`](https://curl.se/docs/manpage.html) then sends a real [HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) request (the protocol of web pages); `-v` details the dialogue.

```bash
# -v: show the connection, the request (>) and the response (<)
curl -v http://127.0.0.1:8495/
```

Excerpt with an `index.html` file containing `hello` (dates and version change):

```text
*   Trying 127.0.0.1:8495...
* Connected to 127.0.0.1 (127.0.0.1) port 8495
> GET / HTTP/1.1
> Host: 127.0.0.1:8495
[...]
< HTTP/1.0 200 OK
[...]
hello
```

| Line | What is proven |
|---|---|
| `Trying` | The name is resolved |
| `Connected` | Transport works |
| `>` | The request left |
| `< HTTP/1.0 200 OK` | The server answers ([status codes](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses#status-codes)) |

On failure, `curl`'s exit code designates the step. These cases were replayed with `-sS` (`-s` without progress bar, `-S` keeping the errors):

| Test | Message | Exit code | Step |
|---|---|---|---|
| `http://nonexistent.invalid/` | `Could not resolve host` | `6` | DNS |
| `http://127.0.0.1:8499/` | `Failed to connect` | `7` | Transport: refusal |
| `--connect-timeout 2 http://192.0.2.1/` | `Timeout was reached` | `28` | Route or filter: silence |
| `https://127.0.0.1:8495/` (server without encryption) | `wrong version number` | `35` | [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), the encryption layer |
| `-f http://127.0.0.1:8495/absent` | `error: 404` | `22` | Application |

Without `-f`, a missing page returns `0`: the request succeeded, it is the answer that says no. To see only the status code:

```bash
# -o /dev/null: discard the page; -w: write the requested value
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8495/absent
```

```text
404
```

Stop the server with `Ctrl+C` in its terminal.

## Decision tree

```text
The page does not display
|
+-- Does the interface have an address? --- no ---> cable, Wi-Fi, DHCP
|        yes
+-- Does the gateway answer?            --- no ---> local network, router
|        yes
+-- Does the name give an address?      --- no ---> DNS
|        yes
+-- Does the port accept the connection?
|        refusal ----------------------------------> service stopped, wrong port
|        silence ----------------------------------> firewall, route
|        yes
+-- Does the server answer a code?      --- no ---> application stuck or TLS
         yes
         4xx: the request is at fault; 5xx: the server is at fault
```

`4xx` designates codes 400 to 499, `5xx` codes 500 to 599. A `ping` to the gateway without reply can come from filtering: then check the [neighbor](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins#reading-the-neighbor-table) table with `ip neigh`.

## Windows equivalents

The following commands are **not replayed** (no Windows machine for this chapter); they follow Microsoft's documentation. `PowerShell` is the Windows terminal.

| Step | Windows command | Documentation |
|---|---|---|
| IP | `ipconfig /all` | [ipconfig](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ipconfig) |
| Routes | `route print` | [route](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/route_ws2008) |
| Echo | `ping /n 3 192.168.1.1` | [ping](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ping) |
| Path | `tracert /d 203.0.113.10` | [tracert](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/tracert) |
| DNS | `Resolve-DnsName www.example.test` or `nslookup` | [Resolve-DnsName](https://learn.microsoft.com/en-us/powershell/module/dnsclient/resolve-dnsname) |
| Transport, client side | `Test-NetConnection www.example.test -Port 443` | [Test-NetConnection](https://learn.microsoft.com/en-us/powershell/module/nettcpip/test-netconnection) |
| Transport, server side | `netstat -ano` | [netstat](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/netstat) |

In the result of `Test-NetConnection`, `TcpTestSucceeded : True` means that the connection to the port succeeded. Without `-Port`, the command runs an echo test and shows `PingSucceeded`.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Starting with the browser | It mixes all steps and keeps copies | Test step by step, with `curl` |
| Concluding "server off" after a mute `ping` | The echo can be filtered | Test the service's port |
| Testing DNS with `dig` only | `dig` does not itself read the [hosts](/?c=reseau&s=services-reseau&p=dns-resolution#the-hosts-file-first) file | Compare with `getent hosts` |
| Testing from the server itself | The network path and the firewall are not crossed | Also test from the client |
| Changing several settings at once | You no longer know which one acted | One change, then one test |

## Best practices

- Note the exact error message and the time before touching anything.
- Compare with a machine or service that works.
- When a doubt remains, [capture the exchange](/?c=reseau&s=diagnostic-et-performances&p=capturer-un-echange).

## Key Takeaways

| To remember | Detail |
|---|---|
| Order | IP, routes, DNS, transport, application |
| Refusal or silence | A refusal: the machine answers; silence: filter, route or absence |
| `curl` | Its exit code designates the failing step |
| UDP | Silence proves nothing |
| Windows | `ipconfig`, `tracert`, `Resolve-DnsName`, `Test-NetConnection` |
