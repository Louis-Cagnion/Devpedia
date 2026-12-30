---
order: 5
---

# Difusión y multidifusión

La mayoría de los intercambios van de una máquina a otra. Algunos se dirigen a varias a la vez: buscar un servidor [DHCP](/?c=reseau&s=services-reseau&p=dhcp) (el que reparte las direcciones), encontrar una impresora, enviar el mismo vídeo a una sala.

## Uno, todos, un grupo

| Modo | Destinatarios | Ejemplo |
|---|---|---|
| **Unidifusión** (*unicast*) | Una máquina | Cargar una página |
| **Difusión** (*broadcast*) | Todas las máquinas de la red local | [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins), que busca el número de una tarjeta de red |
| **Multidifusión** (*multicast*) | Las máquinas inscritas en un **grupo** | Descubrimiento de servicios |

```text
unidifusión     A ----> C
difusión        A ----> B, C, D, E          (toda la red local)
multidifusión   A ----> C, E                (solo las inscritas en el grupo)
```

## Difusión IPv4

| Dirección | Nombre | Alcance |
|---|---|---|
| `255.255.255.255` | Difusión **limitada** | La red local; un enrutador nunca la transmite ([RFC 919](https://www.rfc-editor.org/rfc/rfc919), un documento de referencia de Internet) |
| `192.168.1.255` | Difusión **dirigida** a la red `192.168.1.0/24` | La última dirección de la [subred](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr) |

Por defecto, los enrutadores no deben retransmitir una difusión dirigida llegada de lejos ([RFC 2644](https://www.rfc-editor.org/rfc/rfc2644)): servía para ahogar a una víctima bajo las respuestas de toda una red.

En la tarjeta de red, la difusión apunta a la dirección MAC (el número de la tarjeta) `ff:ff:ff:ff:ff:ff`. Cada máquina de la red local la recibe y debe tratarla.

Un programa debe pedir expresamente el derecho a difundir. Sin eso, el sistema lo rechaza:

```python
import socket                          # acceso a la red desde Python

# un socket es el punto de entrada de un programa a la red
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)   # SOCK_DGRAM: UDP
try:
    s.sendto(b"a todos", ("255.255.255.255", 50007))   # mensaje y (dirección, puerto)
except PermissionError as error:
    print("rechazado:", error.strerror)
```

```text
rechazado: Permission denied
```

La autorización se pide con la opción `SO_BROADCAST` del [socket](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets). Esta salvaguarda evita regar toda una red por error.

## Multidifusión e IGMP

Los grupos IPv4 ocupan el bloque `224.0.0.0/4`, de `224.0.0.0` a `239.255.255.255` ([RFC 1112](https://www.rfc-editor.org/rfc/rfc1112)). Una dirección de grupo nunca es la de una máquina.

| Dirección o bloque | Uso |
|---|---|
| `224.0.0.0/24` | Control de la red local, nunca retransmitido por un enrutador ([RFC 5771](https://www.rfc-editor.org/rfc/rfc5771)) |
| `224.0.0.1` | Todas las máquinas de la red local |
| `224.0.0.251` | [Descubrimiento por mDNS](/?c=reseau&s=services-reseau&p=decouverte-de-services) |
| `239.0.0.0/8` | Uso interno de una organización ([RFC 2365](https://www.rfc-editor.org/rfc/rfc2365)) |

**IGMP** (*Internet Group Management Protocol*, [RFC 9776](https://www.rfc-editor.org/rfc/rfc9776) para su versión 3) sirve para decir a los enrutadores qué grupos interesan a las máquinas de una red.

```text
máquina    --- «me uno al grupo 239.255.0.1» ---->  enrutador
enrutador  --- «¿quién sigue escuchando qué?» --->  red local
máquina    --- «abandono el grupo» -------------->  enrutador
```

Entre varias redes, los enrutadores necesitan un protocolo más para encaminar los grupos, por ejemplo **PIM** ([RFC 7761](https://www.rfc-editor.org/rfc/rfc7761)).

Un conmutador (el aparato que une los cables) puede escuchar IGMP para enviar un grupo solo a las tomas interesadas: es el **IGMP snooping** ([RFC 4541](https://www.rfc-editor.org/rfc/rfc4541)). Sin él, suele tratar la multidifusión como una difusión.

Prueba reproducible en una sola máquina, por la interfaz local `127.0.0.1`, sin permisos especiales:

```python
import socket

GRUPO = "239.255.0.1"   # dirección de grupo elegida en el bloque 239.0.0.0/8
PUERTO = 50007

receptor = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)   # SOCK_DGRAM: UDP
receptor.bind((GRUPO, PUERTO))                                # escucha el grupo
# inscripción al grupo en la interfaz local 127.0.0.1
# inet_aton: dirección escrita en texto -> sus 4 bytes
peticion = socket.inet_aton(GRUPO) + socket.inet_aton("127.0.0.1")
receptor.setsockopt(socket.IPPROTO_IP, socket.IP_ADD_MEMBERSHIP, peticion)
receptor.settimeout(2)                                        # esperar solo 2 s

emisor = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
emisor.setsockopt(
    socket.IPPROTO_IP,
    socket.IP_MULTICAST_IF,              # por qué interfaz enviar
    socket.inet_aton("127.0.0.1"),
)
emisor.sendto(b"hola grupo", (GRUPO, PUERTO))

datos, (direccion, _) = receptor.recvfrom(100)    # 100 bytes como máximo
print(direccion, datos.decode())                  # decode: bytes -> texto
```

```text
127.0.0.1 hola grupo
```

Los grupos de una interfaz se leen con `ip maddr` (extracto para la interfaz local `lo`):

```bash
# maddr: direcciones de multidifusión; dev lo: solo la interfaz local
ip maddr show dev lo
```

```text
1:  lo
    inet  224.0.0.1
    inet6 ff02::1
```

## IPv6 sin difusión

[IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) (la versión 6 de IP) **no tiene difusión**: la sustituyen los grupos. Todos empiezan por `ff`.

| Grupo | Miembros ([RFC 4291](https://www.rfc-editor.org/rfc/rfc4291)) |
|---|---|
| `ff02::1` | Todas las máquinas de la red local |
| `ff02::2` | Todos los enrutadores de la red local |
| `ff02::1:ffXX:XXXX` | El grupo calculado para buscar a un vecino ([NDP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins#el-descubrimiento-de-vecinos-ndp)) |

| | IPv4 | IPv6 |
|---|---|---|
| Difusión | Sí | No |
| Inscripción en los grupos | IGMP | **MLD** (*Multicast Listener Discovery*, [RFC 9777](https://www.rfc-editor.org/rfc/rfc9777)) |

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Esperar que una difusión atraviese un enrutador | Se queda en su red local | Usar un relé (como en DHCP) o una dirección concreta |
| Esperar que un mensaje de grupo llegue siempre | Suele viajar por UDP, sin acuse de recibo | Prever la pérdida y la repetición |
| Multidifundir mucho en wifi | Estos mensajes suelen salir a la velocidad más baja ([wifi](/?c=reseau&s=bases-et-reseau-local&p=wifi)) | Limitar el volumen |
| Olvidar la interfaz al inscribirse | El sistema elige otra | Indicarla cuando la máquina tiene varias |

## Buenas prácticas

- Preferir un grupo a la difusión: no se molesta a las máquinas a las que no concierne.
- Elegir un grupo privado en `239.0.0.0/8`.
- Separar las redes con [VLAN](/?c=reseau&s=bases-et-reseau-local&p=vlan) para limitar el alcance de las difusiones.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Tres modos | Uno, todos, un grupo |
| Alcance | La difusión se queda en la red local |
| Grupos IPv4 | `224.0.0.0/4`, inscripción con IGMP |
| IPv6 | Sin difusión: grupos y MLD |
