---
order: 4
---

# Hacer hablar a dos programas

Este capítulo hace dialogar a dos programas de una misma máquina, primero en **UDP** (mensajes separados, sin garantía) y después en **TCP** (flujo fiable). Los programas están escritos en [Python](/?c=langages&s=python&p=python), un lenguaje de programación, con su módulo [`socket`](https://docs.python.org/3/library/socket.html) incluido de serie.

| Elemento | Elección |
|---|---|
| Dirección | `127.0.0.1`, el [bucle local](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#puerto-localhost-dos-nociones-que-conocer): nada sale de la máquina |
| Puertos | 8471 (UDP), 8472 (TCP) |
| Ejecución | Dos [terminales](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal): primero el servidor y luego el cliente |

En una red real solo cambia la dirección: el cliente apuntaría a `203.0.113.10` en lugar de a `127.0.0.1`.

## Un datagrama UDP

Un **datagrama** es un mensaje autónomo: sale sin conexión previa ([RFC 768](https://www.rfc-editor.org/rfc/rfc768), un documento oficial de Internet). Su cabecera cabe en cuatro campos.

```text
 +----------------+------------------+
 | puerto origen  |  puerto destino  |
 +----------------+------------------+
 |    longitud    | suma comprobación|   después los datos
 +----------------+------------------+
      (cada campo ocupa 16 bits, es decir, 8 bytes en total)
```

La **suma de comprobación** es un valor calculado que detecta una alteración.

El servidor, `servidor_udp.py`:

```python
import socket                                   # biblioteca estándar de sockets

with socket.socket(socket.AF_INET,              # AF_INET: direcciones IPv4
                   socket.SOCK_DGRAM) as toma:  # SOCK_DGRAM: datagramas, o sea UDP
    toma.bind(("127.0.0.1", 8471))              # reservar la dirección y el puerto
    toma.settimeout(30)                         # abandonar tras 30 segundos de silencio
    print("servidor UDP a la espera en 127.0.0.1:8471", flush=True)

    datos, cliente = toma.recvfrom(2048)        # un datagrama y la dirección del emisor
    print("recibido:", datos.decode())          # bytes recibidos, traducidos a texto
    toma.sendto(b"bien recibido", cliente)      # responder a esa dirección
```

El cliente, `cliente_udp.py`:

```python
import socket                                   # biblioteca estándar de sockets

with socket.socket(socket.AF_INET,              # AF_INET: direcciones IPv4
                   socket.SOCK_DGRAM) as toma:  # SOCK_DGRAM: UDP
    toma.settimeout(2)                          # no esperar más de 2 segundos
    toma.sendto(b"hola", ("127.0.0.1", 8471))   # enviar, sin conexión previa
    print("mi puerto:", toma.getsockname()[1])  # puerto elegido por el sistema

    datos, servidor = toma.recvfrom(2048)       # esperar la respuesta
    print("respuesta:", datos.decode(), "de", servidor)
```

Comandos:

```bash
python3 servidor_udp.py   # terminal 1
python3 cliente_udp.py    # terminal 2
```

Salida del terminal 1:

```text
servidor UDP a la espera en 127.0.0.1:8471
recibido: hola
```

Salida del terminal 2 (el puerto cambia de una ejecución a otra):

```text
mi puerto: 60844
respuesta: bien recibido de ('127.0.0.1', 8471)
```

`b"hola"` es una serie de bytes, no un texto: [la red solo transporta bytes](/?c=donnees&s=representation-des-donnees&p=encodage-des-textes). `encode()` y `decode()` hacen la traducción.

## Un flujo TCP

TCP exige primero una [conexión](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp). Después el servidor obtiene **un socket por cliente**, distinto del que escucha.

| Paso | Servidor | Cliente |
|---|---|---|
| 1 | `socket`, `bind`, `listen` | |
| 2 | `accept` (espera) | `connect` |
| 3 | `recv` y luego `sendall` | `sendall` y luego `recv` |
| 4 | `close` | `close` |

El servidor, `servidor_tcp.py`:

```python
import socket                                   # biblioteca estándar de sockets

with socket.socket(socket.AF_INET,              # IPv4
                   socket.SOCK_STREAM) as escucha:  # SOCK_STREAM: flujo de bytes, o sea TCP
    escucha.setsockopt(socket.SOL_SOCKET,       # ajuste del propio socket:
                       socket.SO_REUSEADDR, 1)  # poder relanzar el servidor sin esperar
    escucha.bind(("127.0.0.1", 8472))           # reservar la dirección y el puerto
    escucha.listen()                            # aceptar peticiones de conexión
    escucha.settimeout(30)                      # abandonar tras 30 segundos sin cliente
    print("servidor TCP a la escucha en 127.0.0.1:8472", flush=True)

    conexion, cliente = escucha.accept()        # socket nuevo, propio de este cliente
    with conexion:                              # se cierra al salir del bloque
        conexion.settimeout(30)                 # límite de las lecturas de esta conexión
        recibido = b""                          # búfer: los bytes ya llegados
        while trozo := conexion.recv(1024):     # b"" significa: el cliente ha terminado
            print("trozo de", len(trozo), "bytes")
            recibido += trozo                   # acumular
        print("mensaje completo:", recibido.decode())
        conexion.sendall(b"bien recibido")      # sendall envía todo
```

| Notación | Sentido |
|---|---|
| `with ... as escucha` | El socket se cierra automáticamente al final del bloque |
| `while trozo := ...` | Guardar el resultado en `trozo` y seguir mientras no esté vacío |
| `recv(1024)` | Leer **como máximo** 1024 bytes |

El cliente, `cliente_tcp.py`:

```python
import socket                                   # biblioteca estándar de sockets

# create_connection crea el socket TCP y se conecta, con un límite de 5 segundos
with socket.create_connection(("127.0.0.1", 8472), timeout=5) as toma:
    print("mi puerto:", toma.getsockname()[1])  # puerto elegido por el sistema
    toma.sendall(b"hola, ")                     # primer envío
    toma.sendall(b"servidor")                   # segundo envío, mismo flujo
    toma.shutdown(socket.SHUT_WR)               # «he terminado de enviar»

    respuesta = b""                             # búfer de la respuesta
    while trozo := toma.recv(1024):             # leer hasta que el servidor cierre
        respuesta += trozo
    print("respuesta:", respuesta.decode())
```

Salida del servidor:

```text
servidor TCP a la escucha en 127.0.0.1:8472
trozo de 14 bytes
mensaje completo: hola, servidor
```

Salida del cliente:

```text
mi puerto: 45436
respuesta: bien recibido
```

El cliente ha hecho **dos** envíos, el servidor ha recibido **un** trozo de 14 bytes. `shutdown(SHUT_WR)` envía el `FIN`: sin él, el servidor seguiría esperando el resto y el cliente la respuesta.

## Fronteras de los mensajes

La diferencia esencial entre los dos transportes: UDP mantiene separados los mensajes, TCP solo conserva el **orden de los bytes**. Este programa envía lo mismo de las dos formas.

```python
import socket                                    # sockets

direccion = ("127.0.0.1", 8473)

# UDP: dos envíos
with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as receptor, \
        socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as emisor:
    receptor.bind(direccion)
    receptor.settimeout(2)
    emisor.sendto(b"un", direccion)
    emisor.sendto(b"dos", direccion)
    print("UDP:", receptor.recv(1024), receptor.recv(1024))
    emisor.sendto(b"abcdefgh", direccion)        # 8 bytes
    emisor.sendto(b"xy", direccion)
    print("búfer demasiado pequeño:", receptor.recv(4), receptor.recv(4))

# TCP: dos envíos
with socket.create_server(direccion) as escucha, \
        socket.create_connection(direccion, timeout=2) as emisor:
    receptor, _ = escucha.accept()
    with receptor:
        receptor.settimeout(2)
        emisor.sendall(b"un")
        emisor.sendall(b"dos")
        emisor.shutdown(socket.SHUT_WR)          # nada más que enviar
        recibido = b""
        while trozo := receptor.recv(1024):
            recibido += trozo
        print("TCP:", recibido)
```

```text
UDP: b'un' b'dos'
búfer demasiado pequeño: b'abcd' b'xy'
TCP: b'undos'
```

| Observación | Explicación |
|---|---|
| UDP devuelve `un` y luego `dos` | Un datagrama por lectura |
| `efgh` ha desaparecido | Un datagrama mayor que el **búfer** (la zona de memoria donde `recv` deja los bytes, aquí 4) se trunca y el resto se descarta ([`recv`](https://man7.org/linux/man-pages/man2/recv.2.html)) |
| TCP devuelve `undos` | Ninguna frontera: le toca a la aplicación marcarla |

Un datagrama tiene además un tamaño máximo: 65507 bytes de datos en IPv4 (el paquete ocupa 65535 como máximo, menos 20 de cabecera IP y 8 de cabecera UDP). Con 65508, Python responde `[Errno 90] Message too long`. En una red real, por encima de la [MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation) el paquete se trocea, y perder un trozo lo pierde todo: conviene quedarse por debajo de ese tamaño.

### Marcar los mensajes en un flujo TCP

| Método | Principio | Límite |
|---|---|---|
| Separador | Terminar cada mensaje con un carácter, a menudo un salto de línea | El mensaje no debe contenerlo |
| Longitud por delante | Enviar primero el tamaño y después el contenido | Hay que limitar el tamaño anunciado |
| Una conexión por mensaje | El cierre marca el final | Cuesta una apertura cada vez |

El segundo método, completo. `socketpair` proporciona dos sockets ya conectados, cómodos para probar sin servidor.

```python
import socket                                    # sockets
import struct                                    # convertir un número en bytes


def enviar_mensaje(toma, texto):
    """Envía un texto precedido de su longitud."""
    datos = texto.encode()                       # el texto se convierte en bytes
    cabecera = struct.pack("!I", len(datos))     # longitud en 4 bytes, orden de red
    toma.sendall(cabecera + datos)               # cabecera y después contenido


def recibir_exactamente(toma, tamano):
    """Lee exactamente `tamano` bytes de un flujo TCP."""
    recibido = b""
    while len(recibido) < tamano:                 # un solo recv puede dar menos
        trozo = toma.recv(tamano - len(recibido)) # nunca leer más allá del mensaje
        if not trozo:                             # b"": conexión cerrada demasiado pronto
            raise ConnectionError("flujo cortado antes del final del mensaje")
        recibido += trozo
    return recibido


def recibir_mensaje(toma):
    """Lee un mensaje: primero su longitud y después su contenido."""
    (longitud,) = struct.unpack("!I", recibir_exactamente(toma, 4))
    if longitud > 1_000_000:                     # límite: la longitud viene del otro extremo
        raise ValueError("mensaje demasiado grande")
    return recibir_exactamente(toma, longitud).decode()


a, b = socket.socketpair()                       # dos sockets conectados, para la prueba
with a, b:
    a.settimeout(2)
    b.settimeout(2)
    enviar_mensaje(a, "un")                      # dos envíos seguidos
    enviar_mensaje(a, "dos")
    print(recibir_mensaje(b))                    # dos mensajes bien separados
    print(recibir_mensaje(b))
```

```text
un
dos
```

`"!I"` pide a [`struct`](https://docs.python.org/3/library/struct.html) un entero positivo en 4 bytes, en el orden de la red (primero el byte de mayor peso, el más grande). Aquí `socketpair` conecta los sockets dentro de la máquina sin pasar por TCP; las tres funciones se usan tal cual en una conexión TCP.

## Tiempos de espera

Por defecto, `recv` y `accept` esperan **sin límite**. `settimeout` acota la espera y se lanza un error al vencer. Esto es lo que ocurre cuando ningún programa escucha en el puerto de destino.

```python
import socket                                    # sockets

direccion = ("127.0.0.1", 8476)                  # ningún programa escucha este puerto

try:
    socket.create_connection(direccion, timeout=2)
except ConnectionRefusedError as error:
    print("TCP:", error)

with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as toma:
    toma.settimeout(1)
    toma.sendto(b"x", direccion)                 # ningún error al enviar
    try:
        toma.recvfrom(100)
    except TimeoutError as error:
        print("UDP:", error)

with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as toma:
    toma.settimeout(1)
    toma.connect(direccion)                      # fija el interlocutor, sin enviar nada
    toma.send(b"x")
    try:
        toma.recv(100)
    except ConnectionRefusedError as error:
        print("UDP tras connect:", error)
```

```text
TCP: [Errno 111] Connection refused
UDP: timed out
UDP tras connect: [Errno 111] Connection refused
```

| Caso | Por qué |
|---|---|
| TCP rechazado | La máquina responde con un [`RST`](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#reinicio-y-time-wait) |
| UDP mudo | El envío siempre tiene éxito; el mensaje [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp) «puerto inaccesible» no se notifica a un socket sin interlocutor |
| UDP tras `connect` | El socket tiene un interlocutor fijo: el sistema le notifica el error (comprobado en Linux) |

Con UDP nada garantiza la llegada: le toca al programa reenviar tras un plazo, un número limitado de veces, y reconocer una respuesta duplicada (por ejemplo, con un número en cada mensaje). También debe moderar su ritmo, porque UDP no tiene ningún [control de congestión](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#control-de-congestion) ([RFC 8085](https://www.rfc-editor.org/rfc/rfc8085)).

Los servidores de arriba atienden a **un solo** cliente y se detienen. Para atender a varios: la [multiplexación](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante#la-multiplexion-de-e-s-vigilar-varios-sockets-a-la-vez), los [hilos](/?c=langages&s=c&p=threads) (varios hilos de ejecución en un programa) o [procesos](/?c=langages&s=c&p=processus) separados.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Un `recv` = un mensaje | TCP no conserva ninguna frontera | Separador o longitud por delante, y bucle de lectura |
| `send` en lugar de `sendall` | `send` puede enviar solo una parte | Usar `sendall` |
| Olvidar el caso `b""` | El bucle gira sin fin tras el cierre | Salir cuando `recv` devuelva una secuencia vacía |
| Ningún límite de tiempo | El programa se queda bloqueado para siempre | `settimeout` en cada socket |
| Fiarse de una longitud recibida | Un interlocutor puede anunciar miles de millones de bytes | Limitarla antes de leer |
| Esperar una respuesta UDP sin reenviar | Un datagrama puede perderse | Plazo y después reenvío limitado |
| Enviar datos sensibles en claro | Ni TCP ni UDP cifran | Cifrar con [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), la capa de cifrado de la web |

## Buenas prácticas

- Cerrar los sockets con `with`.
- Escribir el protocolo antes que el código: quién habla primero, dónde acaba un mensaje, cuánto esperar.
- Probar con mensajes cortados en varios envíos y mayores que el búfer de lectura.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| UDP | `sendto` / `recvfrom`, un mensaje por lectura, sin garantía |
| TCP | `connect` / `accept` y después un flujo sin fronteras |
| Fin de un flujo | `recv` devuelve una secuencia vacía |
| Siempre | Un tiempo de espera y un límite en los tamaños |
