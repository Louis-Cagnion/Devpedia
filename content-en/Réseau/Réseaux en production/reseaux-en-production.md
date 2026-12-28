---
order: 7
---

# Production networks

A **production** network is the one serving real users, as opposed to the machine you develop on. It has to filter what comes in, link distant places and hold up when requests multiply. This subsection gathers the devices and software that take care of it.

## Diagram of a complete architecture

The server `www.example.test` is no longer a single machine: its public address `203.0.113.10` is held by a **firewall** (a traffic filter), behind which several machines share the work. The home router does [address translation](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) (NAT). The `10.0.x.x` addresses are [private addresses](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#private-and-public-addresses), made up for the example.

```text
 client 192.168.1.10
        |
 home router (NAT), gateway 192.168.1.1
        |
    Internet
        |
 [ outer firewall ]  203.0.113.10, port 443
        |
 DMZ          10.0.1.0/24    10.0.1.10  reverse proxy and load balancer
        |
 [ inner firewall ]
        |
 application  10.0.2.0/24    10.0.2.11 and 10.0.2.12  (port 3000)
        |
 data         10.0.3.0/24    10.0.3.10  database (port 3306)

 administrator -- VPN (encrypted tunnel) --> outer firewall --> internal networks
```

| Element | Its role | Chapter |
|---|---|---|
| Firewall | Let only the expected exchanges through | [Firewalls and segmentation](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) |
| **DMZ** (*demilitarized zone*, buffer zone) | Isolate the machines reachable from the Internet | [Firewalls and segmentation](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation#zones-and-dmz) |
| VPN | Bring in a person or a remote site through an encrypted tunnel | [VPNs](/?c=reseau&s=reseaux-en-production&p=vpn) |
| **Reverse proxy** (intermediary placed in front of the servers) | Receive requests and pick a server | [Proxies, load balancing and CDNs](/?c=reseau&s=reseaux-en-production&p=proxys-repartition-de-charge-et-cdn) |
| **CDN** (network of copy servers, spread around the world) | Serve common files close to the user | [Proxies, load balancing and CDNs](/?c=reseau&s=reseaux-en-production&p=proxys-repartition-de-charge-et-cdn#cdn) |
| Virtual networks | Redo this diagram with containers or at a hosting provider | [Container and cloud networks](/?c=reseau&s=reseaux-en-production&p=reseaux-docker-kubernetes-et-cloud) |

A client request crosses the diagram from top to bottom, and the reply goes back up the same way. The database is never reachable from the Internet.

## In this subsection

| Order | Chapter | The question addressed |
|---|---|---|
| 1 | [Firewalls and segmentation](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) | Who is allowed to talk to whom? |
| 2 | [VPNs](/?c=reseau&s=reseaux-en-production&p=vpn) | How to link distant places over the Internet? |
| 3 | [Proxies, load balancing and CDNs](/?c=reseau&s=reseaux-en-production&p=proxys-repartition-de-charge-et-cdn) | How to hold up when requests multiply? |
| 4 | [Container and cloud networks](/?c=reseau&s=reseaux-en-production&p=reseaux-docker-kubernetes-et-cloud) | What do these notions become in virtual networks? |
