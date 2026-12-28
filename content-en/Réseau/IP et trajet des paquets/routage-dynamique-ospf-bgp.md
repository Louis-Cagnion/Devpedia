---
order: 9
---

# Dynamic routing: OSPF and BGP

A [routing table](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage) (the list "for this destination, go through there") is filled by hand on a small network. When routers are numerous, they exchange their knowledge themselves.

## Static or dynamic

A **router** is a device that links networks. A **routing protocol** is the language through which routers announce to each other the destinations they can reach.

| Criterion | **Static** routing | **Dynamic** routing |
|---|---|---|
| Who writes the routes | The administrator | The routers, by exchange |
| A link fails | The route stays wrong | Another path is computed |
| Cost | Nothing to run, but everything to maintain | A protocol to configure and monitor |
| Use | Home, small network, a single way out | Networks with several paths |

```text
        R1 -------- R2
        |            |          the R1-R2 link breaks:
        |            |          R1 can still reach R2 through R3 and R4
        R3 -------- R4
```

## Autonomous systems

The Internet is an assembly of independent networks. An **autonomous system** (*AS*) is a set of address blocks managed with a single routing policy: a provider, a large hosting company, a university ([RFC 1930](https://www.rfc-editor.org/rfc/rfc1930), an RFC being an Internet reference document). Each AS carries a number.

| Number range | Use |
|---|---|
| `64496` to `64511` | Documentation ([RFC 5398](https://www.rfc-editor.org/rfc/rfc5398)) |
| `64512` to `65534` | Private use ([RFC 6996](https://www.rfc-editor.org/rfc/rfc6996)) |

Two families of protocols follow from this:

| Family | Where | Main protocol |
|---|---|---|
| **IGP** (*Interior Gateway Protocol*) | Inside an AS | OSPF |
| **EGP** (*Exterior Gateway Protocol*) | Between ASes | BGP |

```text
  AS 64496                              AS 64497
 [ R -- R -- R ]  <---- BGP ---->  [ R -- R ]
   OSPF inside                       OSPF inside
```

## OSPF

**OSPF** (*Open Shortest Path First*) is a **link-state** protocol: each router describes its links, all receive these descriptions and build the **same map**, then each computes its shortest paths on it ([RFC 2328](https://www.rfc-editor.org/rfc/rfc2328) for IPv4, [RFC 5340](https://www.rfc-editor.org/rfc/rfc5340) for IPv6).

| Step | What happens |
|---|---|
| 1 | Neighbors discover each other with *Hello* messages ("hello, I am here") |
| 2 | They synchronize their map (the link-state database) |
| 3 | Each change is propagated to all routers of the area |
| 4 | Each applies **Dijkstra's algorithm**, which finds the minimum-cost paths |

Each link has a **cost**: the lower it is, the more the path is preferred.

```text
        R1 ---(1)--- R2 ---(1)--- R4          R1 to R4 via R2: cost 2
         \                        /           R1 to R4 via R3: cost 11
          ------(10)--- R3 --(1)--            -> the path via R2 is chosen
```

To stay efficient, a large network is split into **areas** connected to a central area, **area 0** (*backbone*). OSPF travels directly in IP packets (protocol number 89), without going through TCP or UDP, the transport protocols.

## BGP

**BGP** (*Border Gateway Protocol*) links ASes. Two neighboring routers, the **peers**, open a [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante) connection (the reliable transport) on **port** 179 (a number designating the target program) and announce prefixes to each other, that is [blocks of addresses](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr) ([RFC 4271](https://www.rfc-editor.org/rfc/rfc4271)).

Each announcement carries the list of ASes crossed, the `AS_PATH` attribute:

```text
AS 64496 announces 203.0.113.0/24
AS 64497 relays it:  203.0.113.0/24, AS_PATH = 64497 64496
AS 64498 relays it:  203.0.113.0/24, AS_PATH = 64498 64497 64496
```

| Rule | Effect |
|---|---|
| An AS rejects an announcement that already contains its number | No loops |
| Each AS chooses according to its **policy** (agreements, costs) | The chosen path is not necessarily the shortest |
| An announcement can be **withdrawn** | The destination disappears by that route |
| *Keepalive* messages ("still here") maintain the session | Without them, the peer's routes are dropped |

| Criterion | OSPF | BGP |
|---|---|---|
| Scope | Within an AS | Between ASes |
| Knowledge | The full map of the area | The paths announced by neighbors |
| Selection criterion | Lowest cost | Policy, then attributes including the length of `AS_PATH` |
| Transport | Directly over IP | Over TCP |

BGP does not by itself provide for checking that an AS has the right to announce a prefix ([RFC 4272](https://www.rfc-editor.org/rfc/rfc4272)). A wrong and more specific announcement attracts traffic, because the [longest prefix](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage#longest-prefix) wins. **Origin validation** with RPKI, signed statements saying which AS may announce which prefix, serves to filter it ([RFC 6811](https://www.rfc-editor.org/rfc/rfc6811)).

## Failure and convergence

**Convergence** is the moment when all routers again have a consistent view after a change. Meanwhile, packets may be lost or loop (the [TTL](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#ttl), a counter of remaining hops, stops them).

| Step after an outage | |
|---|---|
| 1 | The failure is detected (link down, or neighbor silent) |
| 2 | The information is spread to the other routers |
| 3 | Each recomputes its routes |
| 4 | The tables are updated |

To try these protocols on a Linux machine, free software exists, such as [FRRouting](https://frrouting.org/). No configuration was replayed for this chapter.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Believing BGP picks the fastest path | It follows policy and ASes, not delays | Measure latency (transmission delay), do not deduce it |
| Announcing someone else's prefixes by mistake | Traffic is diverted | Filter incoming and outgoing announcements |
| Running a routing protocol toward an unknown network | A malicious neighbor can inject routes | Restrict neighbors and authenticate them |
| Using dynamic routing on a network with a single way out | Complexity with no benefit | A default route is enough |

## Best practices

- Stay static as long as there is only one path.
- Document the areas and AS numbers.
- Monitor routing sessions like a critical service.
- Use documentation numbers and blocks in examples.

## Key Takeaways

| To remember | Detail |
|---|---|
| Dynamic | Routers exchange their routes and adapt to failures |
| AS | A network under a single policy, with a number |
| OSPF | Internal, link-state, minimum cost |
| BGP | Between ASes, AS paths and policies |
| Convergence | Time to get back to consistent tables |
