---
order: 6
---

# ICMP, los mensajes de servicio

[IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets) no garantiza nada, pero puede avisar. **ICMP** (*Internet Control Message Protocol*, protocolo de mensajes de control) transporta esos avisos y las peticiones de prueba ([RFC 792](https://www.rfc-editor.org/rfc/rfc792), documento de referencia de Internet).

Un mensaje ICMP viaja **dentro de un paquete IP** y lleva un **tipo** (la familia) y un **código** (el detalle).

```text
[ cabecera IP (protocolo 1) ][ tipo | código | suma de control | datos ]
```

| Tipo ICMPv4 | Nombre | Significado |
|---|---|---|
| 8 | Petición de eco (*echo request*) | «¿Estás ahí?» |
| 0 | Respuesta de eco (*echo reply*) | «Sí» |
| 3 | Destino inalcanzable | No se ha podido entregar el paquete |
| 5 | Redirección | «Mejor pasa por este router» |
| 11 | Tiempo excedido | El TTL ha llegado a 0 |

Un **router** es un aparato que conecta redes; el **TTL** es el contador de [saltos restantes](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#ttl) de un paquete.

## Eco

El comando `ping` envía una petición de eco y mide el tiempo de la respuesta.

```bash
# -c 1: un solo envío; 127.0.0.1: el bucle local, la propia máquina
ping -c 1 127.0.0.1
```

```text
PING 127.0.0.1 (127.0.0.1) 56(84) bytes of data.
64 bytes from 127.0.0.1: icmp_seq=1 ttl=64 time=0.039 ms

--- 127.0.0.1 ping statistics ---
1 packets transmitted, 1 received, 0% packet loss, time 0ms
rtt min/avg/max/mdev = 0.039/0.039/0.039/0.000 ms
```

| Trozo | Significado |
|---|---|
| `56(84)` | 56 bytes de datos (un **byte** vale 8 bits), 84 con las cabeceras ICMP (8) e IP (20) |
| `icmp_seq=1` | Número del envío, para detectar una pérdida |
| `ttl=64` | TTL que queda en la respuesta recibida |
| `time=0.039 ms` | Ida y vuelta, en milisegundos |
| `0% packet loss` | Proporción de peticiones sin respuesta |
| `rtt` | *Round-Trip Time*, tiempo de ida y vuelta: mínimo, media, máximo y dispersión |

Una respuesta demuestra que la máquina es accesible. La falta de respuesta no demuestra lo contrario: un ajuste o un cortafuegos (filtro del tráfico) puede ignorar las peticiones.

## Destino inalcanzable

El tipo 3 precisa el porqué con su código.

| Código | Significado | Quién suele enviarlo |
|---|---|---|
| 0 | Red inalcanzable | Un router sin ruta hacia esa red |
| 1 | Host inalcanzable | El último router, que no obtiene respuesta de la máquina |
| 2 | Protocolo inalcanzable | El destino no admite ese protocolo |
| 3 | **Puerto** inalcanzable (el número de un programa) | El destino: no hay ningún programa esperando ahí |
| 4 | Fragmentación necesaria pero prohibida | Un router ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) |

El mensaje contiene el principio del paquete implicado (su cabecera y al menos 8 bytes de datos), lo que permite al emisor identificar el intercambio afectado. No se envía ningún mensaje de **error** ICMP acerca de otro mensaje de error ICMP, para evitar bucles (una petición de eco, en cambio, puede provocar uno).

## Tiempo excedido

El tipo 11 tiene dos códigos.

| Código | Caso |
|---|---|
| 0 | TTL a 0 por el camino |
| 1 | Superado el plazo de reensamblado de un paquete fragmentado |

El primero sirve para descubrir el camino: se envía un paquete con un TTL de 1, luego 2, luego 3, y cada router se va dando a conocer. Es el principio de [`tracepath`](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#la-respuesta).

```text
TTL 1  -->  el router 1 responde « tiempo excedido »
TTL 2  ----------> el router 2 responde « tiempo excedido »
TTL 3  -----------------> responde el destino
```

## ICMPv6

[IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) tiene su propia versión ([RFC 4443](https://www.rfc-editor.org/rfc/rfc4443)), indicada por el número de protocolo 58. Tiene una función más amplia: sin ella, IPv6 no funciona.

| Tipo ICMPv6 | Significado |
|---|---|
| 1 | Destino inalcanzable |
| 2 | **Paquete demasiado grande** (*Packet Too Big*) |
| 3 | Tiempo excedido |
| 4 | Problema de parámetro (cabecera incomprensible) |
| 128, 129 | Petición y respuesta de eco |
| 133 a 136 | [Descubrimiento de vecinos y routers](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins#el-descubrimiento-de-vecinos-ndp) |

Los tipos de 0 a 127 señalan errores; los de 128 a 255 son mensajes informativos.

## Filtrar ICMP

Bloquear todo ICMP «por seguridad» rompe funciones útiles. Para el tráfico que atraviesa un cortafuegos en IPv6, la [RFC 4890](https://www.rfc-editor.org/rfc/rfc4890) recomienda **no** descartar los mensajes siguientes.

| Mensaje IPv6 que dejar pasar | Si se bloquea |
|---|---|
| Destino inalcanzable (tipo 1) | Los programas esperan hasta que caduca el plazo en lugar de fallar pronto |
| Paquete demasiado grande (tipo 2) | Los envíos grandes se quedan bloqueados sin error |
| Tiempo excedido, código 0 (tipo 3) | Los bucles se vuelven invisibles |
| Problema de parámetro, códigos 1 y 2 (tipo 4) | Los errores de cabecera pasan inadvertidos |
| Eco (128, 129) | La prueba de accesibilidad deja de funcionar |

En IPv4, el mensaje «fragmentación necesaria» (tipo 3, código 4) también debe llegar al emisor.

En Linux, el ajuste `icmp_echo_ignore_all` hace ignorar las peticiones de eco IPv4 ([manual](https://man7.org/linux/man-pages/man7/icmp.7.html)).

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| «No responde al ping, así que la máquina está apagada» | El eco puede estar filtrado | Probar también el servicio buscado |
| Bloquear todo ICMP en el cortafuegos | Fallan el descubrimiento del MTU e IPv6 | Filtrar por tipo |
| Creer sin control una redirección ICMP | Un vecino malicioso puede desviar el tráfico | Desactivarla en los servidores que no la necesiten |
| Creer que `ping` mide la velocidad de transferencia | Mide un retardo, con paquetes pequeños | Medir la tasa con otra herramienta |

## Buenas prácticas

- Leer el mensaje exacto: «red inalcanzable», «host inalcanzable» y «puerto inalcanzable» designan tres averías distintas.
- Permitir como mínimo los errores ICMP necesarios para el funcionamiento.
- Limitar la frecuencia de las respuestas en lugar de prohibirlo todo.

## Lo que hay que recordar

| Para recordar | Detalle |
|---|---|
| Función | Señalar problemas y probar la accesibilidad |
| `ping` | Eco, con tiempo de ida y vuelta |
| Tiempo excedido | Base del descubrimiento del camino |
| IPv6 | ICMPv6 es indispensable, vecinos incluidos |
