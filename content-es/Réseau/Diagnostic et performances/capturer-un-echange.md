---
order: 1
---

# Observar un intercambio con tcpdump y Wireshark

Un programa solo dice «conexión imposible». Una **captura** (copia de los paquetes que pasan por una tarjeta de red) muestra lo que realmente salió y lo que volvió. Un **paquete** es un bloque de datos provisto de sus direcciones de origen y destino; la **tarjeta de red** es el componente, con cable o sin él, que conecta la máquina a la red.

| Herramienta | Forma | Uso típico |
|---|---|---|
| [`tcpdump`](https://www.tcpdump.org/manpages/tcpdump.1.html) | Comando de [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) | En un servidor, sin pantalla gráfica |
| [Wireshark](https://www.wireshark.org/docs/wsug_html_chunked/) | Ventana con menús | Explorar una captura paquete a paquete |

Las dos leen el mismo formato de archivo, **pcap** (un archivo de captura, extensión `.pcap`). Así, se puede capturar con una y leer con la otra.

## Capturar

Capturar exige permisos especiales, porque entonces se ven pasar los datos de otros programas. Sin ellos, en Linux:

```bash
# -i lo: escuchar la interfaz de bucle (la máquina que se habla a sí misma)
# -c 1 : detenerse tras un paquete
tcpdump -i lo -c 1
```

```text
tcpdump: lo: You don't have permission to perform this capture on that device
(socket: Operation not permitted)
```

Una **interfaz** es un punto de entrada de red de la máquina: `lo` es el bucle local (`127.0.0.1`), `eth0` un nombre habitual de tarjeta con cable.

Con permisos de administrador (`sudo`, que ejecuta un comando como administrador), los comandos siguientes **no se han vuelto a ejecutar** aquí.

```bash
# listar las interfaces en las que se puede capturar
sudo tcpdump -D

# mostrar en directo los paquetes del puerto 8495 en el bucle local
# -n: dejar las direcciones y los puertos en cifras, sin traducirlos a nombres
sudo tcpdump -i lo -n port 8495

# guardar 100 paquetes en un archivo, para leerlos más tarde
sudo tcpdump -i eth0 -c 100 -w captura.pcap

# volver a leer el archivo (sin permisos especiales si el archivo es suyo)
tcpdump -n -r captura.pcap
```

| Opción | Efecto ([manual](https://man7.org/linux/man-pages/man8/tcpdump.8.html)) |
|---|---|
| `-i` | Elegir la interfaz |
| `-n` | No traducir direcciones y puertos a nombres |
| `-c` | Detenerse tras ese número de paquetes |
| `-w` | Escribir los paquetes en un archivo |
| `-r` | Leer un archivo en lugar de escuchar la red |
| `-v` | Mostrar más detalles ([TTL](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#ttl), longitud, comprobaciones) |
| `-e` | Añadir la cabecera de la [trama](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs#la-trama-campo-a-campo) (direcciones MAC) |
| `-A` | Mostrar el contenido de los paquetes como texto |

Una **dirección MAC** es el identificador de una tarjeta de red en la red local. Una **cabecera** es la parte de un paquete que precede a los datos y dice a quién van.

En Wireshark se elige una interfaz en la lista de inicio para empezar la captura. En Linux, la captura pasa por un pequeño programa aparte, `dumpcap`, al que se le dan los permisos; no lance toda la interfaz gráfica como administrador ([permisos de captura](https://wiki.wireshark.org/CaptureSetup/CapturePrivileges)).

## Filtros

Una máquina intercambia datos sin parar. Un **filtro** conserva solo los paquetes que cumplen una condición. tcpdump y Wireshark no usan la misma escritura.

| Qué filtra | `tcpdump` ([sintaxis](https://www.tcpdump.org/manpages/pcap-filter.7.html)) | Visualización en Wireshark ([sintaxis](https://www.wireshark.org/docs/wsug_html_chunked/ChWorkBuildDisplayFilterSection.html)) |
|---|---|---|
| Una dirección | `host 192.168.1.1` | `ip.addr == 192.168.1.1` |
| Un puerto TCP | `tcp port 80` | `tcp.port == 80` |
| El DNS | `udp port 53` | `dns` |
| Las peticiones de conexión | `tcp[tcpflags] & tcp-syn != 0` | `tcp.flags.syn == 1` |
| Dos condiciones | `host 192.168.1.1 and udp` | `ip.addr == 192.168.1.1 and dns` |

**TCP** es el transporte que abre una conexión y reenvía lo que se pierde; **UDP** envía mensajes sin garantía; el **DNS** traduce un nombre a una dirección. `tcp-syn` designa la marca `SYN` (una casilla de la cabecera que pide abrir una [conexión TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#tres-intercambios)).

Wireshark tiene además un [**filtro de captura**](https://www.wireshark.org/docs/wsug_html_chunked/ChCapCaptureFilterSection.html), que se pone antes de capturar y usa la sintaxis de `tcpdump`. El **filtro de visualización** de la tabla, en cambio, oculta paquetes ya guardados sin eliminarlos.

## Leer un intercambio local

Sin permisos de administrador, se puede practicar con un archivo fabricado. El programa [Python](/?c=langages&s=python&p=python) (un lenguaje de programación) siguiente escribe `intercambio.pcap`: un falso intercambio del hilo conductor, con la consulta del nombre y después una página pedida por **HTTP** (el protocolo de las páginas web), en el puerto 80 y, por tanto, sin cifrar. **No** es una captura: las direcciones son valores de documentación.

```python
import socket
import struct

CLIENTE, ROUTER, SERVIDOR = "192.168.1.10", "192.168.1.1", "203.0.113.10"
MAC_CLIENTE, MAC_ROUTER = "00005e005310", "00005e005301"
SYN, ACK, PSH, FIN = 0x02, 0x10, 0x08, 0x01      # las marcas TCP

def ip(origen, destino, protocolo, contenido):
    """Envuelve el contenido en una cabecera IPv4 y luego en una cabecera Ethernet."""
    # struct.pack guarda números en bytes (un byte = 8 bits); TTL = 64
    cabecera = struct.pack("!BBHHHBBH4s4s", 0x45, 0, 20 + len(contenido), 0, 0, 64,
                           protocolo, 0, socket.inet_aton(origen),
                           socket.inet_aton(destino))
    # la trama va de la máquina al router, o del router a la máquina
    macs = MAC_ROUTER + MAC_CLIENTE if origen == CLIENTE else MAC_CLIENTE + MAC_ROUTER
    return bytes.fromhex(macs + "0800") + cabecera + contenido

def udp(origen, po, destino, pd, datos):
    """Un datagrama UDP (un mensaje) de origen:po hacia destino:pd."""
    cabecera = struct.pack("!HHHH", po, pd, 8 + len(datos), 0)
    return ip(origen, destino, 17, cabecera + datos)

def tcp(origen, po, destino, pd, seq, ack, marcas, datos=b""):
    """Un segmento TCP; la suma de control (contra errores) se queda a cero."""
    cabecera = struct.pack("!HHIIBBHHH", po, pd, seq, ack, 5 << 4, marcas, 64240, 0, 0)
    return ip(origen, destino, 6, cabecera + datos)

nombre = b"\x03www\x07exemple\x04test\x00"
pregunta = nombre + struct.pack("!HH", 1, 1)               # tipo A, clase Internet
consulta = struct.pack("!6H", 4242, 0x0100, 1, 0, 0, 0) + pregunta
respuesta = struct.pack("!6H", 4242, 0x8180, 1, 1, 0, 0) + pregunta
respuesta += struct.pack("!HHHIH", 0xC00C, 1, 1, 300, 4) + socket.inet_aton(SERVIDOR)
get = b"GET / HTTP/1.1\r\nHost: www.exemple.test\r\n\r\n"
ok = b"HTTP/1.1 200 OK\r\nContent-Length: 7\r\n\r\nsaludos"

c, s = (CLIENTE, 50000, SERVIDOR, 80), (SERVIDOR, 80, CLIENTE, 50000)
fin_get, fin_ok = 1 + len(get), 1 + len(ok)

# cada par: (instante en milisegundos, trama)
intercambio = [
    (0, udp(CLIENTE, 53124, ROUTER, 53, consulta)),
    (3, udp(ROUTER, 53, CLIENTE, 53124, respuesta)),
    (4, tcp(*c, 0, 0, SYN)),
    (24, tcp(*s, 0, 1, SYN | ACK)),
    (24, tcp(*c, 1, 1, ACK)),
    (25, tcp(*c, 1, 1, PSH | ACK, get)),
    (45, tcp(*s, 1, fin_get, ACK)),
    (47, tcp(*s, 1, fin_get, PSH | ACK, ok)),
    (47, tcp(*c, fin_get, fin_ok, ACK)),
    (48, tcp(*c, fin_get, fin_ok, FIN | ACK)),
    (68, tcp(*s, fin_ok, fin_get + 1, FIN | ACK)),
    (68, tcp(*c, fin_get + 1, fin_ok + 1, ACK)),
]

with open("intercambio.pcap", "wb") as archivo:
    # cabecera del formato pcap; el último número, 1, significa « Ethernet »
    archivo.write(struct.pack("<IHHiIII", 0xA1B2C3D4, 2, 4, 0, 0, 65535, 1))
    for instante, trama in intercambio:
        tamano = len(trama)
        archivo.write(struct.pack("<IIII", 1, instante * 1000, tamano, tamano) + trama)
```

Guárdelo con el nombre `fabricar.py` y luego:

```bash
# fabricar el archivo intercambio.pcap
python3 fabricar.py

# -n: cifras; -r: leer el archivo; -ttttt: tiempo transcurrido desde el primer paquete
tcpdump -n -r intercambio.pcap -ttttt
```

```text
reading from file intercambio.pcap, link-type EN10MB (Ethernet), snapshot length 65535
 00:00:00.000000 IP 192.168.1.10.53124 > 192.168.1.1.53: 4242+ A? www.exemple.test. (34)
 00:00:00.003000 IP 192.168.1.1.53 > 192.168.1.10.53124: 4242 1/0/0 A 203.0.113.10 (50)
 00:00:00.004000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [S], seq 0, win 64240, length 0
 00:00:00.024000 IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [S.], seq 0, ack 1, win 64240, length 0
 00:00:00.024000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [.], ack 1, win 64240, length 0
 00:00:00.025000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [P.], seq 1:43, ack 1, win 64240, length 42: HTTP: GET / HTTP/1.1
 00:00:00.045000 IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [.], ack 43, win 64240, length 0
 00:00:00.047000 IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [P.], seq 1:46, ack 43, win 64240, length 45: HTTP: HTTP/1.1 200 OK
 00:00:00.047000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [.], ack 46, win 64240, length 0
 00:00:00.048000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [F.], seq 43, ack 46, win 64240, length 0
 00:00:00.068000 IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [F.], seq 46, ack 44, win 64240, length 0
 00:00:00.068000 IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [.], ack 47, win 64240, length 0
```

Cada línea sigue el mismo modelo.

```text
 hora          IP  origen.puerto     >  destino.puerto : detalles
 00:00:00.004 IP 192.168.1.10.50000 > 203.0.113.10.80 : Flags [S], seq 0, ...
                 \__________/ \___/   \__________/ \_/
                  dirección   puerto    dirección  puerto
```

| Trozo | Significado |
|---|---|
| `4242+ A?` | Consulta DNS número 4242; `+` pide buscar la respuesta completa; `A?` pide la dirección IPv4 |
| `1/0/0` | 1 respuesta, 0 servidores autoritativos, 0 informaciones adicionales |
| `[S]`, `[S.]`, `[.]` | `SYN`, `SYN` con acuse de recibo (`ACK`, escrito `.`), solo acuse |
| `[P.]`, `[F.]` | Datos que transmitir de inmediato (`PSH`), fin del envío (`FIN`), con acuse |
| `seq 1:43` | Bytes 1 a 42 del envío ([números de secuencia](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#numeros-de-secuencia)) |
| `ack 43` | «He recibido todo hasta el 42, envía el 43» |
| `win 64240` | Espacio disponible en quien envía para recibir, en bytes |
| `length 42` | Número de bytes de datos |

Por defecto, `seq` y `ack` se cuentan desde el principio de la conexión y no con los valores reales; `-S` muestra los reales.

Tres lecturas inmediatas de este archivo:

| Observación | Lo que dice |
|---|---|
| `[S]`, `[S.]`, `[.]` | La conexión está abierta |
| 20 ms entre `[S]` y `[S.]` | Tiempo de ida y vuelta hasta el servidor |
| `HTTP: HTTP/1.1 200 OK` | El servidor ha aceptado la petición |

Y lo que se vería si fallara:

| Lo que se ve | Lectura probable |
|---|---|
| El `[S]` se repite sin respuesta | Paquete perdido, máquina apagada o filtro mudo ([reenvíos](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#cuando-la-peticion-queda-sin-respuesta)) |
| `[S]` y luego `[R.]` | Conexión rechazada: `R` (`RST`, reinicio), ningún programa en el puerto |
| La consulta DNS sin respuesta | No se llega al servidor de nombres |
| La conexión se abre, sale la petición, no vuelve nada | La avería está del lado de la aplicación |

Para conservar solo una parte, se añade un filtro al final del comando:

```bash
# solo los paquetes que llevan SYN (los dos primeros de la conexión)
tcpdump -n -r intercambio.pcap -t 'tcp[tcpflags] & tcp-syn != 0'
```

```text
reading from file intercambio.pcap, link-type EN10MB (Ethernet), snapshot length 65535
IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [S], seq 0, win 64240, length 0
IP 203.0.113.10.80 > 192.168.1.10.50000: Flags [S.], seq 0, ack 1, win 64240, length 0
```

Y `-A` muestra el texto transportado:

```bash
# hacia el puerto 80, paquetes de al menos 90 bytes (los que llevan la petición)
tcpdump -n -r intercambio.pcap -t -A 'dst port 80 and greater 90'
```

```text
reading from file intercambio.pcap, link-type EN10MB (Ethernet), snapshot length 65535
IP 192.168.1.10.50000 > 203.0.113.10.80: Flags [P.], seq 1:43, ack 1, win 64240, length 42: HTTP: GET / HTTP/1.1
E..R....@......
..q
.P.P........P.......GET / HTTP/1.1
Host: www.exemple.test
```

Las primeras líneas ilegibles son los bytes de las cabeceras, mostrados como texto. Después viene la petición.

Con Wireshark, abra `intercambio.pcap`: cada línea se puede pulsar y aparece detallada capa a capa. El menú `Analyze` y después [`Follow`](https://www.wireshark.org/docs/wsug_html_chunked/ChAdvFollowStreamSection.html) reúne en orden los datos de una conexión (**sin volver a ejecutar**: Wireshark no está instalado en la máquina de redacción).

En el puerto 443, el mismo intercambio iría cifrado con [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats): se verían las direcciones, los puertos y los tamaños, pero no la página pedida.

## Privacidad y autorización

Una captura contiene lo que la gente envía: nombres de los sitios pedidos y, sin cifrar, contraseñas o mensajes. Es un archivo sensible.

| Regla | Por qué |
|---|---|
| Capturar solo en las máquinas propias, o con autorización escrita | Escuchar la red ajena sin permiso no es una prueba ([marco legal](/?c=securite&s=cybersecurite&p=signaler-une-faille-trouvee)) |
| Filtrar ya al capturar (`host`, `port`) | No se conserva lo que no se necesita |
| No publicar nunca un `.pcap` en bruto | Puede contener credenciales y direcciones privadas |
| Eliminar el archivo después del diagnóstico | Una copia olvidada sigue siendo un [dato personal](/?c=securite&s=cybersecurite&p=donnees-personnelles-dans-les-journaux) que proteger |

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Capturar en la interfaz equivocada | Ningún paquete, y se concluye por error que nada sale | Comprobar la ruta con [`ip route get`](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage#leer-ip-route) |
| Buscar un intercambio local en `eth0` | Los intercambios con `127.0.0.1` pasan por `lo` | `-i lo` |
| Capturar sin filtro en un servidor cargado | Archivo enorme, difícil de leer | Filtro y `-c` |
| Creer que se ve el contenido de una página HTTPS | Está cifrado | Mirar del lado de la aplicación (registros, herramientas del navegador) |
| Lanzar toda la interfaz de Wireshark con `sudo` | Un programa complejo recibe todos los permisos | Dar los permisos solo a `dumpcap` |

## Buenas prácticas

- Anotar la hora y el filtro con cada captura.
- Capturar en los dos lados (cliente y servidor) cuando se pueda: se ve dónde desaparece el paquete.
- Practicar en el bucle local con un servidor propio.

## Lo que hay que recordar

| Para recordar | Detalle |
|---|---|
| Captura | Copia de los paquetes, en formato pcap |
| Permisos | Necesarios para capturar, no para leer un archivo |
| Línea de tcpdump | Origen, destino, marcas, números, tamaño |
| Filtros | Dos sintaxis: tcpdump y visualización de Wireshark |
| Prudencia | Autorización, filtro, eliminación |
