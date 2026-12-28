---
order: 2
---

# IPv6

**IPv6** es la versión 6 del protocolo [IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets). Su dirección tiene 128 bits en lugar de los 32 de [IPv4](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) (un **bit** vale 0 o 1). Se escribe de otra forma, y una máquina puede fabricársela ella sola.

## Por qué

| Versión | Longitud | Número de direcciones posibles |
|---|---|---|
| IPv4 | 32 bits | 2 elevado a 32, unos 4300 millones |
| IPv6 | 128 bits | 2 elevado a 128, unos 3,4 × 10 elevado a 38 |

Con tan pocas direcciones, IPv4 obliga a compartir una entre varias máquinas mediante el [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat). IPv6 permite dar una dirección pública a cada máquina. Su definición es la [RFC 8200](https://www.rfc-editor.org/rfc/rfc8200) (una **RFC** es un documento de referencia de Internet).

## Escribir una dirección

Los 128 bits se escriben en 8 grupos de 4 cifras [hexadecimales](/?c=donnees&s=representation-des-donnees&p=binaire-et-hexadecimal) (base 16: de 0 a 9 y luego de a a f), separados por `:`. Un grupo vale 16 bits.

```text
forma completa :  2001:0db8:0000:0000:0000:0000:0000:0010
forma abreviada:  2001:db8::10
```

| Regla de abreviación ([RFC 5952](https://www.rfc-editor.org/rfc/rfc5952)) | Ejemplo |
|---|---|
| Quitar los ceros iniciales de un grupo | `0db8` pasa a `db8`, `0010` pasa a `10` |
| Sustituir la serie más larga de grupos nulos por `::` | `0000:0000:0000` pasa a `::` |
| Un solo `::` por dirección | Dos `::` dejarían sin saber la longitud de cada serie |
| No usar `::` para un solo grupo nulo | Escribir `0` |
| Letras en minúsculas | `2001:db8::a`, no `2001:DB8::A` |

En la dirección de una página web, los corchetes evitan confundir los `:` de la dirección con el que precede al **puerto** (el número que designa un programa en la máquina): `http://[2001:db8:2::10]:8080/`.

## Prefijo y tipos de direcciones

Como en IPv4, `/64` indica cuántos bits de la izquierda designan la red. En una red local, la regla es `/64`: los 64 bits restantes, el **identificador de interfaz**, designan la tarjeta de red dentro de esa red ([RFC 4291](https://www.rfc-editor.org/rfc/rfc4291)).

```text
2001:db8:1:1  :  0000:0000:0000:0010
|__________|     |_________________|
 prefijo (64)    identificador de interfaz (64)
```

| Tipo | Prefijo | Alcance | Ejemplo |
|---|---|---|---|
| **Unicast global** (*unicast*: un solo destinatario) | `2000::/3` actualmente | Todo Internet | `2a00:...` en un proveedor |
| **Enlace local** | `fe80::/10` | Solo la red local | `fe80::200:5eff:fe00:5310` |
| **Local único** (el equivalente de las direcciones privadas, [RFC 4193](https://www.rfc-editor.org/rfc/rfc4193)) | `fc00::/7`, en la práctica `fd...` | Las redes de una organización | `fd12:3456:789a::1` |
| **Multidifusión** (*multicast*: un grupo) | `ff00::/8` | Las máquinas inscritas | `ff02::1` (todas las máquinas de la red local) |
| **Bucle local** | `::1/128` | La propia máquina | `::1` |
| **No especificada** | `::/128` | «Todavía sin dirección» | `::` |
| **Documentación** ([RFC 3849](https://www.rfc-editor.org/rfc/rfc3849)) | `2001:db8::/32` | Solo ejemplos | `2001:db8:2::10` |

IPv6 **no tiene difusión** (un envío a todos): la multidifusión la sustituye.

Por eso una tarjeta de red suele llevar varias direcciones a la vez: al menos una de enlace local y una o varias globales.

## Obtener la dirección

| Método | Cómo | Referencia |
|---|---|---|
| **SLAAC** (*Stateless Address Autoconfiguration*, autoconfiguración sin estado) | Un router anuncia el prefijo de la red; la máquina añade ella misma el identificador de interfaz | [RFC 4862](https://www.rfc-editor.org/rfc/rfc4862) |
| **[DHCPv6](/?c=reseau&s=services-reseau&p=dhcp)** | Un servidor asigna la dirección u otros ajustes | [RFC 9915](https://www.rfc-editor.org/rfc/rfc9915) |
| **Manual** | La introduce el administrador | |

```text
1. la máquina se fabrica una dirección de enlace local fe80::...
2. comprueba que ningún vecino la use
3. pregunta: « ¿hay un router? »
4. el router anuncia el prefijo 2001:db8:1:1::/64
5. la máquina compone 2001:db8:1:1:<su identificador>
```

Estos mensajes son los del [descubrimiento de vecinos](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins#el-descubrimiento-de-vecinos-ndp). Un router puede indicar en ellos que hay que pasar por DHCPv6.

Un identificador de interfaz derivado de la dirección de la tarjeta permitiría reconocer una máquina de una red a otra. Las **direcciones temporales** ([RFC 8981](https://www.rfc-editor.org/rfc/rfc8981)) usan un identificador aleatorio, que se sustituye al cabo de unas horas o días, para las conexiones que inicia la máquina.

```bash
# -6: mostrar solo las direcciones IPv6; -br: vista breve
ip -6 -br address

# Probar la propia pila IPv6 con el bucle local; -c 1: un solo envío
ping -c 1 ::1
```

```text
PING ::1 (::1) 56 data bytes
64 bytes from ::1: icmp_seq=1 ttl=64 time=0.028 ms
```

`ping` envía una petición de respuesta, que se detalla en [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp).

## IPv4 e IPv6 lado a lado

| Criterio | IPv4 | IPv6 |
|---|---|---|
| Longitud de la dirección | 32 bits | 128 bits |
| Cabecera (la información delante de los datos) | 20 bytes como mínimo (un **byte** vale 8 bits) | 40 bytes, tamaño fijo |
| Suma de control de la cabecera (valor que detecta una alteración) | Sí | No |
| Encontrar la tarjeta de un vecino | [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins) | Descubrimiento de vecinos (NDP) |
| Difusión | Sí | No, multidifusión |
| Fragmentación de un paquete demasiado grande | Por el origen o un router | Solo por el origen ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) |

Las dos versiones no se hablan directamente. Por eso la mayoría de las redes las hacen funcionar a la vez: es la **doble pila** (*dual stack*).

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Creer que una dirección `fe80::` funciona en todas partes | Solo vale en su red local, y varias tarjetas pueden llevarla | Indicar la tarjeta: `fe80::1%eth0` |
| Bloquear todo el tráfico ICMPv6 | Cesa el descubrimiento de vecinos y routers | Filtrar por tipo ([ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#filtrar-icmp)) |
| Olvidar las reglas de cortafuegos IPv6 | Un cortafuegos que solo filtra IPv4 deja abierta la puerta IPv6 | Escribir las reglas para las dos versiones |
| Contar con el NAT para proteger las máquinas | En IPv6 suelen tener dirección pública | Filtrar en el router |

## Buenas prácticas

- Usar la escritura abreviada en minúsculas en los archivos y registros.
- Prever un `/64` por red local: la autoconfiguración sin estado depende de ello en Ethernet.
- Probar un servicio en IPv4 **y** en IPv6.
- Usar `2001:db8::/32` en los ejemplos.

## Lo que hay que recordar

| Para recordar | Detalle |
|---|---|
| Dirección | 128 bits, 8 grupos hexadecimales, `::` una sola vez |
| Red local | Prefijo `/64` |
| Enlace local | `fe80::/10`, siempre presente |
| Obtención | SLAAC, DHCPv6 o a mano |
| Coexistencia | Doble pila con IPv4 |
