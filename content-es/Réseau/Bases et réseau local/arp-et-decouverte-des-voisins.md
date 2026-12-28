---
order: 5
---

# ARP y el descubrimiento de vecinos IPv6

El cliente de nuestro [hilo conductor](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) conoce la dirección IP del router, `192.168.1.1`. Pero para entregarle una [trama](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) (el mensaje de la red local) necesita su **dirección MAC** (el número de su tarjeta de red). Este capítulo explica cómo la encuentra.

## Dos direcciones que relacionar

| Dirección | Alcance | Sirve para |
|---|---|---|
| **IP** (por ejemplo `192.168.1.1`) | De extremo a extremo | Decir **a quién** se quiere llegar ([fundamentos](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)) |
| **MAC** (por ejemplo `00:00:5e:00:53:01`) | Solo la red local | Decir **a qué tarjeta** entregar la trama |

A una máquina de la **misma red** se llega directamente: se busca su MAC. A una máquina de **otra red** no se llega directamente: se busca la MAC de la puerta de enlace (el router), y la IP de destino sigue siendo la del servidor.

```text
destino 192.168.1.20 (misma red)        -->  buscar la MAC de 192.168.1.20
destino 203.0.113.10 (en otra parte)    -->  buscar la MAC de 192.168.1.1 (el router)
```

## ARP

