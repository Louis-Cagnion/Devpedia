---
order: 4
---

# Wi-Fi

**Wi-Fi** links devices to a local network through radio waves, without a cable. It follows the [IEEE 802.11](https://standards.ieee.org/ieee/802.11/7028/) standards (IEEE: an engineers' association that standardizes). This chapter follows [Ethernet](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs): the same MAC addresses (the number of a network card), but a shared medium open to all those within range.

## Access point and network name

An **access point** is the device that sends and receives the waves and links wireless devices to the rest of the network. In a home, it is built into the home router.

```text
  phone      )))        (((
                  access point ------ cable ------ rest of the network
  laptop     )))        (((
```

| Term | Meaning |
|---|---|
| **SSID** (*Service Set Identifier*) | The network name, the one you pick in the list |
| **BSSID** (*Basic Service Set Identifier*) | The MAC address of the access point |
| **Beacon** | Message the access point sends regularly to announce its name and security |
| **Association** | The step in which a device asks to join the network and receives agreement |

The path of a device that connects, according to [RFC 8110](https://www.rfc-editor.org/rfc/rfc8110) (an Internet reference document):

| Step | What happens |
|---|---|
| 1. Discover | The device hears the beacons, or sends a search request |
| 2. Authenticate | A preliminary exchange, most often empty |
| 3. Associate | The device asks for access, the access point answers |
| 4. Exchange keys | On a protected network, a four-message exchange proves that the secret is known and creates the encryption keys |

## Sharing the air

All devices of a Wi-Fi network, access point included, **share the same air**. If two send at the same time, their signals mix: this is a **collision**. Wi-Fi is **half-duplex**: you send or receive, not both at once.

Since a radio transmitter cannot detect the collision while it transmits, Wi-Fi tries to avoid it. The method is called **CSMA/CA** (*Carrier Sense Multiple Access with Collision Avoidance*).

```text
channel busy?   --yes-->  wait
      |
      no
      v
wait a short fixed delay, then a randomly drawn delay
      |
      v
send  -->  the recipient sends back an acknowledgment  -->  none? start again
```

| Word | Meaning |
|---|---|
| **Listen before talking** | Check that the channel is free |
| **Random delay** | Avoids two devices that were waiting restarting at the same instant |
| **Acknowledgment** | Short message from the recipient saying "received" |
| **Channel** | The slice of radio frequencies used by the network |

[RFC 8325](https://www.rfc-editor.org/rfc/rfc8325) describes this mechanism. Messages sent to **several** devices at once (broadcast, or **multicast** to a group) have no acknowledgment: they get lost more easily, and often leave at the slowest rate ([RFC 9119](https://www.rfc-editor.org/rfc/rfc9119) details it).

The **throughput** (bits transmitted per second) also varies with the distance to the access point: a distant link uses a more robust but slower encoding, which occupies the air longer and slows everyone down.

## Encryption

**Encrypting** means transforming data so that only whoever holds the key can read it. Over the air, it is indispensable: anyone within range receives the signal.

| Mode | Protection over the air | Remark |
|---|---|---|
| **Open** | None | Content not otherwise encrypted is readable by neighbors |
| **Enhanced Open** (or **OWE**) | Encryption without a password | Does not check the identity of the access point |
| **WPA2** | Encryption with a shared secret | Previous generation |
| **WPA3** | Reinforced encryption, better protected against password guessing | Choose it when devices allow it |

**WPA** (*Wi-Fi Protected Access*) designates the protection standards certified by the [Wi-Fi Alliance](https://www.wi-fi.org/security), the association that certifies Wi-Fi hardware.

> **Warning:** a password displayed at a café counter does not protect your exchanges from other customers. With WPA2, with a secret known to all, an observer who captures a device's key exchange can compute its keys ([RFC 8110](https://www.rfc-editor.org/rfc/rfc8110)). WPA3 prevents this passive listening, but not a fake access point created with the same name and password.

Wi-Fi encryption only protects **the radio portion**, from the device to the access point. Beyond it, data goes back onto the cable and the Internet: only end-to-end encryption such as HTTPS (the encrypted web) protects it up to the server.

## Ethernet or Wi-Fi

| Criterion | Ethernet (cable) | Wi-Fi |
|---|---|---|
| Medium | One cable per device to the switch | The air, shared by all |
| Stability | Regular | Depends on distance, walls, neighbors |
| Mobility | None | Total within range |
| Who can listen | Whoever accesses the cable or a device on the network | Whoever is within range of the waves |
| Simultaneous access | Each socket sends when it wants | Everyone waits their turn |

Both have signals propagating at a speed close to that of light: the difference comes from throughput and regularity, not from a "slower" wave ([from disk to signal](/?c=reseau&s=bases-et-reseau-local&p=du-disque-au-signal)).

Wi-Fi frames have their own format. The access point copies the content of a radio frame into an Ethernet frame, and vice versa, which brings wired and wireless devices together in the same local network.

## Pitfalls

| Pitfall | Why | Best practice |
|---|---|---|
| Believing you are safe because there is a password | A widely shared secret protects little | Use HTTPS, and a [VPN](/?c=reseau&s=reseaux-en-production&p=vpn) (an encrypted tunnel) on a public network |
| Believing hiding the SSID protects | The SSID serves to designate the network, it is not a secret | Protect with encryption, not with the secrecy of the name |
| Blaming all slowness on the Internet | Wi-Fi itself can be the bottleneck | Compare with a cable |
| Connecting to a network with a known name without checking | Anyone can create an access point with the same name | Do not ignore the browser's warnings about the [certificate](/?c=securite&s=cybersecurite&p=cryptographie-appliquee) (a site's identity card) |

## Best practices

- Choose WPA3, otherwise WPA2, with a long password specific to this network.
- Change the box's default password and keep it up to date.
- Place the access point at the center of the home, away from obstacles.
- Wire the fixed computers that transfer a lot.

## Key Takeaways

| To remember | Detail |
|---|---|
| Access point, SSID | Links wireless to the network; the name picked in the list |
| Shared air | Half-duplex, CSMA/CA, acknowledgments |
| Encryption | WPA3 preferably; it stops at the access point |
| Cable versus waves | The cable is more regular and less exposed |
