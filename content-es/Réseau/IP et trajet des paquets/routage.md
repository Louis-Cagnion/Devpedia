---
order: 4
---

# Elegir una ruta

**Enrutar** un paquete es decidir por dónde enviarlo. Cada máquina y cada enrutador (un aparato que conecta redes) toma esta decisión por su cuenta, solo para el siguiente salto, consultando su **tabla de enrutamiento**.

## Tabla de enrutamiento

Una **ruta** es una línea «para tal destino, pasar por allí». El destino es un bloque de direcciones escrito con un [prefijo](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr) (`192.168.1.0/24`).

| Destino | Siguiente salto | Tarjeta | Sentido |
|---|---|---|---|
| `192.168.1.0/24` | ninguno | `eth0` | La red local: envío directo a la máquina de destino |
| `default` | `192.168.1.1` | `eth0` | Todo lo demás: entregar a la puerta de enlace (el router) |

El **siguiente salto** (*next hop*) es el enrutador vecino al que se entrega el paquete. La **tarjeta** es la interfaz de red por la que sale.

## El prefijo más largo

Varias rutas pueden corresponder al mismo destino. La regla: gana la más precisa, es decir, la que tiene el **prefijo más largo** ([RFC 1812](https://www.rfc-editor.org/rfc/rfc1812), documento de referencia de los enrutadores).

| Ruta | ¿Cubre `10.1.2.3`? | Prefijo |
|---|---|---|
| `0.0.0.0/0` | Sí (todo) | 0 |
| `10.0.0.0/8` | Sí | 8 |
| `10.1.0.0/16` | Sí | 16 |
| `10.1.2.0/24` | Sí | 24, **elegida** |
| `10.9.0.0/16` | No | Descartada |

```text
paquete para 10.1.2.3
  -> 0.0.0.0/0, /8, /16, /24 corresponden
  -> /24 es la más precisa: es la que decide
```

Cuando dos rutas tienen el **mismo** prefijo, Linux prefiere aquella cuya **métrica** (un coste numérico) es más baja.

## Ruta por defecto

La ruta `0.0.0.0/0` (`default` en pantalla, `::/0` en IPv6) tiene un prefijo de longitud 0: corresponde a cualquier dirección y pierde contra cualquier otra ruta. Sin ella, un enrutador abandona el paquete de un destino desconocido y avisa al emisor con un mensaje [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#destino-inalcanzable) (los mensajes de servicio de IP); en la máquina que emite, el programa recibe directamente un error «red inaccesible».

Una máquina corriente suele tener solo dos tipos de rutas: su red local y la ruta por defecto.

## Leer `ip route`

En Linux, estos comandos se ejecutan sin permisos especiales ([manual](https://man7.org/linux/man-pages/man8/ip-route.8.html)).

```bash
# Mostrar la tabla de enrutamiento IPv4
ip route

# Preguntar al núcleo (el corazón del sistema) qué ruta serviría para esta dirección
ip route get 203.0.113.10

# -6: la tabla IPv6
ip -6 route
```

Ejemplo de salida (valores de documentación):

```text
default via 192.168.1.1 dev eth0 proto dhcp src 192.168.1.10 metric 600
192.168.1.0/24 dev eth0 proto kernel scope link src 192.168.1.10 metric 600
```

```text
203.0.113.10 via 192.168.1.1 dev eth0 src 192.168.1.10 uid 1000
    cache
```

| Fragmento | Sentido |
|---|---|
| `default` | La ruta por defecto |
| `via 192.168.1.1` | El siguiente salto |
| `dev eth0` | La tarjeta de salida |
| `scope link` | El destino está directamente en la red local |
| `src 192.168.1.10` | La dirección de origen usada |
| `proto dhcp` | Ruta recibida por [DHCP](/?c=reseau&s=services-reseau&p=dhcp) (el servicio que configura la máquina cuando llega) |
| `proto kernel` | Ruta añadida por el núcleo cuando la tarjeta recibió su dirección |
| `proto ra` | Ruta recibida de un anuncio de enrutador [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) |
| `metric 600` | Coste; se prefiere el más bajo |
| `linkdown` | La tarjeta de esta ruta ya no tiene enlace |
| `uid 1000` | Número del usuario que hizo la pregunta |

Añadir o eliminar una ruta exige permisos de administrador (`sudo`); comandos **no ejecutados** aquí:

```bash
# Enviar la red 10.20.0.0/16 a un segundo enrutador de la red local
sudo ip route add 10.20.0.0/16 via 192.168.1.2

# Quitar esta ruta
sudo ip route del 10.20.0.0/16
```

Una ruta añadida así desaparece al reiniciar: para conservarla, hay que declararla en la configuración de red del sistema.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Comprobar solo la ida | La vuelta sigue la tabla del otro lado | Revisar las rutas de ambos extremos |
| Dos rutas por defecto (cable y wifi) | La métrica decide, a veces no como se esperaba | Leer `ip route get` |
| Indicar un salto fuera de la red local | La máquina no puede entregarle ninguna trama (el mensaje de la red local) | Elegir un salto directamente alcanzable |
| Añadir una ruta demasiado amplia | Desvía otros destinos | Usar el prefijo más preciso que sirva |

## Buenas prácticas

- Ante un destino inalcanzable, ejecutar primero `ip route get <dirección>`.
- Documentar cada ruta añadida a mano y su motivo.
- Mantener la tabla corta: un solo prefijo amplio antes que diez pequeños contiguos, cuando llevan al mismo salto.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Decisión | Local, solo para el siguiente salto |
| Prioridad | El prefijo más largo, y luego la métrica más baja |
| Ruta por defecto | `0.0.0.0/0`, como último recurso |
| Comandos | `ip route`, `ip route get`, `ip -6 route` |

Cómo un enrutador rellena solo su tabla: [OSPF y BGP](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage-dynamique-ospf-bgp).
