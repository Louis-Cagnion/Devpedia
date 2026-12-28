---
order: 3
---

# Acuses, retransmisiones y tasa de transferencia de TCP

[IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets) puede perder, duplicar o desordenar los paquetes. **TCP** (el transporte fiable) arregla todo eso sin que el programa lo note, y además regula la velocidad de envío. Este capítulo parte de una [conexión ya abierta](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp).

## Números de secuencia

Cada **byte** (8 bits) del flujo tiene un número. Un **segmento** (bloque TCP) anuncia el número de su primer byte ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293), un documento oficial de Internet). El destinatario vuelve a ordenar los bloques y elimina los duplicados.

```text
 flujo que enviar:  bytes 101 ............................................. 3100
                    [ segmento seq=101 ][ segmento seq=1101 ][ segmento seq=2101 ]
                         1000 bytes           1000 bytes          1000 bytes
```

El tamaño máximo de los datos de un segmento es el **MSS** (*Maximum Segment Size*): 1460 bytes en una red [Ethernet](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) con IPv4 (ver [la MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation), el tamaño máximo de un paquete). Los ejemplos siguientes toman 1000 para simplificar.

## Acuses

El destinatario devuelve un **acuse de recibo** (`ACK`): el número del **siguiente byte esperado**. Es **acumulativo**: `ack=2101` quiere decir «lo tengo todo hasta el 2100».

```text
 emisor                                     receptor
   seq=101   (1000 bytes)   ------------->
   seq=1101  (1000 bytes)   ------------->
                            <-------------  ack=2101
```

