---
order: 3
---

# Ethernet, tramas y conmutadores

En una red local con cable, los datos viajan casi siempre según las reglas de **Ethernet**. Este capítulo muestra cómo se empaquetan, se direccionan y se llevan hasta la toma correcta. Es la continuación de [Del disco a la señal](/?c=reseau&s=bases-et-reseau-local&p=du-disque-au-signal).

## Ethernet

**Ethernet** es la familia de normas de las redes locales cableadas, publicada por el IEEE (una asociación de ingenieros que normaliza) con el número [802.3](https://standards.ieee.org/ieee/802.3/10422/). Define los cables, las señales y el formato de los mensajes.

| Elemento | Función |
|---|---|
| **Tarjeta de red** | El componente de la máquina que emite y recibe la señal |
| **Cable** | El medio; el cobre transporta tensiones, la fibra luz |
| **Conmutador** (*switch*) | El aparato central al que se enchufan las máquinas |
| **Trama** | El mensaje Ethernet completo, direcciones incluidas |

## La dirección MAC

Cada tarjeta de red lleva una **dirección MAC** (*Media Access Control*, control de acceso al medio): un número de 48 bits, es decir, 6 bytes, escrito en seis grupos de dos cifras [hexadecimales](/?c=donnees&s=representation-des-donnees&p=binaire-et-hexadecimal) (una escritura en base 16, con las cifras 0 a 9 y luego las letras a a f).

```text
00:00:5e:00:53:10
|______| |______|
prefijo     número dentro de ese prefijo
```

| Dirección | Significado |
|---|---|
| `00:00:5e:00:53:10` | La tarjeta del cliente de nuestro hilo conductor (dirección reservada para documentación) |
| `00:00:5e:00:53:01` | La tarjeta del router, del lado de la casa |
| `ff:ff:ff:ff:ff:ff` | **Difusión**: todas las tarjetas de la red local reciben la trama |

La MAC **solo sirve dentro de una red local**. Para ir más lejos, lo que cuenta es la dirección IP ([fundamentos de redes](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)). La comparación: la IP es la dirección postal del destinatario final; la MAC es el nombre en la puerta del vecino siguiente al que hay que entregar el paquete.

En muchas tarjetas, la dirección MAC se puede cambiar por software: no es una prueba de identidad.

## La trama campo a campo

Una **trama** es un sobre: una **cabecera** (la información colocada delante), los datos transportados y un final de control.

```text
+---------------+---------------+-----------+------------------------+------+
| MAC           | MAC           | Tipo      | Datos                  | FCS  |
| destino       | origen        |           | (el paquete IP, etc.)  |      |
| 6 bytes       | 6 bytes       | 2 bytes   | 46 a 1500 bytes        | 4 b. |
+---------------+---------------+-----------+------------------------+------+
 <------------- cabecera: 14 bytes -------->
```

| Campo | Tamaño | Función |
|---|---|---|
| MAC de destino | 6 bytes | A qué tarjeta entregar la trama |
| MAC de origen | 6 bytes | Quién la envía |
| **Tipo** (*EtherType*) | 2 bytes | Lo que contienen los datos |
| **Datos** | 46 a 1500 bytes | La carga útil; se completa con ceros si es demasiado corta |
| **FCS** (*Frame Check Sequence*, secuencia de control de trama) | 4 bytes | Valor calculado sobre la trama; el destinatario lo recalcula para detectar una trama dañada |

| Valor del tipo | Contenido |
|---|---|
| `0x0800` | Un **paquete** (el mensaje del protocolo IP) IPv4 (la [IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) de versión 4) |
| `0x86DD` | Un paquete IPv6 (la versión 6) |
| `0x0806` | Un mensaje [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins) |
| `0x8100` | Una trama etiquetada para una [VLAN](/?c=reseau&s=bases-et-reseau-local&p=vlan) |

El prefijo `0x` señala un número escrito en hexadecimal.

El tamaño máximo de datos, **1500 bytes**, es la **MTU** (*Maximum Transmission Unit*, unidad máxima de transmisión) habitual de Ethernet. Una trama completa va, pues, de 64 a 1518 bytes (14 de cabecera, los datos y 4 de FCS). La forma de transportar IP sobre Ethernet está descrita en la [RFC 894](https://www.rfc-editor.org/rfc/rfc894) (una RFC es un documento de referencia de Internet).

## El conmutador y su tabla

Un conmutador no copia todo a todas partes. **Aprende** qué MAC hay detrás de cada toma (o **puerto**: aquí una toma física, que no hay que confundir con el número de puerto de un programa).

```text
                 +---------------------------+
   PC A ---- 1 --|                           |-- 3 ---- router
                 |        conmutador         |
   PC B ---- 2 --|                           |
                 +---------------------------+
```

| Etapa | El conmutador recibe | Lo que hace |
|---|---|---|
| 1. Aprende | Una trama de A llega por el puerto 1 | Anota «la MAC de A está en el puerto 1» (la MAC de **origen**) |
| 2. Busca | La MAC de destino | Consulta su tabla |
| 3a. Conocida | Está en el puerto 3 | Envía la trama solo por el puerto 3 |
| 3b. Desconocida | No está en la tabla | La envía por todos los demás puertos (**inundación**) |
| 3c. Difusión | Destino `ff:ff:ff:ff:ff:ff` | La envía por todos los demás puertos |

La tabla se parece a esto:

| MAC aprendida | Puerto |
|---|---|
| `00:00:5e:00:53:10` | 1 |
| `00:00:5e:00:53:20` | 2 |
| `00:00:5e:00:53:01` | 3 |

En una red con conmutador, cada cable es un canal separado: las máquinas no tienen que esperar su turno para emitir, a diferencia de un único cable compartido.

En Linux existe un conmutador por software: el **puente** (*bridge*), cuyo aprendizaje e inundación son los dos ajustes `learning` y `flood` de la herramienta [`bridge`](https://man7.org/linux/man-pages/man8/bridge.8.html).

## Conmutador o router

Los dos llevan datos, a niveles distintos.

| Criterio | Conmutador | **Router** |
|---|---|---|
| Conecta | Máquinas de **una misma** red local | Redes **distintas** |
| Decide según | La dirección MAC | La dirección IP (la parte de red) |
| ¿Modifica la trama? | No, la reenvía tal cual | Sí: quita la trama y fabrica una nueva para la red siguiente |
| Ejemplo | Conectar los equipos de una oficina | Conectar la casa a Internet |

```text
misma red local:      A ---[conmutador]--- B
redes distintas:      A ---[conmutador]--- [router] ======== otra red
```

El router doméstico reúne los dos en un mismo aparato, con un [punto de acceso wifi](/?c=reseau&s=bases-et-reseau-local&p=wifi).

## Observar las tarjetas propias

El comando `ip`, en una [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) Linux, lista las tarjetas sin permisos especiales.

```bash
# -br: vista breve, una línea por tarjeta; link: las tarjetas de red
ip -br link
```

Ejemplo de salida (valores de documentación):

```text
lo    UNKNOWN  00:00:00:00:00:00 <LOOPBACK,UP,LOWER_UP>
eth0  UP       00:00:5e:00:53:10 <BROADCAST,MULTICAST,UP,LOWER_UP>
```

| Columna | Significado |
|---|---|
| `lo`, `eth0` | El nombre de la tarjeta; `lo` es el **bucle local**, una tarjeta virtual por la que la máquina se habla a sí misma |
| `UP`, `DOWN` | La tarjeta funciona o no; `UNKNOWN` es habitual en `lo` |
| `00:00:5e:...` | La dirección MAC |
| `<...>` | Indicadores: `UP` activada, `BROADCAST` capaz de difusión, `NO-CARRIER` (cuando aparece) ninguna señal en el medio |

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Creer que una MAC identifica a una persona | Se puede modificar por software | No usarla nunca sola para autorizar un acceso |
| Creer que la MAC viaja hasta el servidor | Cada router la sustituye | Buscarla solo en la red local |
| Confundir el puerto de un conmutador con el puerto de un programa | El primero es una toma, el segundo un número | Precisar de cuál se habla |
| Pensar que un conmutador oculta el tráfico a los vecinos | Inunda las direcciones desconocidas y la difusión | Cifrar los intercambios sensibles |

## Buenas prácticas

- Comprobar que la tarjeta está `UP` y sin `NO-CARRIER` antes de buscar más arriba (cable desconectado).
- Evitar unir entre sí dos puertos de un mismo conmutador: una trama de difusión puede entonces dar vueltas en bucle si el conmutador no sabe detectar ese caso.
- Etiquetar los cables de una red que se administra.

## Lo que hay que recordar

| Para recordar | Detalle |
|---|---|
| Trama | MAC de destino, MAC de origen, tipo, 46 a 1500 bytes de datos, FCS |
| MAC | 48 bits, local a la red |
| Conmutador | Aprende las MAC de origen, inunda cuando el destino es desconocido |
| Router | Conecta redes y decide según la dirección IP |
