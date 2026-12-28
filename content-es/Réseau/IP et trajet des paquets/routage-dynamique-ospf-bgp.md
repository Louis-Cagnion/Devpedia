---
order: 9
---

# El enrutamiento dinámico: OSPF y BGP

Una [tabla de enrutamiento](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage) (la lista «para tal destino, pasar por allí») se rellena a mano en una red pequeña. Cuando hay muchos enrutadores, ellos mismos intercambian lo que saben.

## Estático o dinámico

Un **enrutador** es un aparato que conecta redes. Un **protocolo de enrutamiento** es el lenguaje con el que los enrutadores se anuncian los destinos que saben alcanzar.

| Criterio | Enrutamiento **estático** | Enrutamiento **dinámico** |
|---|---|---|
| Quién escribe las rutas | El administrador | Los enrutadores, por intercambio |
| Avería de un enlace | La ruta sigue siendo errónea | Se calcula otro camino |
| Coste | Nada que ejecutar, pero todo que mantener | Un protocolo que configurar y vigilar |
| Uso | Casa, red pequeña, una sola salida | Redes con varios caminos |

```text
        R1 -------- R2
        |            |          el enlace R1-R2 se corta:
        |            |          R1 aún puede llegar a R2 por R3 y R4
        R3 -------- R4
```

## Sistemas autónomos

