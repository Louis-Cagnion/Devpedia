---
order: 5
---

# El recorrido de un paquete, ida y vuelta

El cliente `192.168.1.10` pide una página al servidor `203.0.113.10` ([hilo conductor](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local)). Este capítulo sigue el paquete salto a salto y después la respuesta.

## Encapsulado

Un **paquete** IP lleva datos, y viaja a su vez dentro de una **trama** (el mensaje de la red local, con las direcciones MAC, es decir, los números de las tarjetas de red). Añadir así un sobre alrededor del otro es el [encapsulado](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip#el-encapsulado-en-el-hilo-conductor).

```text
[ trama Ethernet [ paquete IP [ segmento TCP [ petición HTTP ] ] ] ]
```

**TCP** es el protocolo de transporte fiable y **HTTP** el de las páginas web.

## Cabecera IP

La **cabecera** es la serie de informaciones colocadas delante de los datos. La de IPv4 ocupa al menos 20 bytes (un **byte** son 8 bits) ([RFC 791](https://www.rfc-editor.org/rfc/rfc791)).

| Campo IPv4 | Función |
|---|---|
| Versión | 4 |
| Longitud de la cabecera | La cabecera puede contener opciones |
| Tipo de servicio | Indicación de prioridad |
| Longitud total | Tamaño del paquete, 65 535 bytes como máximo |
| Identificación, indicadores, posición del fragmento | División de un paquete demasiado grande ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) |
| **TTL** | Tiempo de vida, en número de saltos |
| **Protocolo** | Lo que contienen los datos: 1 ICMP, 6 TCP, 17 UDP ([registro de la IANA](https://www.iana.org/assignments/protocol-numbers/), el organismo que gestiona los números de Internet) |
| Suma de comprobación | Detecta una alteración de la cabecera |
| Dirección de origen | `192.168.1.10` |
| Dirección de destino | `203.0.113.10` |

**ICMP** lleva los [mensajes de servicio](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp) y **UDP** es un transporte sin garantías. La cabecera [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) ocupa 40 bytes: allí el TTL se llama *Hop Limit*, el campo protocolo *Next Header*, y no tiene suma de comprobación ([RFC 8200](https://www.rfc-editor.org/rfc/rfc8200)).

## De enrutador en enrutador

El cliente consulta primero su [tabla de enrutamiento](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage): `203.0.113.10` no está en su red, hay que pasar por la puerta de enlace `192.168.1.1`. Busca la MAC de la puerta de enlace mediante [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins) y luego envía.

En cada **salto** (paso por un enrutador), este hace lo mismo:

| Paso | Acción del enrutador |
|---|---|
| 1 | Recibe la trama dirigida a su MAC y quita el sobre |
| 2 | Lee la dirección IP de destino |
| 3 | Resta 1 al TTL y recalcula la suma de comprobación |
| 4 | Busca la ruta con el prefijo más largo |
| 5 | Construye una **nueva** trama hacia el siguiente salto y la envía |

```text
   red A                     red B                      red C
 cliente -----------> router ------------> enrutador ----------> servidor

 trama 1: MAC cliente -> MAC router
 trama 2: MAC router (lado proveedor) -> MAC enrutador
 trama 3: MAC enrutador -> MAC servidor
```

| Salto | MAC origen a destino | IP origen a destino | TTL (si empieza en 64) |
|---|---|---|---|
| Cliente a router | `...53:10` a `...53:01` | `192.168.1.10` a `203.0.113.10` | 64 |
| Router a enrutador | `...53:02` a `...53:a1` | `198.51.100.20` a `203.0.113.10` | 63 |
| Enrutador a servidor | `...53:a2` a `...53:b1` | `198.51.100.20` a `203.0.113.10` | 62 |

Las **MAC cambian** en cada red. Las **IP se conservan**, salvo aquí en el router, que sustituye la dirección privada por su dirección pública `198.51.100.20`: es la [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat). En Internet hay muchísimos más enrutadores; este esquema conserva uno.

Un enrutador Linux solo hace pasar paquetes entre sus tarjetas si el ajuste [`ip_forward`](https://docs.kernel.org/networking/ip-sysctl.html) está activado.

## TTL

El **TTL** (*Time To Live*, tiempo de vida) es un contador de 8 bits (255 como máximo). Cada enrutador le resta al menos 1; al llegar a 0, el paquete se descarta y el emisor recibe un mensaje «tiempo excedido». Sin él, un error de enrutamiento haría girar un paquete sin fin.

```text
 enrutador A  -->  enrutador B
    ^                |
    +----------------+      bucle: el TTL acaba llegando a 0
```

Linux pone 64 por defecto (ajuste `net.ipv4.ip_default_ttl`). Se puede observar forzando un TTL de 1: responde el primer enrutador.

```bash
# -c 1: un solo envío; -t 1: TTL de 1
ping -c 1 -t 1 203.0.113.10
```

```text
From 192.168.1.1 icmp_seq=1 Time to live exceeded
```

## La respuesta

El servidor responde con un paquete **nuevo**: las direcciones (y los puertos, los números que designan los programas) se invierten.

| Campo | Ida | Vuelta |
|---|---|---|
| IP origen | `198.51.100.20` (tras la NAT) | `203.0.113.10` |
| IP destino | `203.0.113.10` | `198.51.100.20`, y `192.168.1.10` después del router |
| TTL | Cuenta atrás desde el cliente | Cuenta atrás desde el servidor |

La vuelta sigue la tabla de enrutamiento de cada salto, **independientemente** de la ida: los dos caminos pueden ser distintos. El router, que ha memorizado el intercambio, entrega la respuesta al puesto correcto.

Para ver los saltos uno a uno, `tracepath` envía paquetes con un TTL creciente y anota quién responde ([manual](https://man7.org/linux/man-pages/man8/tracepath.8.html)):

```bash
# -n: mostrar direcciones, sin buscar sus nombres
tracepath -n 203.0.113.10
```

```text
 1:  192.168.1.1          1.2ms
 2:  198.51.100.1         8.4ms
 3:  203.0.113.10        12.0ms reached
     Resume: pmtu 1500 hops 3 back 3
```

Salida ilustrativa (direcciones y tiempos inventados). La última línea indica el tamaño máximo en el camino ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) y el número de saltos. Una línea sin respuesta no demuestra una avería: un enrutador puede no devolver nada.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Creer que el cliente conoce la MAC del servidor | No sale de la red del servidor | Mirar la MAC de la puerta de enlace |
| Suponer que la vuelta sigue el mismo camino | Cada salto decide por su cuenta | Diagnosticar los dos sentidos |
| Tomar un número de saltos por una distancia | Un salto puede cruzar un océano o una habitación | Medir el tiempo de respuesta |
| Leer un salto mudo como un corte | El mensaje puede estar filtrado o limitado | Mirar si los saltos siguientes responden |

## Buenas prácticas

- Razonar en dos columnas: lo que cambia en cada salto (MAC, TTL) y lo que se conserva (IP, salvo NAT).
- Antes de un diagnóstico, anotar la dirección de origen que el servidor ve realmente: con una NAT, no es la del puesto.
- No filtrar los mensajes «tiempo excedido»: el diagnóstico del camino depende de ellos.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Por salto | Trama nueva, TTL reducido |
| Direcciones IP | Conservadas, salvo reescritura por NAT |
| TTL | Impide los bucles sin fin |
| Vuelta | Otro paquete, enrutado de forma independiente |
