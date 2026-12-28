---
order: 1
---

# Firewalls and segmentation

A **firewall** is a program or device that examines traffic and blocks what it judges inappropriate or dangerous ([RFC 2979](https://www.rfc-editor.org/rfc/rfc2979), an Internet reference document). **Segmentation** consists in splitting a network into pieces, so the firewall has boundaries to filter at. The [UFW and firewalld](/?c=infrastructure-devops&s=administration-systeme&p=pare-feu-ufw-firewalld) commands, to protect a server, have their own chapter.

## Filtering

A firewall applies a list of **rules**: conditions, followed by a decision. The conditions concern what the packets (the units of data circulating on the network) carry in their header, and the network card they pass through.

| Criterion | Example |
|---|---|
| Source address | `10.0.1.10` |
| Destination address | `10.0.2.0/24` (a [block of addresses](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr)) |
| Protocol | [TCP, UDP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) (the two Internet transports) or [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp) (the service messages) |
| [Port](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) (number designating a program) | `443` |
| Card and direction | What comes in through the Internet-side card |

A rule accepts the packet or blocks it. There are two ways to block.

| Decision | What the firewall does | What the sender sees |
|---|---|---|
| **Reject** | Drops the packet and sends back an error message | The program fails immediately ([connection refused](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#reset-and-time-wait)) |
| **Drop** | Drops the packet without saying anything | The program waits, then gives up ([request with no reply](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#when-the-request-gets-no-reply)) |

The filtering that applies to a web request itself (its address, headers, content) is the job of another tool, the [WAF](/?c=securite&s=cybersecurite&p=waf-pare-feu-applicatif) (web application firewall).

## Stateful or stateless

An exchange has an outbound and a return leg. The two families of firewall handle the return differently ([NIST SP 800-41](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-41r1.pdf), the firewall guide of the American standards institute).

| | **Stateless** | **Stateful** |
|---|---|---|
| Principle | Judges each packet on its own | Keeps a table of current connections |
| Replies | A rule is needed to allow them | Recognized: they belong to an accepted connection |
| Effect of a "made-up" reply | Passes if it looks like an allowed reply | Blocked: no connection matches it |
| Cost | Little memory | Memory for each connection |

```text
outbound: 10.0.1.10:50000 -> 10.0.2.11:3000   rule "TCP to port 3000": accepted
                                              the state remembers the connection
return  : 10.0.2.11:3000  -> 10.0.1.10:50000  known connection: accepted, no rule
```

Without state, you would also need to open a wide [port range](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#the-ranges) for the return, because the client's port is chosen at random by its system.

## Zones and DMZ

A **zone** is a group of networks with the same level of trust. Rules are then described from zone to zone, rather than machine by machine.

The **DMZ** is the zone of machines you want reachable from the Internet (web server, mail, [reverse proxy](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit), an intermediary placed in front of the servers). If one is compromised, the firewall still separates the attacker from the rest of the network: traffic between the DMZ and the inside still goes through its rules ([NIST SP 800-41](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-41r1.pdf), section 3).

```text
              Internet
                 |
          [ outer firewall ]
                 |
      DMZ   10.0.1.0/24   (reverse proxy)
                 |
          [ inner firewall ]
                 |
  internal  10.0.2.0/24 (application)   10.0.3.0/24 (database)
```

| Zone | Who can enter |
|---|---|
| DMZ | The Internet, on port `443` of the proxy only (the one of [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), the encrypted Web) |
| Application | The DMZ proxy, on port `3000` |
| Data | The application servers, on port `3306` |

The separation is done with [VLANs](/?c=reseau&s=bases-et-reseau-local&p=vlan) (virtual networks on one switch), separate cables, or virtual networks at a [hosting provider](/?c=reseau&s=reseaux-en-production&p=reseaux-docker-kubernetes-et-cloud). A single firewall with three cards can also hold both boundaries of the diagram.

## Deny by default

The **default policy** is the decision taken when no rule matches. **Deny by default** blocks everything that is not explicitly allowed, inbound as well as outbound.

| Default policy | Effect of an omission |
|---|---|
| Accept everything, then block what is known | What is not listed stays open, with nothing flagging it |
| Refuse everything, then allow what is useful | What is not listed does not work, and you notice |

On Linux, [`nftables`](https://www.netfilter.org/projects/nftables/manpage.html) (the `nft` tool) configures the kernel's filter (the heart of the system). The following file applies the diagram to a firewall that **forwards** packets between four cards: `eth0` (Internet), `eth1` (DMZ), `eth2` (application) and `eth3` (data). It requires administrator rights and has **not been replayed**.

```text
# table: a container of rules; inet covers IPv4 and IPv6
table inet firewall {
    # chain: a list of rules; "hook forward" = the packets passing through
    chain forwarded {
        # policy drop: anything no rule accepts is discarded
        type filter hook forward priority filter; policy drop;

        # stateful: the rest of an already accepted connection passes
        ct state established,related accept
        # packets inconsistent with any known connection: discarded
        ct state invalid drop

        # Internet to the DMZ proxy, HTTPS only
        iifname "eth0" oifname "eth1" ip daddr 10.0.1.10 tcp dport 443 accept
        # proxy to the two application servers
        iifname "eth1" oifname "eth2" ip daddr { 10.0.2.11, 10.0.2.12 } tcp dport 3000 accept
        # application servers to the database
        iifname "eth2" oifname "eth3" ip saddr { 10.0.2.11, 10.0.2.12 } \
            ip daddr 10.0.3.10 tcp dport 3306 accept
    }
}
```

`iifname` designates the incoming card, `oifname` the outgoing card, `ip daddr` the destination address, `tcp dport` the target port, `ct state` the connection state, and `\` continues a rule on the next line. One last step is handled alongside these rules.

| Step | Detail |
|---|---|
| Going from `203.0.113.10` to `10.0.1.10` | A [port forwarding](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat#inbound-forwarding) (NAT), applied before filtering: the rule therefore targets the private address |

To protect the machine itself (and not what passes through it), the rules apply to packets addressed to it (`hook input`), or are set with [UFW](/?c=infrastructure-devops&s=administration-systeme&p=pare-feu-ufw-firewalld).

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Switching the policy to `drop` remotely before allowing SSH | You cut off your own access to the machine | Allow [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) first, keep a rescue console |
| Filtering only IPv4 | The [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) door stays open | Use `inet`, or write both sets of rules |
| Blocking all ICMP | Network functions break | [Filter by type](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#filtering-icmp) |
| Publishing a [Docker](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#publish-a-port-to-the-outside-world) port while counting on UFW | Container traffic is diverted before UFW's rules ([Docker documentation](https://docs.docker.com/engine/network/packet-filtering-firewalls/)) | Publish on `127.0.0.1`, or filter with the mechanisms Docker provides |
| Confusing NAT with a firewall | [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat#limits) blocks as a side effect, with no explicit rule | Write rules |
| Filtering only inbound | A malicious program already present gets out freely | Filter outbound too (*egress*) |

## Best practices

- Start from total refusal and add one rule per real need, noting what it is for.
- Restrict each rule to the source, destination and port needed.
- Put things with different trust levels in different zones.
- Review the rules regularly and remove the unused ones.
- After each change, test what must pass **and** what must be blocked.

## Key Takeaways

| To remember | Detail |
|---|---|
| Rule | Conditions (addresses, protocol, ports, card) and a decision |
| Reject or drop | Immediate error, or silence until timeout |
| Stateful | Replies of an accepted connection pass by themselves |
| DMZ | Exposed machines, separated from the inside by rules |
| Deny by default | Everything not allowed is blocked |
