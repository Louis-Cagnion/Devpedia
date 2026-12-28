---
order: 7
---

# Peer-to-Peer (P2P) Protocols

A typical website follows a **client-server** model: a central server hosts the resource, and each client connects to it to retrieve it (see [Network Fundamentals](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)). A **peer-to-peer** (P2P) network works differently: every participant, called a **peer**, is both a client and a server at once, with no central point required to exchange the resource itself.

```text
Client-server:           Client A -->\
                          Client B --> Server (sole source) --> each client
                          Client C -->/

Peer-to-peer:             Peer A <---> Peer B
                             ^            ^
                             |            |
                             v            v
                           Peer C <---> Peer D
                           (each peer can send AND receive, to/from any other)
```

## The swarm, seeders, and leechers

The set of peers currently exchanging the same resource forms a **swarm**. Two roles coexist within a swarm:

| Role | Situation |
|---|---|
| **Seeder** | Already has the complete resource, only sends it to others from now on |
| **Leecher** | Has only part of the resource, downloads the rest while already being able to send back the pieces it holds |

## Splitting into pieces

The resource (often a file) is never exchanged as a single block: it's split into fixed-size **pieces**, each accompanied by a hash (see the general principle of hashing in [Passwords and Secure Hashing](/?c=securite&s=fondamentaux&p=mots-de-passe-et-hachage)) that lets its integrity be checked as soon as it's received.

```text
Complete file:  [ piece 1 | piece 2 | piece 3 | piece 4 | ... ]

A peer can download piece 3 from peer A,
piece 1 from peer B, in parallel,
then immediately resend piece 3 to a peer C that doesn't have it yet.
```

This split does two things at once: it lets several pieces be downloaded in parallel from different peers (faster than a single source), and it lets a corrupted or altered piece be detected immediately from its hash, without waiting for the whole download to finish.

## Finding peers: tracker and DHT

A peer joining a swarm first needs to know which other peers make it up. It is a form of [discovery](/?c=reseau&s=services-reseau&p=decouverte-de-services), on the scale of the Internet:

| Mechanism | Principle |
|---|---|
| **Tracker** | A central server that each peer contacts to get the list of active peers in the swarm; remains a mandatory point of contact, even though it never hosts the resource itself |
| **DHT** (*Distributed Hash Table*) | A lookup table distributed across the peers themselves, which finds a swarm's peers without depending on a central tracker |

A **magnet link** is a simple reference (a unique identifier for the resource) that lets you join a swarm directly through the DHT, without having to first download a file describing the resource.

Two peers each located behind a home router struggle to reach each other directly: see [network address translation (NAT)](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat).

## The incentive to give back: choke/unchoke

Nothing forces a peer to send back what it downloads. To keep everyone from just taking without ever giving back, each peer limits how many peers it sends data to at any given moment (*choke* = blocked, *unchoke* = allowed), prioritizing whoever is already sending the most back to it. A peer that never sends anything back ends up choked by most of the others.

## Beyond file sharing between individuals

The P2P principle also serves large-scale distribution needs: rolling out a large update (e.g. a video game) to millions of players at once without overloading a single server, with each player who has already downloaded part of the update redistributing it to others. It's a decentralized alternative to a [CDN](/?c=infrastructure-devops&s=conception-a-grande-echelle&p=cdn-et-diffusion-adaptative), which instead spreads the load across dedicated servers rather than across the users themselves.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Taking the tracker for a host | It puts peers in contact without serving the resource | Distinguish directory and data source |
| Redistributing a piece without checking it | Corrupted data spreads through the swarm | Check the hash on receipt |
| Receiving without ever sending back | Most peers end up *choking* this peer | Leave sending enabled |

## Best practices

- Check the hash of every piece received before redistributing it.
- Choose a tracker for a swarm that is simple to administer.
- Choose a DHT to depend on no central server.

## Key Takeaways

| To remember | Detail |
|---|---|
| Peer | Every participant is both a client and a server |
| Swarm | The set of peers exchanging the same resource |
| Pieces | The resource is split, each piece is verified by its hash |
| Finding peers | A tracker (central server) or a DHT (distributed table) |
| Incentive | Each peer sends first to those who send it back the most |
