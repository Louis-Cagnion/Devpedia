---
order: 2
---

# From disk to signal

You send a file. It is saved on a disk, and it arrives on another machine through a cable or over radio waves. Between the two, **nothing material leaves the disk**: only information is read, copied then turned into a signal. This chapter follows that path. It assumes you know the [bit, byte and RAM](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage) (a bit is 0 or 1, a byte gathers 8 bits, RAM is the working memory).

```text
disk  -->  controller  -->  RAM  -->  network card  -->  medium  -->  network card
(state)    (reads 0/1)      (bytes)   (modulates)        (signal)     (demodulates)
```

## What is read on the disk

A disk keeps bits in a great many tiny cells. Each one is in a **state**, and it is that state that is read.

| Disk | How a bit is kept | Simple model |
|---|---|---|
| **SSD** (chip-based disk, no moving part) | A cell holds or not an **electric charge** (a small trapped amount of electricity) | Charged or not = 0 or 1 |
| **Hard disk** (spinning platters) | A small area is **magnetized** in one direction or the other | One direction or the other = 0 or 1 |

This is a simplified model: real disks use more elaborate encodings. The idea remains exact: **a state is read, nothing is taken away**. The SSD charges and the hard disk magnetization stay in place; the file is still there after sending.

The disk **controller** is the circuit that reads these cells and translates them into a sequence of 0s and 1s.

## From bit to byte

Eight bits form a **byte**. A simple character fits in one byte, thanks to a table that associates a number with each character: [ASCII](/?c=donnees&s=representation-des-donnees&p=encodage-des-textes). The letter `a` is worth 97 there, written `01100001` in [binary](/?c=donnees&s=representation-des-donnees&p=binaire-et-hexadecimal) (the writing of numbers with 0s and 1s only).

| Position (weight) | 128 | 64 | 32 | 16 | 8 | 4 | 2 | 1 |
|---|---|---|---|---|---|---|---|---|
| Bit | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 1 |
| Counted | | 64 | 32 | | | | | 1 |

The weights of the bits set to 1 are added: 64 + 32 + 1 = **97**. The file containing the text `a` therefore contains the byte `01100001`.

## From RAM to network card

The program that sends does not transmit directly from the disk. The bytes first go through **RAM**, the working memory of the processor.

| Step | Who acts | What happens |
|---|---|---|
| 1. Reading | The disk controller | Reads the cells and produces bytes |
| 2. Loading into memory | The [operating system](/?c=infrastructure-devops&s=systemes-d-exploitation&p=systemes-d-exploitation) (the software managing the machine) | Stores these bytes in RAM |
| 3. Handover | The operating system | Entrusts the bytes to the network card |
| 4. Emission | The **network card** (the component linking the machine to the network) | Turns bits into a signal |

The bytes are cut into pieces before leaving, each accompanied by an address: see [frames](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs).

## Modulation and demodulation

A bit is not an object: to carry it, you must **vary something** that the receiver can measure. Varying a signal to write bits into it is called **modulation**; recovering the bits from the received signal is called **demodulation**.

A radio **wave** is a vibration that propagates, with an **amplitude** (its height, thus its strength) and a **phase** (where it is in its cycle, that is, whether it starts by going up or going down).

Simplified version, with amplitude only:

| Bit to send | What the transmitter produces | What the receiver measures |
|---|---|---|
| `1` | A high-amplitude wave | Strong amplitude: it notes `1` |
| `0` | A low-amplitude wave | Weak amplitude: it notes `0` |

```text
bits :        1          0          1          1
signal :   /\/\/\     ~~~~~~     /\/\/\     /\/\/\
          (strong)    (weak)    (strong)   (strong)
```

Wi-Fi does better: it varies **amplitude and phase** at the same time. Each distinct state of the signal, called a **symbol**, then carries several bits. This technique is **QAM** (*Quadrature Amplitude Modulation*).