Internet es un ensamblaje de redes independientes. Un **sistema autónomo** (*AS*, *Autonomous System*) es un conjunto de bloques de direcciones gestionado con una única política de enrutamiento: un operador, un gran proveedor de alojamiento, una universidad ([RFC 1930](https://www.rfc-editor.org/rfc/rfc1930), siendo una RFC un documento de referencia de Internet). Cada AS lleva un número.

| Rango de números | Uso |
|---|---|
| `64496` a `64511` | Documentación ([RFC 5398](https://www.rfc-editor.org/rfc/rfc5398)) |
| `64512` a `65534` | Uso privado ([RFC 6996](https://www.rfc-editor.org/rfc/rfc6996)) |

De ahí salen dos familias de protocolos:

| Familia | Dónde | Protocolo principal |
|---|---|---|
| **IGP** (*Interior Gateway Protocol*, protocolo interior) | Dentro de un AS | OSPF |
| **EGP** (*Exterior Gateway Protocol*, protocolo exterior) | Entre varios AS | BGP |

```text
  AS 64496                              AS 64497
 [ R -- R -- R ]  <---- BGP ---->  [ R -- R ]
   OSPF dentro                       OSPF dentro
```

## OSPF

**OSPF** (*Open Shortest Path First*, «primero el camino más corto») es un protocolo **de estado de enlaces**: cada enrutador describe sus enlaces, todos reciben estas descripciones y construyen el **mismo mapa**, y después cada uno calcula en él sus caminos más cortos ([RFC 2328](https://www.rfc-editor.org/rfc/rfc2328) para IPv4, [RFC 5340](https://www.rfc-editor.org/rfc/rfc5340) para IPv6).

| Paso | Qué ocurre |
|---|---|
| 1 | Los vecinos se descubren con mensajes *Hello* («hola, estoy aquí») |
| 2 | Sincronizan su mapa (la base de estado de los enlaces) |
| 3 | Cada cambio se propaga a todos los enrutadores de la zona |
| 4 | Cada uno aplica el **algoritmo de Dijkstra**, que encuentra los caminos de coste mínimo |

Cada enlace tiene un **coste**: cuanto más bajo, más se prefiere el camino.

```text
        R1 ---(1)--- R2 ---(1)--- R4          R1 a R4 por R2: coste 2
         \                        /           R1 a R4 por R3: coste 11
          ------(10)--- R3 --(1)--            -> se elige el camino por R2
```

Para seguir siendo eficiente, una red grande se divide en **zonas** (*areas*) conectadas a una zona central, la **zona 0** (*backbone*). OSPF viaja directamente en paquetes IP (número de protocolo 89), sin pasar por TCP ni UDP, los protocolos de transporte.

## BGP

**BGP** (*Border Gateway Protocol*, protocolo de pasarela fronteriza) conecta los AS. Dos enrutadores vecinos, los **pares**, abren una conexión [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante) (el transporte fiable) en el **puerto** 179 (un número que designa el programa de destino) y se anuncian prefijos, es decir, [bloques de direcciones](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr) ([RFC 4271](https://www.rfc-editor.org/rfc/rfc4271)).

Cada anuncio lleva la lista de los AS atravesados, el atributo `AS_PATH`:

```text
AS 64496 anuncia 203.0.113.0/24
AS 64497 lo retransmite:  203.0.113.0/24, AS_PATH = 64497 64496
AS 64498 lo retransmite:  203.0.113.0/24, AS_PATH = 64498 64497 64496
```

| Regla | Efecto |
|---|---|
| Un AS rechaza un anuncio que ya contiene su número | Sin bucles |
| Cada AS elige según su **política** (acuerdos, costes) | El camino elegido no es necesariamente el más corto |
| Un anuncio puede **retirarse** | El destino desaparece por esa vía |
| Mensajes *keepalive* («sigo aquí») mantienen la sesión | Sin ellos, las rutas del par se abandonan |

| Criterio | OSPF | BGP |
|---|---|---|
| Alcance | Dentro de un AS | Entre AS |
| Conocimiento | El mapa completo de la zona | Los caminos anunciados por los vecinos |
| Criterio de elección | El coste más bajo | La política y luego los atributos, entre ellos la longitud del `AS_PATH` |
| Transporte | Directamente sobre IP | Sobre TCP |

BGP no prevé por sí mismo comprobar que un AS tenga derecho a anunciar un prefijo ([RFC 4272](https://www.rfc-editor.org/rfc/rfc4272)). Un anuncio erróneo y más preciso atrae el tráfico, porque gana el [prefijo más largo](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage#el-prefijo-mas-largo). La **validación de origen** mediante RPKI, unas declaraciones firmadas que indican qué AS puede anunciar qué prefijo, sirve para filtrarlo ([RFC 6811](https://www.rfc-editor.org/rfc/rfc6811)).

## Avería y convergencia

La **convergencia** es el momento en que todos los enrutadores vuelven a tener una visión coherente tras un cambio. Mientras tanto, pueden perderse paquetes o dar vueltas en bucle (el [TTL](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#ttl), contador de saltos restantes, los detiene).

| Paso tras un corte | |
|---|---|
| 1 | Se detecta la avería (enlace caído o silencio del vecino) |
| 2 | La información se difunde a los demás enrutadores |
| 3 | Cada uno recalcula sus rutas |
| 4 | Se actualizan las tablas |

Para probar estos protocolos en una máquina Linux existen programas libres, como [FRRouting](https://frrouting.org/). No se ha ejecutado ninguna configuración para este capítulo.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Creer que BGP elige el camino más rápido | Sigue la política y los AS, no los tiempos | Medir la latencia (el retardo de transmisión), no deducirla |
| Anunciar por error los prefijos de otro | El tráfico se desvía | Filtrar los anuncios entrantes y salientes |
| Lanzar un protocolo de enrutamiento hacia una red desconocida | Un vecino malintencionado puede inyectar rutas | Limitar los vecinos y autenticarlos |
| Usar el dinámico en una red con una sola salida | Complejidad sin beneficio | Basta con una ruta por defecto |

## Buenas prácticas

- Seguir en estático mientras solo haya un camino.
- Documentar las zonas y los números de AS.
- Vigilar las sesiones de enrutamiento como un servicio crítico.
- Usar en los ejemplos los números y bloques de documentación.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Dinámico | Los enrutadores intercambian sus rutas y se adaptan a las averías |
| AS | Una red bajo una única política, con un número |
| OSPF | Interior, de estado de enlaces, coste mínimo |
| BGP | Entre AS, caminos de AS y políticas |
| Convergencia | Tiempo para volver a tener tablas coherentes |
