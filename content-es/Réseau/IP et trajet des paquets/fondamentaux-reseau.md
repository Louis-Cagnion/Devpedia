---
order: 1
---

# Fundamentos de redes

Una **red informática** es un conjunto de máquinas conectadas entre sí, capaces de intercambiarse datos. Antes de saber cómo se comunican dos programas (véase [Sockets y E/S no bloqueante](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante)), hay que entender cómo se identifica una máquina en esa red y cómo sus datos encuentran el camino hasta el destino correcto. Un **router** es un aparato que conecta redes distintas ([conmutador o router](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs#conmutador-o-router)).

## La dirección IP: identificar una máquina

Una **dirección IP** (*Internet Protocol*) identifica de forma única una máquina en una red, un poco como un número de teléfono identifica a un interlocutor. La versión más extendida, **IPv4**, se escribe como 4 números entre 0 y 255 separados por puntos. Cada uno ocupa 8 **bits** (un bit vale 0 o 1), es decir, un **byte**:

```text
192.168.1.10
 |    |  | |
 └────┴──┴─┴─ 4 bloques de 8 bits (0-255) = 32 bits en total
```

> **Nota:** IPv4 solo permite unos 4300 millones de direcciones distintas (2 elevado a 32), demasiado pocas para todos los aparatos conectados. Su versión más reciente, [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) (direcciones de 128 bits, p. ej. `2001:db8::1`), elimina ese límite; este capítulo trata IPv4.

## La máscara de subred: dividir una dirección en dos partes

Una dirección IP sola no dice qué máquinas están en la **misma** red local. La **máscara de subred** (*subnet mask*) responde a esa pregunta: divide la dirección IP en una parte de **red** (idéntica para todas las máquinas de la misma red local) y una parte de **host** (única para cada máquina de esa red).

```text
Dirección IP  :  192.168.1  .  10
Máscara       :  255.255.255.0
                 └─────────┘ └┘
                  parte         parte
                  de red        de host
```

| Elemento | Función | Ejemplo |
|---|---|---|
| Parte de red | Identifica la propia red local | `192.168.1` |
| Parte de host | Identifica una máquina concreta dentro de esa red | `10` |

Dos máquinas cuya parte de red (una vez aplicada la máscara) es idéntica pueden hablarse **directamente**, sin pasar por un router. Si la parte de red difiere, sus datos deben pasar obligatoriamente por un router para encontrarse.

## La notación CIDR: una escritura abreviada de la máscara

En lugar de escribir la máscara en notación decimal con puntos (`255.255.255.192`), se puede expresar como un simple número de bits a 1 contando desde la izquierda: la **notación CIDR** (*Classless Inter-Domain Routing*).

```text
255.255.255.192
= 11111111.11111111.11111111.11000000  (en binario)
= 26 bits a 1 (parte de red) + 6 bits a 0 (parte de host)
-> se escribe /26
```

Entonces una dirección se escribe directamente con su máscara pegada: `192.168.1.10/26`. Esta notación es la más habitual en la práctica (configuración de una tarjeta de red, reglas de un **cortafuegos**, el filtro del tráfico de red, o tablas de rutas), muy preferida a la escritura decimal con puntos de la máscara.

| Máscara decimal | Notación CIDR | Bits de red |
|---|---|---|
| `255.255.255.0` | `/24` | 24 |
| `255.255.255.128` | `/25` | 25 |
| `255.255.255.192` | `/26` | 26 |

> **Trampa:** confundir la cifra que sigue a la `/` con el número de direcciones disponibles. `/26` indica el número de bits de **red**, no el número de hosts: un `/26` deja 6 bits para la parte de host, es decir, 2⁶ = 64 direcciones (2 de ellas reservadas, red y difusión). El cálculo completo está en [las subredes](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr).

## Direcciones privadas y públicas

No todas las direcciones se pueden usar en cualquier sitio. Una dirección **pública** se encamina por Internet; una dirección **privada** solo sirve dentro de una red, y miles de casas pueden usar la misma.

| Bloque reservado a las redes privadas | Desde | Hasta |
|---|---|---|
| `10.0.0.0/8` | `10.0.0.0` | `10.255.255.255` |
| `172.16.0.0/12` | `172.16.0.0` | `172.31.255.255` |
| `192.168.0.0/16` | `192.168.0.0` | `192.168.255.255` |

Estos tres bloques vienen de la [RFC 1918](https://www.rfc-editor.org/rfc/rfc1918) (una **RFC** es un documento de referencia que define las reglas de Internet). Otros bloques tienen un uso particular:

| Bloque | Uso |
|---|---|
| `127.0.0.0/8` | El **bucle local**: la máquina se habla a sí misma (`127.0.0.1`) |
| `169.254.0.0/16` | Dirección de **enlace local**, válida solo en la red local, que una máquina puede darse sin configuración ([RFC 3927](https://www.rfc-editor.org/rfc/rfc3927)) |
| `100.64.0.0/10` | Reservado a los operadores, entre ellos y sus abonados ([RFC 6598](https://www.rfc-editor.org/rfc/rfc6598)) |
| `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24` | Documentación y ejemplos ([RFC 5737](https://www.rfc-editor.org/rfc/rfc5737)) |

Una máquina con dirección privada llega a Internet gracias al [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat).

Para ver sus direcciones en Linux, en una [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), sin permisos especiales:

```bash
# -br: vista breve, una línea por tarjeta; address: las direcciones de las tarjetas
ip -br address
```

Ejemplo de salida (valores de documentación):

```text
lo      UNKNOWN  127.0.0.1/8 ::1/128
eth0    UP       192.168.1.10/24 2001:db8:1:1::10/64 fe80::200:5eff:fe00:5310/64
```

| Columna | Significado |
|---|---|
| `lo`, `eth0` | El nombre de la tarjeta de red; `lo` es el bucle local |
| `UP`, `UNKNOWN` | El estado de la tarjeta; `UNKNOWN` es habitual en `lo` |
| El resto | Las direcciones, IPv4 e [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6), con su prefijo |

## La puerta de enlace predeterminada: la salida de la red local

La **puerta de enlace predeterminada** (*default gateway*) es la dirección IP a la que una máquina envía sus datos cuando el destino **no** está en su red local (parte de red distinta). Casi siempre es la dirección del router local.

```text
Ordenador (192.168.1.10)
        |
        | destino en la misma red (192.168.1.x) -> envío directo
        | destino fuera de la red (p. ej. un sitio web) -> envío a la puerta de enlace
        v
Puerta de enlace / router (192.168.1.1) --------> resto de Internet
```

## La tabla de rutas: varias rutas posibles

En cuanto una red tiene más de un router, una máquina ya no conoce una única puerta de enlace, sino una **tabla de rutas**: una lista de entradas, cada una de las cuales asocia una subred de destino con la puerta de enlace que hay que usar para alcanzarla.

| Destino | Puerta de enlace |
|---|---|
| `10.0.0.0/24` | `192.168.1.5` |
| `172.16.0.0/16` | `192.168.1.9` |
| `0.0.0.0/0` (ruta por defecto) | `192.168.1.1` |

El paquete sigue la entrada cuya subred de destino coincide con más precisión con la dirección buscada. La **ruta por defecto** (`0.0.0.0/0`, que coincide con cualquier dirección porque no impone ningún bit de prefijo) se usa como último recurso, cuando no coincide ninguna ruta más específica: es la generalización de la puerta de enlace única vista antes al caso de varias rutas explícitas en competencia. El detalle está en [Elegir una ruta](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage).

> **Buena práctica:** ante un problema de conectividad entre dos redes a través de varios routers, revise la tabla de rutas de cada máquina implicada antes de sospechar una avería física: una ruta ausente o incorrecta produce exactamente los mismos síntomas que un cable desconectado.

## Dos mecanismos complementarios: DHCP y NAT

| Servicio | Lo que automatiza |
|---|---|
| **[DHCP](/?c=reseau&s=services-reseau&p=dhcp)** (*Dynamic Host Configuration Protocol*, [RFC 2131](https://www.rfc-editor.org/rfc/rfc2131)) | Asigna una dirección IP, una máscara y una puerta de enlace a cada máquina que se une a la red |
| **[NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat)** (*Network Address Translation*, traducción de direcciones) | Hace que varias máquinas con dirección privada compartan una dirección pública; es el trabajo del router de casa |

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Leer `/26` como 26 direcciones | Es el número de bits de red | Calcular 2 elevado a (32 menos 26) = 64 direcciones |
| Creer que una dirección privada identifica una máquina en el mundo | Miles de redes usan `192.168.1.10` | Precisar de qué red se habla |
| Dar la misma dirección a dos máquinas de una red | Los mensajes de la red local van unas veces a una y otras a la otra | Dejar que DHCP asigne, o reservar un rango a las direcciones fijas |
| Olvidar la puerta de enlace | La red local responde, Internet no | Comprobar la línea `default` de `ip route` |

## Buenas prácticas

- Comprobar primero si dos máquinas tienen la misma parte de red antes de buscar por qué no se comunican directamente.
- Elegir las direcciones internas en los bloques de la RFC 1918, nunca al azar.
- Escribir los ejemplos de una documentación con los bloques reservados para ello.

## Lo que hay que recordar

| Para recordar | Detalle |
|---|---|
| Dirección IPv4 | 32 bits, 4 números de 0 a 255 |
| Máscara y CIDR | Separan la parte de red de la de host (`/24`) |
| Direcciones privadas | `10/8`, `172.16/12`, `192.168/16` |
| Puerta de enlace | El router al que se entrega lo que sale de la red local |
| Tabla de rutas | Una lista de destino y puerta de enlace; `0.0.0.0/0` como último recurso |