| Symbol (fictional four-state example) | Amplitude | Phase | Bits carried |
|---|---|---|---|
| A | weak | goes up first | `00` |
| B | weak | goes down first | `01` |
| C | strong | goes up first | `10` |
| D | strong | goes down first | `11` |

Four distinct symbols, hence 2 bits per symbol instead of one. With more states, even more bits are carried at once, but the states look more alike and get confused more easily in the presence of noise. The real Wi-Fi settings are not those of this table.

The same network card modulates when sending and demodulates when receiving. That is the origin of the word **modem**: *modulator-demodulator*.

## Cable, fiber, air

The medium changes, not the idea: a transmitter varies something, a receiver measures it.

| Medium | What varies | Remark |
|---|---|---|
| Copper cable (Ethernet) | **Voltages** (the electric potential difference, measured in volts) | Voltage levels encode the bits |
| **Optical fiber** (a very thin glass wire) | **Light** | Insensitive to electrical noise |
| Air (Wi-Fi) | A **radio wave** | Goes through walls, can be picked up at a distance |

| Criterion | Ethernet (cable) | Wi-Fi (waves) |
|---|---|---|
| Stability | More stable: no interference from other devices, no sharing of the air | Varies with distance, walls, neighbors |
| Range beyond the walls | That of the cable | The waves leave the home |
| Interception | You need access to the cable or to a device on the network | Being within range is enough; encryption protects the content |

The detail is in [Ethernet](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) and [Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi).

## Limits and physically sending the disk

| Limit | What happens | Fix |
|---|---|---|
| **Volume versus throughput** | A large volume takes hours | Compute the duration before starting |
| **Volatile RAM** (it is erased without power) | A cut during transfer loses the data in memory | Resume the transfer, check the received file |
| **Noise** (interference that scrambles the signal) | Some bits are misread | **Protocols** (exchange rules) detect the error and can resend |
| **Interception** | Waves can be picked up | **Encrypt** the data (make it unreadable without the key) |

**Throughput** is the quantity of bits transmitted per second. One Mbit/s is one million bits per second, one Gbit/s a billion. A byte is 8 bits, and 1 GB is a billion bytes. Here is the best-case duration, with nothing lost, for 500 GB:

| Throughput | Calculation | Approximate duration |
|---|---|---|
| 100 Mbit/s | 500 × 8 = 4,000 billion bits, divided by 100 million | about 11 hours |
| 1 Gbit/s | the same bits divided by 1 billion | about 1 hour 7 minutes |

For an enormous volume, the alternative is to **send the disk itself** by mail or to carry it: the travel time no longer depends on the line's throughput. In exchange, the disk must be protected (encryption, packaging) against loss and theft.

## Pitfalls

| Pitfall | Reality | The right way to say it |
|---|---|---|
| "The radio wave is slower than the cable's electrical signal" | Both propagate at a speed close to that of light | It is the **stable throughput** that differs, not the propagation speed |
| "The direction of the charge encodes the bit" | We talk about the **state** of the cell (charged or not), not a direction | Say "state of the charge" |
| "The cable encodes bits with intensities" | On an Ethernet cable, they are **voltages** | Say "voltage levels" |
| "Sending a file removes it from the disk" | Only its state is read and copied | The original stays as long as it is not deleted |

## Best practices

- Before a large send, divide the volume in bits by the throughput to estimate the duration.
- Prefer the cable for long and heavy transfers.
- Compare the received file with the original (size or fingerprint, a value computed from the content, for example with [`sha256sum`](https://man7.org/linux/man-pages/man1/sha256sum.1.html)) when integrity matters.

## Key Takeaways

| To remember | Detail |
|---|---|
| Reading is not moving | The disk keeps its cells; their state is copied |
| Byte | 8 bits; `a` = 97 = `01100001` |
| Path | Disk, controller, RAM, network card, medium |
| Modulating | Varying a signal; demodulating, measuring it |
| Medium | Voltage, light or wave: same principle |
| Alternative | Send the disk when the volume is enormous |
