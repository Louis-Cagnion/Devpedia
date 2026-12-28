---
order: 3
---

# DNS: records and caching

The [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) (the directory of names) holds more than addresses. Each piece of information is a **record**: a name, a lifetime, a type and a value ([RFC 1035](https://www.rfc-editor.org/rfc/rfc1035), an Internet reference document).

## A, AAAA, CNAME, MX, TXT, NS, PTR

| Type | Contains | Example |
|---|---|---|
| `A` | An IPv4 address | `www.example.test. A 203.0.113.10` |
| `AAAA` | An [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) address ([RFC 3596](https://www.rfc-editor.org/rfc/rfc3596)) | `www.example.test. AAAA 2001:db8::10` |
| `CNAME` | Another name: this one is an **alias** | `shop.example.test. CNAME www.example.test.` |
| `MX` | The server that receives mail, with a priority (smallest number first) | `example.test. MX 10 mail.example.test.` |
| `TXT` | Free text, read by programs | `example.test. TXT "v=spf1 -all"` |
| `NS` | An authoritative server for the zone | `example.test. NS ns1.example.test.` |
| `PTR` | The name of an address (**reverse** resolution) | `10.113.0.203.in-addr.arpa. PTR www.example.test.` |
| `SOA` | The zone's record sheet (primary server, contact, delays) | One per zone |

The `TXT` of the example is an **SPF** rule (*Sender Policy Framework*, [RFC 7208](https://www.rfc-editor.org/rfc/rfc7208)): here, no machine is allowed to send mail for this domain.

A name carrying a `CNAME` must carry no other data ([RFC 1034](https://www.rfc-editor.org/rfc/rfc1034)). The resolver follows the alias to the address.

```text
shop.example.test  --CNAME-->  www.example.test  --A-->  203.0.113.10
```

Reverse resolution writes the address backwards in a reserved branch: `in-addr.arpa` in IPv4, `ip6.arpa` in IPv6.

```bash
# MX: mail servers of the domain
dig +noall +answer example.com MX

# TXT: texts published by the domain
dig +noall +answer example.com TXT

# NS: authoritative servers
dig +noall +answer example.com NS

# -x: reverse resolution of an address (here a public resolver)
dig +noall +answer -x 1.1.1.1
```

Excerpt of outputs captured on 28/12/2026:

```text
example.com.             300     IN   MX    0 .
example.com.             300     IN   TXT   "v=spf1 -all"
example.com.             76554   IN   NS    hera.ns.cloudflare.com.
1.1.1.1.in-addr.arpa.    913     IN   PTR   one.one.one.one.
```

The `MX` reduced to `.` declares that the domain receives no mail ([RFC 7505](https://www.rfc-editor.org/rfc/rfc7505)).

## TTL

The **TTL** (*Time To Live*) is the number of seconds during which a resolver may keep the answer in memory: the **cache**. It avoids redoing the whole path each time.

```text
t = 0 s      question -> authoritative server: "203.0.113.10, TTL 300"
t = 100 s    question -> cache: same answer, remaining TTL 200
t = 200 s    the address changes at the domain owner
t = 250 s    question -> cache: still the old address
t = 300 s    the entry expires; the next question gets the new one
```

| TTL | Advantage | Drawback |
|---|---|---|
| Short (a few minutes) | A change is seen quickly | More questions, so more load |
| Long (a day) | Less traffic, fast answers | A change takes long to be seen |

Before moving a server, you lower the TTL, wait out the old TTL, then change the address.

The cache has several levels: recursive resolver, system, sometimes the program itself (a browser). On Linux with `systemd-resolved` (a resolution service provided by some distributions), the [`resolvectl flush-caches`](https://man7.org/linux/man-pages/man1/resolvectl.1.html) command empties the local cache (**not replayed**).

## Negative caching

The absence of an answer is also remembered ([RFC 2308](https://www.rfc-editor.org/rfc/rfc2308)).

| Case | Meaning |
|---|---|
| `NXDOMAIN` | The name does not exist |
| `NOERROR` without answer (*NODATA*) | The name exists, but not for this type |

The duration is the smaller of two values from the zone's `SOA` record: its TTL and its last field.

```bash
# +authority: show the "authority" section, where the SOA record is
dig +noall +authority nexistepas.example.com A
```

Output captured on 28/12/2026 (split here into two lines between parentheses):

```text
example.com. 1800 IN SOA elliott.ns.cloudflare.com. dns.cloudflare.com. (
    2422151317 10000 2400 604800 1800 )
```

| Record field | Value | Meaning |
|---|---|---|
| Primary server | `elliott.ns.cloudflare.com.` | The reference of the zone |
| Contact | `dns.cloudflare.com.` | An email address, the first dot standing for `@` |
| Serial number | `2422151317` | Changes on each modification of the zone |
| Three delays | `10000 2400 604800` | Copy to secondary servers: refresh, retry, expiry |
| Last field | `1800` | Caps the negative caching duration |

Here the "does not exist" answer may be kept 1800 seconds, that is 30 minutes. A name requested **before** its creation therefore stays unfindable for a while.

## Encrypted DNS

A classic DNS question travels in clear: anyone who sees the traffic go by reads the requested names.

| Variant | Transport | Port | Reference |
|---|---|---|---|
| Classic DNS | UDP or TCP, in clear | 53 | [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035) |
| **DoT** (*DNS over TLS*) | TCP, encrypted by TLS | 853 | [RFC 7858](https://www.rfc-editor.org/rfc/rfc7858) |
| **DoH** (*DNS over HTTPS*) | Inside the web's encrypted protocol | 443 | [RFC 8484](https://www.rfc-editor.org/rfc/rfc8484) |
| **DoQ** (*DNS over QUIC*) | [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic) | 853 (UDP) | [RFC 9250](https://www.rfc-editor.org/rfc/rfc9250) |

**TLS** (*Transport Layer Security*) is the encryption protocol that also protects `https` pages ([encryption principles](/?c=securite&s=cybersecurite&p=cryptographie-appliquee)).

| What encryption protects | What it does not do |
|---|---|
| Reading and modification between the computer and the resolver | Hide the names from the resolver itself |
| | Prove that the data really comes from the domain owner: that is the role of **DNSSEC** ([RFC 4033](https://www.rfc-editor.org/rfc/rfc4033)), which signs the records |

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Believing a DNS change is immediate | Caches keep the old value until the end of the TTL | Lower the TTL in advance |
| Testing a name before creating it | The negative answer stays cached | Create, then query; if needed, ask the authoritative server (`dig @server`) |
| Adding a `CNAME` next to an `MX` or an `A` | An alias carries nothing else | Use an `A` / `AAAA` |
| Putting a secret in a `TXT` | It is public | Write nothing confidential there |
| Confusing encryption with authenticity | DoT and DoH do not sign the data | Also check the site's certificate |

## Best practices

- Publish `A` and `AAAA` when the server really answers over IPv4 and IPv6.
- Choose the TTL according to the expected frequency of changes.
- Check a modification on the authoritative server, then on a resolver.

## Key Takeaways

| To remember | Detail |
|---|---|
| Record | Name, lifetime, type, value |
| Common types | A, AAAA, CNAME, MX, TXT, NS, PTR |
| TTL | Maximum caching duration, in seconds |
| Negative cache | Non-existence is remembered too |
| Encryption | DoT, DoH, DoQ protect the path to the resolver |
