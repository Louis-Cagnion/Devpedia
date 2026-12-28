---
order: 2
---

# Abrir y cerrar una conexión TCP

**TCP** (*Transmission Control Protocol*) es el transporte fiable de Internet ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293), un documento oficial). Antes del primer byte útil, los dos lados se ponen de acuerdo; al final, cada uno anuncia que ha terminado. Este capítulo sigue la conexión entre el cliente `192.168.1.10` y el servidor `203.0.113.10`, puerto 443.

## Tres intercambios

TCP divide los datos en **segmentos**: bloques precedidos de una [cabecera](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip#el-encapsulado-en-el-hilo-conductor) (la información de control). La cabecera contiene **indicadores** (*flags*), casillas a 0 o 1.

| Indicador | Sentido |
|---|---|
| `SYN` | *Synchronize*: abrir, anunciando el número de partida |
| `ACK` | *Acknowledgment*: acusar recibo |
| `FIN` | Nada más que enviar por este lado |
| `RST` | *Reset*: abandonar de inmediato |

Cada byte enviado tiene un **número de secuencia**. Cada lado elige un número de partida y se lo comunica al otro: es la función de la apertura, llamada **saludo en tres pasos** (*three-way handshake*).

```text
 cliente 192.168.1.10                            servidor 203.0.113.10:443
   SYN-SENT     ----- SYN, seq=100 --------------->   (a la escucha: LISTEN)
                <---- SYN+ACK, seq=300, ack=101 ---   SYN-RECEIVED
   ESTABLISHED  ----- ACK, seq=101, ack=301 ------>   ESTABLISHED
```

Los números 100 y 300 son los del ejemplo de la RFC 9293; en realidad se eligen de forma impredecible. `ack=101` significa «ahora espero el byte 101»: el `SYN` cuenta como un número.

| Paso | Mensaje | Qué sabe quien lo recibe |
|---|---|---|
| 1 | `SYN` | El servidor conoce el número de partida del cliente |
| 2 | `SYN+ACK` | El cliente sabe que el servidor lo ha oído, y conoce su número |
| 3 | `ACK` | El servidor sabe que el cliente lo ha oído |

Hacen falta tres mensajes para que **cada uno** esté seguro de que su número se ha recibido. Este mecanismo evita además que un viejo `SYN` extraviado abra una conexión por error.

## Cierre

Cada sentido se cierra **por separado**: un lado puede haber terminado de enviar y seguir recibiendo.

```text
 lado que cierra primero                                otro lado
   FIN-WAIT-1   ----- FIN ----------------------------->
                <---- ACK ------------------------------   CLOSE-WAIT
   FIN-WAIT-2        (el otro lado aún puede enviar datos)
                <---- FIN ------------------------------   LAST-ACK
   TIME-WAIT    ----- ACK ----------------------------->   cerrado
```

El lado que cierra primero se llama **activo**, el otro **pasivo**. El `ACK` y el `FIN` del lado pasivo pueden viajar en el mismo segmento.

## Los estados

En todo momento, cada extremo está en un **estado** ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293)).

| Estado | Significado |
|---|---|
| `LISTEN` | Servidor a la espera de una petición |
| `SYN-SENT` | Petición enviada, aún sin respuesta |
| `SYN-RECEIVED` | Petición recibida, respuesta enviada, se espera el `ACK` |
| `ESTABLISHED` | Conexión abierta, los datos circulan |
| `FIN-WAIT-1` | Hemos enviado `FIN`, aún sin acuse |
| `FIN-WAIT-2` | Nuestro `FIN` está acusado, esperamos el del otro |
| `CLOSE-WAIT` | El otro ha cerrado; **nuestro programa** aún no ha cerrado |
| `CLOSING` | Los dos han cerrado a la vez |
| `LAST-ACK` | Esperamos el acuse de nuestro `FIN` |
| `TIME-WAIT` | Se espera antes de olvidar la conexión |
| `CLOSED` | Ya no hay conexión |

