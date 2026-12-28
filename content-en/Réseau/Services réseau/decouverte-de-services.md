---
order: 6
---

# Service discovery

How do you find the living-room printer without knowing its address, on a network where no one keeps a directory? **Service discovery** lets a machine ask "who offers printing?" and get a name, an address and a port (the number designating the program, see [ports](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets)).

## mDNS and `.local`

**mDNS** (*Multicast DNS*, [RFC 6762](https://www.rfc-editor.org/rfc/rfc6762), an Internet reference document) takes the questions of [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) (the directory of names), but sends them to a [multicast group](/?c=reseau&s=services-reseau&p=diffusion-et-multidiffusion) (the subscribed machines of the local network). There is no server: **the machine concerned answers itself**.

```text
computer --- "who is printer.local?" ---> group 224.0.0.251 (the whole local network listens)
computer <-- "that's me: 192.168.1.30" ------ printer
```

| | Classic DNS | mDNS |
|---|---|---|
| Who answers | Servers | The machine bearing the name |
| Destination of the question | A specific server | `224.0.0.251` (IPv4) or `ff02::fb` (IPv6) |
| Port | 53 | 5353 (UDP) |
| Scope | Internet | The local network only |
| Names | All domains | Those ending in `.local` |

At startup, a machine checks that nobody is already using its name; on a conflict, it picks another.

On Linux, support depends on the installed software, often [Avahi](https://avahi.org/). The `mdns4_minimal` line of `/etc/nsswitch.conf`, explained with [the hosts file](/?c=infrastructure-devops&s=infrastructure&p=environnement-local-php-sql-server#the-hosts-file-giving-127-0-0-1-a-name), adds it to name resolution.

```bash
# ask the system's sources for the address of a .local name (example name)
getent hosts printer.local
```

This command has **not been replayed**: it depends on a machine bearing that name.

## DNS-SD

mDNS finds a machine whose name you know. **DNS-SD** (*DNS-Based Service Discovery*, [RFC 6763](https://www.rfc-editor.org/rfc/rfc6763)) finds the machines that offer a **service**, using DNS records. It works with mDNS or with a classic DNS.

A service type is written `_name._tcp` or `_name._udp`: `_ipp._tcp` for printing, `_http._tcp` for a website.

| Step | Record requested | Answer |
|---|---|---|
| 1. Which printers? | `PTR` on `_ipp._tcp.local` | The list of instances (`Living room printer`) |
| 2. Where is this one? | `SRV` on `Living room printer._ipp._tcp.local` | The machine name and port ([RFC 2782](https://www.rfc-editor.org/rfc/rfc2782)) |
| 3. What details? | `TXT` on the same name | Settings (`key=value`) |
| 4. What address? | `A` or `AAAA` on the machine name | The IP address |

```text
_ipp._tcp.local               PTR  Living room printer._ipp._tcp.local
Living room printer._ipp...   SRV  0 0 631 printer.local
Living room printer._ipp...   TXT  "note=living room"
printer.local                 A    192.168.1.30
```

The two `0`s of the `SRV` are the priority and weight, which decide between several servers; `631` is the port.

With Avahi, the `avahi-browse` tool lists the advertised services (**not replayed**, tool absent from the verification machine).

## In a container network

A **container** is a program isolated with its files, which has its own address. Containers on the same user-created Docker network reach each other by name, without mDNS: see [Docker networks](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#networking-containers-are-identified-by-their-names).

| Context | Who keeps the directory |
|---|---|
| Home network | Nobody: each machine advertises itself (mDNS) |
| Company network | DNS, possibly with DNS-SD |
| Container network | The container platform |

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Expecting mDNS to cross a router or a [VPN](/?c=reseau&s=reseaux-en-production&p=vpn) (private network across the Internet) | It stays on the local network | Use DNS, or an mDNS relay |
| Using `.local` for an internal domain on a DNS server | These names are reserved for mDNS | Choose another name |
| Trusting an answer | Any machine can answer | Verify the service's identity (certificate, key) |
| Advertising on a public network | Names and services are visible to all | Turn discovery off on unknown networks |

## Best practices

- Give each device a name that reveals nothing personal.
- Advertise only the services actually meant for neighbors.
- On servers, disable discovery if it is not used.

## Key Takeaways

| To remember | Detail |
|---|---|
| mDNS | DNS questions over multicast, for `.local` names |
| DNS-SD | Finding a service: PTR, then SRV and TXT, then the address |
| mDNS scope | The local network |
| Security | Answers are not authenticated |
