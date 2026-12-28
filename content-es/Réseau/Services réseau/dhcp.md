---
order: 1
---

# DHCP

Un puesto nuevo en una red no tiene dirección IP: no se le puede designar ni puede llegar a Internet. **DHCP** (*Dynamic Host Configuration Protocol*, protocolo de configuración automática de las máquinas, [RFC 2131](https://www.rfc-editor.org/rfc/rfc2131), un documento de referencia de Internet) le presta una dirección y le da los ajustes de la red. En casa, suele ser el router el que hace de **servidor DHCP**; el puesto que pide es el **cliente**.

## Los cuatro mensajes

El cliente todavía no tiene dirección. Por eso habla a toda la red local por [difusión](/?c=reseau&s=services-reseau&p=diffusion-et-multidiffusion) (un envío a todas las máquinas), a la dirección `255.255.255.255`, con `0.0.0.0` como dirección de origen.

```text
cliente (sin dirección)                                 servidor (router)
  |  DHCPDISCOVER  «¿hay algún servidor DHCP?»     --->  |  difusión
  |<---  DHCPOFFER  «ofrezco 192.168.1.10»              |
  |  DHCPREQUEST   «me quedo con esa»              --->  |  difusión
  |<---  DHCPACK    «concedido, estos son los ajustes»  |
```

| Mensaje | Lo envía | Sentido |
|---|---|---|
| `DHCPDISCOVER` | Cliente | Buscar los servidores |
| `DHCPOFFER` | Servidor | Proponer una dirección y ajustes |
| `DHCPREQUEST` | Cliente | Aceptar una oferta. Difundido: los demás servidores se enteran de que la suya se rechaza |
| `DHCPACK` | Servidor | Confirmar |
| `DHCPNAK` | Servidor | Rechazar (dirección que ya no es correcta, por ejemplo tras un cambio de red) |
| `DHCPDECLINE` | Cliente | Señalar que la dirección ya está en uso |
| `DHCPRELEASE` | Cliente | Devolver la dirección |

Estos mensajes viajan por [UDP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) (un transporte sin conexión que abrir). El servidor escucha en el [puerto](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) (el número que designa un programa) `67`, y el cliente en el `68`.

Una difusión no atraviesa un enrutador. Cuando el servidor está en otra red, un **relé DHCP** recibe la petición y se la reenvía.

## La concesión

La dirección no se regala, se **presta** durante un tiempo: la **concesión** (*lease*). El cliente intenta prolongarla antes de que acabe.

```text
0 %                        50 % (T1)                   87,5 % (T2)        100 %
|---- dirección en uso -----|--- petición al servidor ----|-- a cualquiera ---|
                                que dio la concesión                      expiración
```

| Instante | Valor por defecto | Acción del cliente |
|---|---|---|
| **T1** | 50 % de la concesión | Pide la prórroga al servidor que la concedió |
| **T2** | 87,5 % de la concesión | Sin respuesta, la pide por difusión a cualquier servidor |
| Expiración | 100 % | Deja de usar la dirección y vuelve a empezar desde el principio |

Al reiniciar, un cliente puede volver a pedir directamente su antigua dirección con un `DHCPREQUEST`, sin repetir el descubrimiento.

## Las opciones: puerta de enlace, DNS

Además de la dirección, el servidor envía **opciones**, ajustes numerados ([RFC 2132](https://www.rfc-editor.org/rfc/rfc2132)).

| Opción | Ajuste | Valor del hilo conductor |
|---|---|---|
| 1 | La [máscara](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr), que delimita la red local | `255.255.255.0` (`/24`) |
| 3 | La **puerta de enlace** (*router*), la salida de la red local | `192.168.1.1` |
| 6 | Los servidores [DNS](/?c=reseau&s=services-reseau&p=dns-resolution), que traducen los nombres | `192.168.1.1` |
| 12 | El nombre de la máquina cliente | |
| 51 | La duración de la concesión | |
| 42 | Los servidores de hora ([NTP](/?c=reseau&s=services-reseau&p=ntp)) | |

En Linux, estos ajustes se leen sin permisos especiales.

```bash
# direcciones de cada tarjeta de red, con la validez restante (valid_lft)
ip address

# tabla de enrutamiento: la línea «default» da la puerta de enlace
ip route
```

Extracto de la salida de `ip route` (valores de documentación):

```text
default via 192.168.1.1 dev eth0 proto dhcp src 192.168.1.10
```

| Fragmento | Sentido |
|---|---|
| `default via 192.168.1.1` | Todo lo que sale de la red local pasa por el router |
| `dev eth0` | La tarjeta de red usada |
| `proto dhcp` | Esta ruta viene de DHCP |
| `src 192.168.1.10` | La dirección del puesto |

El intercambio en sí solo se observa con una captura del tráfico, que exige permisos de administrador: **no se ha ejecutado** aquí.

Sin ninguna respuesta, algunos sistemas se eligen una dirección en `169.254.x.x` ([RFC 3927](https://www.rfc-editor.org/rfc/rfc3927)), válida solo en la red local. Verla suele indicar que ningún servidor DHCP ha respondido.

## DHCPv6

[IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) (la versión 6 del protocolo IP) tiene su propia versión, **DHCPv6** ([RFC 9915](https://www.rfc-editor.org/rfc/rfc9915)). Trabaja con los anuncios que los enrutadores emiten por sí mismos ([descubrimiento de vecinos](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins)).

| | DHCP (IPv4) | DHCPv6 |
|---|---|---|
| Mensajes habituales | Discover, Offer, Request, Ack | Solicit, Advertise, Request, Reply |
| Intercambio corto posible | | Solicit y luego Reply (opción *Rapid Commit*) |
| Destino de la primera petición | Difusión | Grupo `ff02::1:2` (los servidores y relés DHCPv6) |
| Puertos cliente y servidor | 68 y 67 | 546 y 547 |
| Puerta de enlace | Opción 3 | Anuncios de enrutador, no DHCPv6 |
| Servidores DNS | Opción 6 | DHCPv6, o anuncios de enrutador ([RFC 8106](https://www.rfc-editor.org/rfc/rfc8106)) |

## Servidor DHCP pirata

En su uso corriente, DHCP no autentica al servidor: la propia RFC 2131 lo declara poco seguro. Cualquier máquina de la red puede responder a las peticiones y repartir ajustes falsos.

```text
cliente --- DHCPDISCOVER (difusión) ----> servidor real: puerta de enlace = el router
                              \---------> servidor pirata: puerta de enlace = el pirata
```

| Ajuste falso repartido | Efecto |
|---|---|
| Puerta de enlace | El tráfico saliente pasa por la máquina del pirata |
| Servidor DNS | Los nombres llevan a direcciones falsas |
| Dirección ya ocupada | Conflicto, cortes |

| Defensa | Principio |
|---|---|
| **DHCP snooping** en el conmutador (el aparato que une los cables de la red) | Las respuestas de servidor solo se aceptan en el puerto donde está conectado el servidor real |
| **DHCPv6-Shield** ([RFC 7610](https://www.rfc-editor.org/rfc/rfc7610)) | La misma idea para DHCPv6 |
| Cifrar los intercambios y verificar la identidad del servidor ([certificados](/?c=securite&s=cybersecurite&p=cryptographie-appliquee)) | Una redirección ya no basta para hacerse pasar por un sitio |

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Conectar un router de más con DHCP activado | Dos servidores reparten ajustes contradictorios | Un solo servidor por red local, desactivar el otro |
| Fijar a mano una dirección tomada del rango repartido | El servidor puede prestársela a otro | Reservar la dirección en el servidor, o elegirla fuera del rango |
| Buscar una avería de Internet con una dirección `169.254.x.x` | No se ha recibido la configuración | Revisar el cable, el wifi y el servidor DHCP |
| Creer que una dirección recibida no cambiará nunca | Es una concesión | Crear una reserva para un servidor en casa |

## Buenas prácticas

- Asignar las direcciones fijas mediante reserva (el servidor asocia una dirección a la [dirección MAC](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs), el número de la tarjeta de red).
- En una red compartida, activar el DHCP snooping.
- Ante una avería, leer primero la dirección, después la ruta por defecto y luego el DNS.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Función | Prestar una dirección y dar máscara, puerta de enlace y DNS |
| Intercambio | Discover, Offer, Request, Ack |
| Concesión | Se prolonga a partir del 50 % de su duración por defecto |
| IPv6 | DHCPv6; la puerta de enlace viene de los anuncios de enrutador |
| Riesgo | Un servidor pirata puede desviar el tráfico |
