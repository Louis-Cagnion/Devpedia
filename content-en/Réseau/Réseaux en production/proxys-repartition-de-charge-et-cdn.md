---
order: 3
---

# Proxies, load balancing and CDNs

When requests multiply, a single machine is no longer enough. **Intermediaries** are then placed between clients and servers: programs that receive requests and pass them on. This chapter places them relative to each other; the details are in the linked chapters.

## Forward or reverse

A **proxy** speaks on behalf of someone else. The difference between its two forms is the side it represents; [forward proxy vs. reverse proxy](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit#forward-proxy-vs-reverse-proxy) details them with their diagrams.

```text
 forward proxy:  computers --> [ proxy ] ---> Internet ---> site
 reverse proxy:  clients ----> Internet ----> [ proxy ] --> site servers
```

| | Forward proxy | Reverse proxy |
|---|---|---|
| Speaks for | The clients | The servers |
| Chosen by | The organization of the computers | The site's team |
| The client knows | Yes, it is configured to use it | No, it believes it is talking to the site |

One form of forward proxy is **SOCKS** ([RFC 1928](https://www.rfc-editor.org/rfc/rfc1928)): the client asks it to open a connection to the destination of its choice, and the proxy relays the bytes without interpreting them. This is what [`ssh -D`](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#the-three-forms-of-forwarding) offers.

A proxy cuts the connection in two: the server sees the proxy's address and not the client's, unless the proxy passes it on ([this trap](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit#the-trap-of-the-address-seen-behind-a-proxy)).

## Balancing

A **load balancer** is the reverse proxy that chooses, for each request, one of several identical servers. The strategies (round robin, least connections) are explained in [load balancing](/?c=infrastructure-devops&s=conception-a-grande-echelle&p=autoscaling-et-repartition-de-charge#the-load-balancer).

```text
                          +--> 10.0.2.11:3000
 client --> balancer -----+
            10.0.1.10     +--> 10.0.2.12:3000
```

It can decide at two levels.

| Level | What it reads | What it can do | Example |
|---|---|---|---|
| **Transport** (called "layer 4") | Addresses and [ports](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) | Relay any TCP or UDP exchange | [nginx `stream` module](https://nginx.org/en/docs/stream/ngx_stream_proxy_module.html) |
| **Application** (called "layer 7") | The [HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) request (the Web protocol): path, headers | Send `/api` to one group and `/images` to another | [Reverse proxy](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit#an-example-with-nginx) |

The layer numbers are those of the [OSI model](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip), a split of the network into seven levels. An application that keeps a visitor's data in memory has a problem as soon as the visitor changes server: see [session tokens](/?c=securite&s=sessions-et-tokens&p=jwt-et-tokens).

## Health checks

A **health check** tests each server so as to stop sending requests to one that is down.

| Type | How the failure is detected | Example |
|---|---|---|
| **Passive** | Real requests that fail | nginx: `max_fails` (1 failure by default) over `fail_timeout` (10 s by default) sets the server aside for the same duration |
| **Active** | A test request sent regularly | Depends on the software; in nginx, reserved for the paid offering |

The nginx values come from the documentation of the [`upstream` module](https://nginx.org/en/docs/http/ngx_http_upstream_module.html).

This program shows the principle with three "servers" on your machine (`127.0.0.1`), one of them down. It is not a load balancer: it only displays the port that would be chosen. A [socket](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) is the door through which a program communicates on the network.

```python
import socket                                    # network connections

# three application servers: (address, port); here the machine itself
servers = [("127.0.0.1", 8491), ("127.0.0.1", 8492), ("127.0.0.1", 8493)]


def is_healthy(server):
    """
    @brief Tests whether a TCP connection opens in less than one second.

    @param server pair (address, port)

    @returns True if the connection opens, False otherwise
    """
    try:
        # open the connection then close it immediately (with block)
        with socket.create_connection(server, timeout=1):
            return True
    except OSError:                              # refusal, silence, network unreachable
        return False


# 8491 and 8493 are listening (servers up); nothing listens on 8492 (server down)
listeners = [socket.create_server(servers[0]), socket.create_server(servers[2])]
healthy = [s for s in servers if is_healthy(s)]
print("healthy:", [port for _, port in healthy])
for number in range(1, 5):                       # four requests to distribute
    # % is the remainder of the division: walk the healthy servers in turn
    _, port = healthy[(number - 1) % len(healthy)]
    print(f"request {number} -> port {port}")
listeners[0].close()                             # server 8491 goes down in turn
print("healthy:", [port for host, port in servers if is_healthy((host, port))])
listeners[1].close()                             # end of the test
```

```text
healthy: [8491, 8493]
request 1 -> port 8491
request 2 -> port 8493
request 3 -> port 8491
request 4 -> port 8493
healthy: [8493]
```

An open port proves that the program accepts connections, not that it answers correctly. A finer check requests a dedicated page (often `/health`) that also checks what the application depends on.

## CDN

A **CDN** (*Content Delivery Network*) keeps copies of files on servers spread around the world, to serve them close to each visitor. The principle is detailed in [CDN and adaptive streaming](/?c=infrastructure-devops&s=conception-a-grande-echelle&p=cdn-et-diffusion-adaptative#the-cdn-copies-of-the-content-spread-around-the-world).

```text
 visitor --> nearby CDN node --(only if the copy is missing)--> balancer --> servers
```

| Intermediary | Where it sits | What it brings |
|---|---|---|
| Reverse proxy | In front of the site's servers | A single entry point, encryption, a cache |
| Load balancer | Same place | Sharing requests and setting failures aside |
| CDN | Close to visitors | Shorter distances and fewer requests to the origin |

The **origin server** is the one holding the reference version. The lifetime of a copy is set by the response's [cache headers](/?c=infrastructure-devops&s=serveurs-web&p=codes-de-statut-et-en-tetes-de-controle).

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| A single load balancer | Its failure stops everything | Plan at least two |
| Too demanding a health check | A slow dependency sets all servers aside at once | Test what the server can fix by being removed |
| Caching a personalized page | A visitor gets someone else's page | Only cache common content |
| Believing the origin is hidden behind a CDN | If its address is known, it can be contacted directly | At the origin, accept only the [CDN addresses](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) |

## Best practices

- Make servers interchangeable, with no session data in local memory.
- Remove a server from the balancer before updating it, then put it back.
- Pass the client's address in a header, and only trust it when it comes from the proxy.
- Regularly check that a simulated failure is indeed detected.

## Key Takeaways

| To remember | Detail |
|---|---|
| Forward or reverse | Represents the clients, or the servers |
| Balancing | At transport level (ports) or application level (requests) |
| Health | Passive (real failures) or active (regular tests) |
| CDN | Copies close to visitors, for common content |