| Mecanismo | Qué hace |
|---|---|
| Acuse retardado | El receptor no acusa cada segmento: al menos uno de cada dos llenos, y en menos de 500 ms ([RFC 5681](https://www.rfc-editor.org/rfc/rfc5681)) |
| Acuse selectivo (**SACK**) | Señala además los bloques recibidos después de un hueco ([RFC 2018](https://www.rfc-editor.org/rfc/rfc2018)) |

Sin SACK, el emisor solo se entera de una pérdida por cada ida y vuelta. Con él, reenvía únicamente lo que falta.

## Retransmisión

El emisor guarda una copia de todo lo que no se ha acusado. La reenvía en dos casos.

### El temporizador expira

El **RTT** (*Round-Trip Time*) es el tiempo de una ida y vuelta. TCP lo mide continuamente, suaviza su valor y su variación, y de ahí obtiene el **RTO** (*Retransmission TimeOut*), el plazo a partir del cual un segmento se da por perdido ([RFC 6298](https://www.rfc-editor.org/rfc/rfc6298)).

| Regla de la RFC 6298 | Detalle |
|---|---|
| Antes de cualquier medida | RTO de 1 segundo |
| Tras medir | RTO = RTT suavizado + 4 veces la variación |
| Mínimo recomendado | 1 segundo (Linux baja más: unos 0,2 s observados más abajo) |
| Cada expiración | El RTO se **duplica** |
| Medida | Nunca sobre un segmento retransmitido: no se sabe a qué copia responde el acuse (algoritmo de Karn) |

Linux abandona una conexión abierta tras 15 retransmisiones sin acuse (ajuste `tcp_retries2`, [documentación del núcleo](https://docs.kernel.org/networking/ip-sysctl.html), siendo el núcleo el corazón del sistema), es decir, al menos 924 segundos.

### Tres acuses idénticos

Si un segmento se pierde pero los siguientes llegan, el receptor repite el mismo acuse con cada uno. Al **tercer acuse duplicado**, el emisor reenvía sin esperar al temporizador: es la **retransmisión rápida** (*fast retransmit*, [RFC 5681](https://www.rfc-editor.org/rfc/rfc5681)).

```text
 seq=101   ---->                    <---- ack=1101
 seq=1101  ----X  (perdido)
 seq=2101  ---->                    <---- ack=1101   (duplicado 1)
 seq=3101  ---->                    <---- ack=1101   (duplicado 2)
 seq=4101  ---->                    <---- ack=1101   (duplicado 3)
 seq=1101  ----> (reenviado)        <---- ack=5101
```

## Control de flujo

Protege al **receptor**: un emisor rápido no debe desbordar a un programa que lee despacio. Cada acuse anuncia una **ventana** (*window*): el número de bytes que el receptor todavía acepta.

| Elemento | Valor |
|---|---|
| Campo ventana | 16 bits, o sea, 65535 como máximo |
| Opción de ampliación (*window scale*) | Multiplica por 2 elevado a n, con n de 0 a 14, es decir, cerca de 1 GiB (unos mil millones de bytes) como máximo ([RFC 7323](https://www.rfc-editor.org/rfc/rfc7323)) |
| Ventana a 0 | El emisor se detiene y después envía **sondas** periódicas para saber cuándo vuelve a abrirse |

Se puede ver: este programa [Python](/?c=langages&s=python&p=python) envía sin que nadie lea.

```python
import socket                                    # sockets
import subprocess                                # ejecutar otro comando
import time                                      # esperar

direccion = ("127.0.0.1", 8475)

escucha = socket.create_server(direccion)
emisor = socket.create_connection(direccion, timeout=2)
receptor, _ = escucha.accept()                   # este lado no lee nada
emisor.setblocking(False)                        # send falla en lugar de esperar

aceptado = 0
try:
    while True:
        aceptado += emisor.send(b"x" * 65536)    # llenar mientras se acepte
except BlockingIOError:                          # ya no hay sitio
    print("aceptado antes del bloqueo:", aceptado, "bytes", flush=True)
time.sleep(1)
subprocess.run("ss -tano | grep :8475 | grep ESTAB", shell=True)

receptor.settimeout(1)
leido = 0
try:
    while True:
        leido += len(receptor.recv(65536))       # el receptor por fin se pone a leer
except TimeoutError:                             # nada durante 1 segundo
    print("leído:", leido, "bytes", flush=True)
emisor.close()
receptor.close()
escucha.close()
```

Salida en la máquina Linux de prueba (los tamaños dependen de los ajustes del sistema):

```text
aceptado antes del bloqueo: 2612608 bytes
ESTAB 0  2485440  127.0.0.1:51740  127.0.0.1:8475  timer:(persist,693ms,1)
ESTAB 127168  0   127.0.0.1:8475   127.0.0.1:51740
leído: 2612608 bytes
```

| Fragmento | Sentido |
|---|---|
| `2485440` (2.ª columna, Send-Q) | Bytes que el emisor aún conserva: enviados o no, sin acusar |
| `127168` (Recv-Q) | Bytes llegados al receptor, aún sin leer |
| `persist` | Temporizador de las sondas de ventana nula |
| `leído` igual a `aceptado` | No se ha perdido nada: el envío solo se ha frenado |

## Control de congestión

Protege la **red**: los enrutadores sobrecargados descartan paquetes. El emisor mantiene un segundo límite, la **ventana de congestión** (`cwnd`, *congestion window*), que ajusta según las pérdidas. Nunca envía más que el menor de los dos: la ventana del receptor y `cwnd` ([RFC 5681](https://www.rfc-editor.org/rfc/rfc5681)).

| Fase | Cuándo | Evolución de `cwnd` |
|---|---|---|
| Arranque lento (*slow start*) | Al principio, por debajo del umbral `ssthresh` | Crece como máximo un segmento por acuse: aproximadamente el doble en cada ida y vuelta |
| Evitación de la congestión | Por encima del umbral | Crece aproximadamente un segmento por ida y vuelta |
| Tres acuses duplicados | Probable pérdida aislada | El umbral pasa a ser la mitad de los datos en camino, y `cwnd` arranca desde ahí |
| Temporizador expirado | Pérdida grave | `cwnd` vuelve a 1 segmento y luego arranque lento |

```text
 cwnd
  |                  pérdida (3 acuses duplicados)
  |                 /|          /|
  |               /  |        /  |
  |          ___/    |______/    |______
  |        /
  |      /  arranque lento y después evitación
  |    /
  +------------------------------------------------> tiempo
```

Este esquema es el modelo clásico, llamado **Reno**. El algoritmo real es sustituible; Linux usa por defecto **CUBIC** ([RFC 9438](https://www.rfc-editor.org/rfc/rfc9438)), que hace crecer la ventana según una curva cúbica (el tiempo transcurrido elevado a 3: t × t × t) a partir del último retroceso. La ventana de partida estándar es de 2 a 4 segmentos; la [RFC 6928](https://www.rfc-editor.org/rfc/rfc6928), experimental, propone 10.

## Leer las mediciones de TCP

`ss` muestra estos valores para cada conexión. Este programa envía 100 000 bytes y después mira.

```python
import socket                                    # sockets
import subprocess                                # ejecutar otro comando
import time                                      # esperar

direccion = ("127.0.0.1", 8473)

escucha = socket.create_server(direccion)
emisor = socket.create_connection(direccion, timeout=2)
receptor, _ = escucha.accept()
emisor.sendall(b"x" * 100000)                    # enviar 100 000 bytes
time.sleep(0.3)
receptor.recv(65536)                             # leer solo una parte
# -t: TCP; -n: números; -i: detalles internos de TCP
subprocess.run("ss -tni dport = :8473", shell=True)
emisor.close()
receptor.close()
escucha.close()
```

`dport = :8473` conserva solo las conexiones cuyo puerto de destino es 8473. Extracto de la salida (la línea de detalles es larga):

```text
cubic wscale:7,7 rto:206 rtt:5.12/10.174 mss:47168 cwnd:10
bytes_sent:100000 bytes_acked:100001 segs_out:6
```

| Campo | Sentido ([manual de ss](https://man7.org/linux/man-pages/man8/ss.8.html)) |
|---|---|
| `cubic` | Algoritmo de congestión |
| `wscale:7,7` | Ventanas multiplicadas por 2 elevado a 7, es decir, 128, en cada sentido |
| `rto:206` | Plazo de retransmisión, en milisegundos |
| `rtt:5.12/10.174` | Ida y vuelta media / variación, en milisegundos |
| `mss:47168` | Tamaño de un segmento; muy grande aquí, porque el enlace interno tiene una MTU de 65536 |
| `cwnd:10` | Ventana de congestión, en segmentos |
| `bytes_acked:100001` | Bytes acusados; el número 100001 es el que ocupa el `SYN` |

## Lo que esto cambia para la tasa de transferencia

El emisor solo puede tener **una ventana** de datos sin acuse. Por tanto, la **tasa de transferencia** (cantidad transmitida por segundo) es como máximo la **ventana dividida por el RTT**.

| Ventana | RTT | Tasa máxima |
|---|---|---|
| 65535 bytes | 10 ms | unos 52 Mbit/s (millones de bits por segundo) |
| 65535 bytes | 100 ms | unos 5,2 Mbit/s |

Por eso existe la ampliación de ventana: a larga distancia, un enlace rápido quedaría infrautilizado.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Creer que un `send` con éxito demuestra la recepción | Los datos solo se han confiado al sistema | Hacer que la aplicación responda (un acuse propio) |
| Enviar a un interlocutor que ya no lee | El envío acaba bloqueándose | Leer continuamente y poner un plazo |
| Confundir control de flujo y de congestión | Uno protege al receptor y el otro a la red | Mirar `Recv-Q` y después las pérdidas |
| Esperar la velocidad de un enlace rápido a gran distancia | La ventana y el RTT la limitan | Medir el RTT, enviar bloques grandes |
| Enviar muchos mensajes diminutos | La cabecera cuesta más que los datos | Agrupar antes de enviar |

## Buenas prácticas

- Dejar que TCP retransmita: no reinventar sus acuses, pero responder a nivel de aplicación cuando lo que sigue depende de ello.
- Poner un plazo a los intercambios: TCP puede insistir minutos antes de abandonar.
- Ante una lentitud, comparar RTT, ventana y retransmisiones antes de culpar a la red.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Acuse | Número del siguiente byte esperado, acumulativo |
| Pérdida | Temporizador (RTO) o tres acuses duplicados |
| Flujo | La ventana anunciada por el receptor |
| Congestión | `cwnd`, crece y retrocede tras una pérdida |
| Tasa | Como máximo una ventana por ida y vuelta |
