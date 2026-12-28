---
order: 1
---

# Client, server and network shapes

Before talking about cables and addresses, you need to know who does what in an exchange, how far a network extends and how machines are linked in it. This chapter lays down this vocabulary. It only assumes that a [network](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) links machines that exchange data.

## Client and server

When you open a web page, two programs talk to each other: your browser asks, a program on another machine answers.

| Role | What it does | Example |
|---|---|---|
| **Client** | Starts the exchange by asking for a service | The browser asking for a page |
| **Server** | Waits for requests and answers them | The web program sending back the page |

```text
   client                                  server
     |  -- request: "give me the page" ------>  |
     |                                          |   prepares the response
     |  <-- response: "here is the page" -----  |
```

The **request** is the asking message, the **response** the return message. These two words describe a **role** and not a machine: the same computer can be a client for a web page and a server for sharing its files. [RFC 4949](https://www.rfc-editor.org/rfc/rfc4949), the Internet security glossary, defines the client as the entity that requests and uses a service, and the server as the one that provides it.

| Question | Client | Server |
|---|---|---|
| Who speaks first? | It does | It waits |
| How many correspondents? | Often one at a time per exchange | Often many at the same time |
| Where does it run? | On the computer, the phone | On a permanently switched-on machine |

There is a model without a central server, where each machine plays both roles: [peer-to-peer](/?c=reseau&s=services-reseau&p=protocoles-pair-a-pair).

## LAN and WAN

Networks are first classified by their extent.

| Acronym | Name | Extent | Who manages it | Example |
|---|---|---|---|---|
| **LAN** (*Local Area Network*) | Local network | A home, an office, a building | The person or company on site | The devices linked to your home router |
| **WAN** (*Wide Area Network*) | Wide area network | A city, a country, the world | Telecom operators | The lines of an access provider |

The **Internet** is the worldwide interconnection of a great many networks. Your home is a LAN; the home router links it to the WAN of your **access provider** (the company that sells you the Internet connection).

```text
   LAN (home)                           WAN (operator, then Internet)

  PC ---+
        +--- router ============= access provider ========== ... ====== server
 phone -+
```

## Topologies

The **topology** of a network is the shape of its links: who is linked to whom. Four basic shapes come back.

```text
    STAR                BUS                      RING              MESH

      PC           PC    PC    PC              PC ---- PC         PC ------ PC
      |            |     |     |               |       |          |  \    / |
PC--center--PC   ==+=====+=====+==             |       |          |    \/   |
      |             a single cable             PC ---- PC         |    /\   |
      PC                shared                                    |  /    \ |
                                                                  PC ------ PC
```

| Topology | Principle | Advantage | Weakness |
|---|---|---|---|
| **Star** | Each machine is linked to a central device | A cut link isolates only one machine | If the center goes down, everything goes down |
| **Bus** | All machines are on the same cable | Little cable | The cable is shared: two simultaneous sends interfere, and a cut breaks the network |
| **Ring** | Each machine is linked to two neighbors, in a loop | A clear order of passage | A cut interrupts the loop, except with a double ring |
| **Mesh** | Several paths between machines | A cut link is bypassed | Many links to install |

A wired home or office network is today built as a **star**: each computer has its cable to the central device, a [switch](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs). The Internet, for its part, looks like a mesh: there are often several paths between two networks.

## The home router

The **box** of an access provider is a single case that holds several roles.

| Role in the box | What it does | Detail |
|---|---|---|
| **Switch** | Links the devices plugged by cable | [Ethernet and switches](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) |
| **Wi-Fi access point** | Links wireless devices to the same network | [Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi) |
| **Router** | Links the home network to the provider's | [Network fundamentals](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) |

In the [common thread](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local), the router is the gateway `192.168.1.1` and the server `203.0.113.10` lies beyond the WAN.

## Pitfalls

| Pitfall | Why it is wrong | The right way to see it |
|---|---|---|
| "A server is a big machine" | It is first of all a program that waits for requests; it can run on a small computer | Talk about the role, then about the machine carrying it |
| "The box is a router, period" | It combines switch, access point and router | Name the role at stake when looking for a failure |
| "LAN means cable" | A home Wi-Fi network is also a LAN | LAN and WAN state the extent, not the medium |
| "Wi-Fi star or wired star, it's the same" | Without a wire, all devices share the same air | See [Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi) |

## Best practices

- Faced with a failure, first identify who is the client and who is the server in the failing exchange.
- Draw your network topology (boxes and lines) before changing a connection.
- Do not expose a server to the Internet without meaning to: a server waits for requests, so it can also receive some from strangers.

## Key Takeaways

| To remember | Detail |
|---|---|
| Client and server | Roles: one asks, the other waits and answers |
| LAN and WAN | Local network versus wide area network |
| Topologies | Star, bus, ring, mesh; current wired networks are stars |
| The box | Switch, Wi-Fi access point and router in one case |
