---
order: 2
---

# VPNs

A **VPN** (*Virtual Private Network*) carries the traffic of a private network across a network you do not control, such as the Internet, by **encrypting** it (making it unreadable to whoever captures it). "Virtual" means no dedicated cable is laid: the link is built by software.

## Encrypted tunnel

A **tunnel** places a packet (a unit of data with its source and destination address) inside another packet. The inner packet, with its private addresses, is encrypted; the outer packet carries the public addresses that let it cross the Internet. This wrapping is called **encapsulation** (see [the layers on an exchange](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip)).

```text
 original packet           [ 10.0.9.2 -> 10.0.2.11 | data ]

 in the tunnel    [ 198.51.100.20 -> 203.0.113.10 | ##### encrypted ##### ]
                    public address      VPN gateway
                    of the router

 out of the tunnel         [ 10.0.9.2 -> 10.0.2.11 | data ]
```

The **VPN gateway** is the machine that opens the envelope on arrival and sends the packet on to the internal network. The public addresses of the example come from the router's [address translation](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat).

| Effect of the tunnel | Consequence |
|---|---|
| Content and internal addresses encrypted | Whoever observes the Internet sees only two public addresses exchanging data |
| Each end proves its identity | A stranger cannot pose as the network |
| The envelope takes up room | The usable [MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation) (maximum packet size) shrinks |

## Remote access or site-to-site

| | **Remote access** | **Site-to-site** |
|---|---|---|
| What is linked | A device and a network | Two networks (two offices) |
| Who carries the tunnel | Software on the device | The gateway of each site |
| Do the computers know? | Yes: you turn the VPN on | No: their packets are handled by the gateway |
| Use | Working from home | Joining distant premises |

```text
remote access:   laptop ====tunnel==== gateway -- company network

site-to-site :   network A -- gateway ====tunnel==== gateway -- network B
```

A remote access also chooses what goes through the tunnel.

| Mode | What goes through the VPN | Consequence |
|---|---|---|
| Full tunnel | All traffic | The Internet also goes out through the gateway: throughput and privacy depend on it |
| Split tunnel (*split tunneling*) | Only the listed networks | The rest goes out directly; the device is connected to both at once |

Technically, this choice translates into [routes](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage): a default route to the tunnel, or routes for the internal networks only.

## IPsec, TLS, WireGuard

Three families are found.

| Family | Principle | Transport | Detail |
|---|---|---|---|
| **IPsec** ([RFC 4301](https://www.rfc-editor.org/rfc/rfc4301)) | Protects IP packets directly | **ESP** (an encrypted packet format), keys negotiated by **IKEv2** ([RFC 7296](https://www.rfc-editor.org/rfc/rfc7296)) on UDP ports 500 and 4500 | An Internet standard, with many settings |
| **VPN over TLS** (for example [OpenVPN](https://openvpn.net/community-docs/)) | Relies on [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), the encryption of the Web | TCP or UDP | Can get through a proxy or address translation ([OpenVPN manual](https://openvpn.net/community-docs/)) |
| **[WireGuard](https://www.wireguard.com/)** | Public keys exchanged in advance, as with SSH | UDP only | Very few settings, built into the Linux kernel (the heart of the system) |

[TCP and UDP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) are the two main Internet transports. [RFC 9484](https://www.rfc-editor.org/rfc/rfc9484) also describes how to carry IP packets in HTTP.

IPsec has two modes.

| IPsec mode | What is protected | Use |
|---|---|---|
| **Transport** | The packet content, not its addressing | Between two machines |
| **Tunnel** | The whole packet, in a new packet | Between two gateways, or a machine and a gateway |

### Reading a WireGuard configuration

Each participant, called a **peer**, has a [key pair](/?c=securite&s=cybersecurite&p=cryptographie-appliquee): a private key kept secret, a public key given to others. The following file configures the laptop; the keys are replaced by names, and it has **not been replayed** (WireGuard requires administrator rights).

```ini
# Settings of the virtual card created on this computer
[Interface]
# secret key of this computer, never to be shared
PrivateKey = <laptop private key>
# address of the computer inside the tunnel
Address = 10.0.9.2/32

# One block per peer: here the VPN gateway
[Peer]
# public key of the gateway: only its holder can decrypt
PublicKey = <gateway public key>
# public address and port to send to (51820: example port)
Endpoint = 203.0.113.10:51820
# networks to send into the tunnel; 0.0.0.0/0 would make a full tunnel
AllowedIPs = 10.0.2.0/24, 10.0.9.1/32
# a small message every 25 s: keeps the router's NAT entry open
PersistentKeepalive = 25
```

`AllowedIPs` serves both directions: when sending, it picks the peer according to the destination; when receiving, it only accepts from a peer the source addresses listed there ([WireGuard overview](https://www.wireguard.com/)). `Address` is read by the `wg-quick` tool, which brings up the virtual card ([wg-quick manual](https://man7.org/linux/man-pages/man8/wg-quick.8.html)).

An [SSH tunnel](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) also encrypts, but for ports chosen one by one.

| | SSH tunnel | VPN |
|---|---|---|
| Scope | One port, or a proxy for one program | Whole networks, for all programs |
| Administrator rights | No | Yes, to create a network card |

## What a VPN does not protect

| Limit | Explanation | Complement |
|---|---|---|
| After the tunnel exit | The gateway decrypts: the rest of the path is no longer covered by the VPN | Use [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats) end to end |
| Whoever runs the gateway | They see where the traffic goes | Choose a trusted operator |
| Infected device | The malicious program goes through the tunnel like the others | Update, control which devices are admitted |
| Rights too broad | Once in, the whole network is within reach | [Filter](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) after the gateway |
| Identity on websites | A site where you have logged in still recognizes the account | A VPN is not anonymity |

A [firewall](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) placed on the path of the tunnel cannot read what it carries: it filters after the gateway.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Two networks with the same block (`192.168.1.0/24` at home and at the office) | The machine no longer knows which way to go | Choose uncommon internal blocks |
| Small requests succeed, large transfers stall | The tunnel MTU is too big | Reduce the MTU of the virtual card |
| Forgetting internal names | Addresses answer, names do not | Specify the internal [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) in the VPN |
| Leaving the access of someone who left active | Their key still opens the door | Remove the peer or account the day they leave |
| Exposing the VPN's administration interface | The gateway is a prime target | Restrict it to the internal network and update it |

## Best practices

- Give each device its own key or account, so you can remove just one.
- Require a second authentication factor when the software allows it.
- Open only the necessary networks to remote access.
- Keep the gateway up to date: it is exposed to the Internet.

## Key Takeaways

| To remember | Detail |
|---|---|
| Principle | An encrypted private packet, wrapped in a public packet |
| Two uses | Remote access (a device) or site-to-site (two networks) |
| Families | IPsec, VPN over TLS, WireGuard |
| Limit | Protection stops at the tunnel exit |
