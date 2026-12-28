---
order: 8
---

# MTU y fragmentación

Cada red limita el tamaño de lo que transporta de una vez. Cuando un [paquete](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet) (un bloque de datos con su cabecera IP) supera ese límite, hay que trocearlo o enviar uno más pequeño.

## MTU

La **MTU** (*Maximum Transmission Unit*, unidad máxima de transmisión) es el tamaño del mayor paquete IP que puede transportar un enlace, en **bytes** (grupos de 8 bits). En [Ethernet](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs#la-trama-campo-a-campo) vale habitualmente 1500.

| Valor | Significado | Referencia |
|---|---|---|
| 1500 | MTU habitual de Ethernet | [RFC 894](https://www.rfc-editor.org/rfc/rfc894) (una RFC es un documento de referencia de Internet) |
| 1280 | MTU mínima exigida a todo enlace IPv6 | [RFC 8200](https://www.rfc-editor.org/rfc/rfc8200) |
| 68 | Tamaño que todo equipo IPv4 debe poder reenviar sin trocear | [RFC 791](https://www.rfc-editor.org/rfc/rfc791) |
| 576 | Tamaño de paquete que toda máquina IPv4 debe poder recibir | [RFC 791](https://www.rfc-editor.org/rfc/rfc791) |

La **MTU del camino** (*Path MTU*) es la MTU más pequeña que se encuentra entre el origen y el destino. Un **túnel** (un paquete transportado dentro de otro, por ejemplo para una red privada cifrada) añade cabeceras y, por tanto, la reduce.

```text
cliente --(1500)-- router --(1400)-- router --(1500)-- servidor
                           ^^^^^^ el camino tiene una MTU de 1400
```

```bash
# Muestra las tarjetas y su MTU (aquí el bucle local, la propia máquina)
ip link show lo
```

```text
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN [...]
```

## Fragmentación IPv4

En IPv4, un origen o un router puede trocear un paquete en **fragmentos**, cada uno con su cabecera. **Solo el destino** los vuelve a juntar.

| Campo de la cabecera | Función |
|---|---|
| Identificación | El mismo número para todos los fragmentos de un paquete |
| Marca **MF** (*More Fragments*) | «Siguen más fragmentos» |
| **Posición** (*offset*) | Lugar de los datos en el paquete original, en bloques de 8 bytes |
| Marca **DF** (*Don't Fragment*) | Prohíbe el troceado |

Ejemplo: un paquete de 4000 bytes (20 de cabecera y 3980 de datos) en un enlace de MTU 1500.

| Fragmento | Datos | Cabecera + datos | Posición | MF |
|---|---|---|---|---|
| 1 | 1480 bytes | 1500 | 0 | 1 |
| 2 | 1480 bytes | 1500 | 185 (1480 / 8) | 1 |
| 3 | 1020 bytes | 1040 | 370 (2960 / 8) | 0 |

Este troceado sale caro: la pérdida de un solo fragmento hace perder todo el paquete, y el plazo de reensamblado acaba caducando.

## Los routers IPv6 no fragmentan

En [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6), **un router nunca trocea**. Si el paquete es demasiado grande, se descarta y el router responde *Packet Too Big* con la MTU del enlace, mediante [ICMPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#icmpv6) (los mensajes de servicio de IPv6). Solo el origen puede trocear, con una cabecera adicional.

| Caso | IPv4 | IPv6 |
|---|---|---|
| Quién puede trocear | El origen y los routers | Solo el origen |
| Paquete demasiado grande por el camino | Se trocea, salvo con DF | Se descarta, con mensaje al origen |
| MTU mínima | 68 | 1280 |

## Descubrimiento de la MTU

Para no tener que trocear, el emisor busca la MTU del camino: es el **descubrimiento de la MTU del camino** (*Path MTU Discovery*, [RFC 1191](https://www.rfc-editor.org/rfc/rfc1191) en IPv4, [RFC 8201](https://www.rfc-editor.org/rfc/rfc8201) en IPv6).

```text
1. el emisor envía 1500 bytes, con DF (en IPv4)
2. un router con un enlace de 1400 descarta el paquete
3. responde: « demasiado grande, MTU 1400 » (ICMP tipo 3 código 4, o Packet Too Big)
4. el emisor envía en adelante paquetes de 1400
```

Se puede probar un tamaño con `ping` ([manual](https://man7.org/linux/man-pages/man8/ping.8.html)). Hay que restar 28 bytes a la MTU: 20 de cabecera IPv4 y 8 de [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp).

```bash
# -M do: prohibir el troceado; -s 1472: 1472 bytes de datos, es decir, 1500 en total
ping -c 1 -M do -s 1472 192.0.2.1

# Un byte más supera la MTU de 1500
ping -c 1 -M do -s 1473 192.0.2.1
```

El segundo comando, en una tarjeta de MTU 1500, muestra sin llegar a enviar el paquete:

```text
ping: local error: message too long, mtu=1500
```

`192.0.2.1` es una dirección de documentación que no responde: sustitúyala por una máquina real para medir un camino. [`tracepath`](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#la-respuesta) también muestra la MTU encontrada (`pmtu`).

Este descubrimiento depende de los mensajes ICMP. Si un cortafuegos (filtro del tráfico) los bloquea, los paquetes grandes desaparecen sin error: es el **agujero negro** ([RFC 2923](https://www.rfc-editor.org/rfc/rfc2923)). La conexión se abre y se queda congelada en la primera transferencia grande. Un método de reserva sondea tamaños crecientes sin contar con ICMP ([RFC 4821](https://www.rfc-editor.org/rfc/rfc4821), [RFC 8899](https://www.rfc-editor.org/rfc/rfc8899)).

TCP (el transporte fiable) limita además el tamaño de sus bloques, el **MSS** (*Maximum Segment Size*): como mucho 1460 bytes en un enlace de 1500 en IPv4 (20 de cabecera IP y 20 de cabecera TCP).

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Las peticiones pequeñas funcionan y las transferencias grandes se congelan | Agujero negro de MTU | Probar con `ping -M do` reduciendo el tamaño |
| Bloquear todos los mensajes ICMP | El descubrimiento deja de funcionar | Dejar pasar «demasiado grande» |
| Olvidar el coste de un túnel | Reduce el espacio disponible | Bajar la MTU de la tarjeta del túnel |
| Aumentar la MTU de una sola máquina | Las demás no la admiten | Ajustarla en toda la red, equipos incluidos |

## Buenas prácticas

- Mantener 1500 en Ethernet mientras ninguna razón concreta imponga otro valor.
- Comprobar la MTU del camino cuando haya un túnel o una [VPN](/?c=reseau&s=reseaux-en-production&p=vpn) (red privada a través de otra).
- Evitar la fragmentación: enviar mensajes UDP (transporte sin troceado ni retransmisión) más pequeños que la MTU del camino.

## Lo que hay que recordar

| Para recordar | Detalle |
|---|---|
| MTU | Tamaño máximo de un paquete en un enlace; 1500 en Ethernet |
| IPv4 | Fragmentación posible, reensamblado al llegar |
| IPv6 | Nunca por los routers, mínimo 1280 |
| Descubrimiento | Mediante mensajes ICMP «demasiado grande»; bloquearlos crea un agujero negro |