**ARP** (*Address Resolution Protocol*, protocolo de resolución de direcciones) responde a la pregunta «¿qué tarjeta tiene esta dirección IPv4?» ([RFC 826](https://www.rfc-editor.org/rfc/rfc826), un documento de referencia de Internet). **IPv4** es la versión 4 del protocolo IP, la de las direcciones de cuatro números.

```text
cliente 192.168.1.10                         router 192.168.1.1
     |                                              |
     |  trama a ff:ff:ff:ff:ff:ff (difusión)        |
     |  « ¿quién tiene 192.168.1.1? díganselo a .10 » --->|  (la recibe toda la red local)
     |                                              |
     |<---  « 192.168.1.1 está en 00:00:5e:00:53:01 » |  (respuesta solo a .10)
     |                                              |
     +-- anota la pareja en su tabla y envía la trama
```

La **difusión** es un envío a todas las tarjetas de la red local. La respuesta, en cambio, va solo a la máquina que preguntó.

| Campo del mensaje ARP | Pregunta (solicitud) | Respuesta |
|---|---|---|
| Operación | 1 (solicitud) | 2 (respuesta) |
| MAC del emisor | `00:00:5e:00:53:10` | `00:00:5e:00:53:01` |
| IP del emisor | `192.168.1.10` | `192.168.1.1` |
| MAC buscada | Desconocida, es lo que se busca | `00:00:5e:00:53:10` |
| IP buscada | `192.168.1.1` | `192.168.1.10` |

El destinatario de la solicitud registra de paso la pareja del emisor: la necesitará para responder. La tabla así rellenada es la **caché ARP**: una memoria temporal de las parejas IP y MAC, que evita volver a preguntar en cada trama.

## El descubrimiento de vecinos (NDP)

**IPv6** (la versión 6 de IP, cuyas direcciones se escriben con grupos hexadecimales separados por `:`) no usa ARP. Usa **NDP** (*Neighbor Discovery Protocol*, protocolo de descubrimiento de vecinos, [RFC 4861](https://www.rfc-editor.org/rfc/rfc4861)). Los mensajes NDP viajan con **ICMPv6**, el protocolo de los mensajes de servicio de IPv6.

Para buscar una MAC, NDP no envía a todo el mundo: envía a un **grupo** (la **multidifusión**: un envío solo a las máquinas inscritas en ese grupo). El grupo se calcula a partir de los 24 últimos bits de la dirección buscada.

```text
dirección buscada    : fe80::20
grupo solicitado     : ff02::1:ff00:20      (prefijo fijo + 24 últimos bits)
MAC de la trama      : 33:33:ff:00:00:20    (33:33 + 4 últimos bytes del grupo)

cliente --- solicitud de vecino (« ¿quién tiene fe80::20? ») ---> grupo
cliente <-- anuncio de vecino (« soy yo, MAC ...:20 ») ------- vecino
```

| Mensaje NDP | Número ICMPv6 | Función |
|---|---|---|
| Solicitud de router | 133 | «¿Hay algún router?» |
| Anuncio de router | 134 | El router da sus parámetros |
| **Solicitud de vecino** | 135 | «¿Quién tiene esta dirección?» |
| **Anuncio de vecino** | 136 | «Soy yo, esta es mi MAC» |

Una dirección **de enlace local** empieza por `fe80::` y solo vale en la red local. La [RFC 4862](https://www.rfc-editor.org/rfc/rfc4862) precisa que una máquina la fabrica sola al arrancar y luego comprueba con una solicitud de vecino que ninguna otra la use ya (**detección de direcciones duplicadas**). La traducción del grupo en MAC `33:33:...` viene de la [RFC 2464](https://www.rfc-editor.org/rfc/rfc2464).

| Criterio | ARP (IPv4) | NDP (IPv6) |
|---|---|---|
| Envío de la solicitud | Difusión a todos | Multidifusión al grupo solicitado |
| Transporte | Directamente en la trama | En ICMPv6, es decir, en un paquete IPv6 |
| Encuentra también los routers | No | Sí |

## Leer la tabla de vecinos

En Linux, la tabla ARP y la tabla NDP se leen con `ip`, sin permisos especiales.

```bash
# neigh (neighbour, vecino): la tabla de parejas dirección IP / dirección MAC
ip neigh

# -6: mostrar solo los vecinos IPv6
ip -6 neigh
```

Ejemplo de salida (valores de documentación):

```text
192.168.1.1 dev eth0 lladdr 00:00:5e:00:53:01 REACHABLE
192.168.1.20 dev eth0 lladdr 00:00:5e:00:53:20 STALE
fe80::1 dev eth0 lladdr 00:00:5e:00:53:01 router REACHABLE
```

| Trozo | Significado |
|---|---|
| `192.168.1.1` | La dirección IP del vecino |
| `dev eth0` | La tarjeta de red por la que se llega a él |
| `lladdr` | *Link layer address*: su dirección MAC |
| `router` | Este vecino es un router |
| Estado final | El grado de confianza en la pareja |

| Estado | Significado |
|---|---|
| `INCOMPLETE` | La solicitud ha salido, todavía sin respuesta |
| `REACHABLE` | Se ha llegado al vecino hace poco |
| `STALE` | Pareja conocida pero ya no verificada; se volverá a verificar al usarla |
| `DELAY`, `PROBE` | Verificación pendiente y luego en curso |
| `FAILED` | Ninguna respuesta tras los intentos |
| `PERMANENT` | Entrada fijada a mano, sin caducidad |

Detalle en el [manual de `ip neighbour`](https://man7.org/linux/man-pages/man8/ip-neighbour.8.html).

## Suplantación ARP

ARP y NDP **no comprueban quién responde**. Por tanto, una máquina de la red local puede responder en lugar de otra, por ejemplo «el router soy yo».

```text
normal:          cliente ----------------------> router ---> Internet
suplantación:    cliente ---> máquina atacante ---> router ---> Internet
                              (lee o modifica al paso)
```

Es la **suplantación ARP** (*ARP spoofing*), una forma de [ataque de intermediario](/?c=securite&s=cybersecurite&p=desactiver-la-verification-tls) (un tercero se interpone entre dos interlocutores). Supone que el atacante ya está en la misma red local. La [RFC 4861](https://www.rfc-editor.org/rfc/rfc4861) señala el mismo riesgo para NDP.

| Defensa | Efecto |
|---|---|
| Cifrar los intercambios (HTTPS para la web, [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) para el acceso remoto) | Quien intercepta no lee el contenido y no puede hacerse pasar por el servidor sin que salte una alerta |
| Separar las redes ([VLAN](/?c=reseau&s=bases-et-reseau-local&p=vlan)) | Reduce el número de vecinos capaces de atacar |
| Controlar quién entra en la red | Una contraseña wifi robusta, ninguna toma libre |

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Buscar la MAC del servidor remoto | ARP no sale de la red local | Mirar la MAC de la puerta de enlace |
| Leer `STALE` como una avería | Es un estado normal tras un rato sin tráfico | Preocuparse por un `FAILED` o `INCOMPLETE` persistente |
| Bloquear todo ICMPv6 en un cortafuegos (el filtro del tráfico de red) | NDP deja de funcionar | Dejar pasar los mensajes 133 a 136 en la red local |
| Fiarse de la tabla ARP | Acepta respuestas sin verificar | Cifrar, no fiarse de la MAC |

## Buenas prácticas

- Ante una máquina inalcanzable, leer `ip neigh`: un estado `FAILED` indica que la tarjeta no responde en la red local.
- No ignorar una alerta sobre la identidad de un servidor (certificado de un sitio, clave de un servidor SSH): puede señalar una interceptación.
- Administrar con VLAN las redes por las que circulan datos sensibles.

## Lo que hay que recordar

| Para recordar | Detalle |
|---|---|
| Objetivo | Encontrar la MAC que corresponde a una IP vecina |
| IPv4 | ARP: solicitud por difusión, respuesta directa |
| IPv6 | NDP, en ICMPv6, por multidifusión |
| Fuera de la red | Se busca la MAC de la puerta de enlace |
| Riesgo | Ninguna verificación de identidad: suplantación posible |