Se pueden observar en la propia máquina. Este programa [Python](/?c=langages&s=python&p=python) abre una conexión consigo mismo, en `127.0.0.1` (la máquina se habla a sí misma), y muestra la salida de [`ss`](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#leer-ss) en cada paso.

```python
import socket                                    # sockets
import subprocess                                # ejecutar otro comando
import time                                      # esperar

direccion = ("127.0.0.1", 8474)


def mostrar(titulo):
    """Muestra las líneas de `ss` que corresponden al puerto 8474."""
    time.sleep(0.2)                              # dejar que lleguen los segmentos
    print("#", titulo, flush=True)
    subprocess.run("ss -tan | grep :8474", shell=True)


escucha = socket.create_server(direccion)        # socket, bind y listen en una llamada
cliente = socket.create_connection(direccion, timeout=2)
servidor, _ = escucha.accept()
mostrar("conexión abierta")
cliente.close()                                  # el cliente cierra primero
mostrar("el cliente ha cerrado")
servidor.close()                                 # el servidor cierra a su vez
mostrar("los dos han cerrado")
escucha.close()
```

Salida (columnas compactadas; el puerto `52878` del cliente lo elige el sistema y cambia cada vez):

```text
# conexión abierta
LISTEN     0  128  127.0.0.1:8474    0.0.0.0:*
ESTAB      0  0    127.0.0.1:52878   127.0.0.1:8474
ESTAB      0  0    127.0.0.1:8474    127.0.0.1:52878
# el cliente ha cerrado
LISTEN     0  128  127.0.0.1:8474    0.0.0.0:*
FIN-WAIT-2 0  0    127.0.0.1:52878   127.0.0.1:8474
CLOSE-WAIT 1  0    127.0.0.1:8474    127.0.0.1:52878
# los dos han cerrado
LISTEN     0  128  127.0.0.1:8474    0.0.0.0:*
TIME-WAIT  0  0    127.0.0.1:52878   127.0.0.1:8474
```

`ss` escribe `ESTAB` por `ESTABLISHED`. Una conexión entre dos programas de la misma máquina aparece dos veces, una por cada extremo.

## Cuando la petición queda sin respuesta

Si el `SYN` no obtiene nada (máquina apagada, filtro que descarta en silencio, cola de espera llena), el cliente lo **reenvía**, a intervalos cada vez más largos, y luego abandona. Este programa llena la cola de un servidor que no acepta nada y observa después una segunda petición.

```python
import socket                                    # sockets
import subprocess                                # ejecutar otro comando
import time                                      # esperar

direccion = ("127.0.0.1", 8477)

escucha = socket.create_server(direccion, backlog=0)  # cola de espera reducida al mínimo
primero = socket.create_connection(direccion, timeout=2)  # llena la cola
segundo = socket.socket()
segundo.setblocking(False)                       # no esperar el resultado
segundo.connect_ex(direccion)                    # petición de conexión sin respuesta
for pausa in (0.5, 3, 4):                        # observar a los 0,5, 3,5 y 7,5 segundos
    time.sleep(pausa)
    subprocess.run("ss -tano | grep SYN-SENT | grep :8477", shell=True)
segundo.close()
primero.close()
escucha.close()
```

```text
SYN-SENT 0 1  127.0.0.1:50732  127.0.0.1:8477  timer:(on,494ms,0)
SYN-SENT 0 1  127.0.0.1:50732  127.0.0.1:8477  timer:(on,552ms,3)
SYN-SENT 0 1  127.0.0.1:50732  127.0.0.1:8477  timer:(on,3.636ms,6)
```

`-o` añade el **temporizador**: `(on, tiempo restante, número de reenvíos)`. El punto de `3.636ms` separa aquí los segundos de los milisegundos, es decir, unos 3,6 segundos. El contador de reenvíos pasa de 0 a 3 y luego a 6. Linux empieza con algunos reenvíos a intervalo fijo (ajuste `tcp_syn_linear_timeouts`) y después duplica la espera; por defecto reenvía 6 veces además de esas 4, y abandona al cabo de 131 segundos (ajuste `tcp_syn_retries`, [documentación del núcleo](https://docs.kernel.org/networking/ip-sysctl.html)).

Por tanto, un programa nunca debe esperar una conexión sin un **tiempo límite** (ver [los tiempos de espera](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#tiempos-de-espera)).

## Reinicio y `TIME-WAIT`

### `RST`

Un segmento `RST` corta la conexión sin ceremonia.

| Situación | Qué ve el programa |
|---|---|
| Ningún programa escucha en el puerto pedido: la máquina responde `RST` | `Connection refused` |
| El otro lado abandona una conexión abierta | `Connection reset by peer` |

La diferencia con una falta de respuesta es clara: `refused` llega de inmediato, el silencio termina en un tiempo agotado.

### `TIME-WAIT`

El lado que cierra primero se queda en `TIME-WAIT`, por dos razones.

| Razón | Detalle |
|---|---|
| El último `ACK` puede perderse | El otro lado reenvía entonces su `FIN`; hay que poder responder |
| Pueden circular segmentos retrasados | No deben confundirse con los de una nueva conexión |

La RFC 9293 fija la duración en dos veces la **MSL** (*Maximum Segment Lifetime*, vida máxima de un segmento en la red), que toma igual a 2 minutos. En la máquina Linux usada aquí, el temporizador parte de 60 segundos:

```bash
# -o: mostrar los temporizadores; ejecutar justo después de cerrar una conexión
ss -tano | grep 127.0.0.1:8478
```

```text
TIME-WAIT 0  0  127.0.0.1:8478  127.0.0.1:42748  timer:(timewait,59sec,0)
```

Consecuencia práctica: relanzar un servidor justo después de pararlo puede fallar. El ajuste `SO_REUSEADDR` del socket lo permite. En Linux, debe estar activado en el socket antiguo **y** en el nuevo. El programa siguiente lo muestra.

```python
import socket                                    # sockets

direccion = ("127.0.0.1", 8478)

escucha = socket.create_server(direccion)        # activa SO_REUSEADDR en Linux
cliente = socket.create_connection(direccion, timeout=2)
servidor, _ = escucha.accept()
servidor.close()                                 # el servidor cierra primero
cliente.recv(10)                                 # el cliente constata el fin y cierra
cliente.close()
escucha.close()

sin = socket.socket()                            # relanzamiento sin el ajuste
try:
    sin.bind(direccion)
except OSError as error:
    print("sin SO_REUSEADDR:", error)
sin.close()

with socket.create_server(direccion):            # relanzamiento con el ajuste
    print("con SO_REUSEADDR: puerto recuperado")
```

```text
sin SO_REUSEADDR: [Errno 98] Address already in use
con SO_REUSEADDR: puerto recuperado
```

`create_server` es una función de la [biblioteca estándar de Python](https://docs.python.org/3/library/socket.html#socket.create_server): ella misma activa `SO_REUSEADDR` en Linux.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| `CLOSE-WAIT` que se acumulan | El programa no llama a `close` tras la marcha del otro | Cerrar el socket en cuanto la lectura señale el fin (bloque `with`) |
| Tomar `TIME-WAIT` por una avería | Es el estado normal del lado que ha cerrado primero | Dejarlo, y activar `SO_REUSEADDR` en un servidor |
| Confundir «rechazado» y «sin respuesta» | `RST` inmediato frente a silencio | Leer el mensaje exacto antes de diagnosticar |
| Esperar una conexión sin límite | El sistema insiste más de dos minutos | Poner siempre un tiempo límite |
| Abrir una conexión por cada mensaje pequeño | Cada apertura cuesta una ida y vuelta antes de los datos | Reutilizar la conexión |

## Buenas prácticas

- Cerrar cada socket en un bloque `with` (o el equivalente del lenguaje).
- Dejar que el cliente cierre primero cuando el protocolo lo permita: el `TIME-WAIT` se queda en su lado.
- Vigilar el número de `CLOSE-WAIT` de un servidor: su aumento indica un cierre olvidado.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Apertura | `SYN`, `SYN+ACK`, `ACK` |
| Cierre | Un `FIN` y un `ACK` por sentido |
| `CLOSE-WAIT` | Le toca cerrar a nuestro programa |
| `TIME-WAIT` | Espera voluntaria del lado activo |
| `RST` | Corte inmediato, puerto cerrado incluido |
