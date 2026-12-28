---
order: 3
---

# Latencia, tasa de transferencia, jitter y pérdidas

La página se muestra, pero despacio, o la voz de una llamada se entrecorta. «Lento» engloba cuatro magnitudes distintas, que no se corrigen del mismo modo.

## Definiciones

| Magnitud | La pregunta | Unidad habitual | Imagen de una tubería |
|---|---|---|---|
| **Latencia** (retardo) | ¿Cuánto tarda en llegar un dato? | ms (milisegundo, una milésima de segundo) | La longitud de la tubería |
| **Tasa de transferencia** | ¿Qué cantidad pasa por segundo? | Mbit/s (millones de bits por segundo) | Lo que sale por el grifo |
| **Jitter** (fluctuación) | ¿Es regular la latencia? | ms | Los tirones |
| **Pérdida** | ¿Qué parte de los paquetes no llega nunca? | % | Las fugas |

Un **paquete** es un bloque de datos provisto de sus direcciones; un **bit** vale 0 o 1, y un **byte** vale 8 bits. El **ancho de banda** (o capacidad) es la tasa máxima que puede transportar un enlace; la tasa medida es la que se obtiene de verdad.

La latencia se mide de dos maneras.

```text
 cliente                               servidor
   | ---------- ida --------------------> |   latencia de un solo sentido
   | <--------- vuelta ------------------ |
   |<-------------- ida y vuelta ------------>|   RTT (Round-Trip Time)
```

El **RTT** se mide con un solo reloj. La latencia de un solo sentido pide dos relojes bien [sincronizados](/?c=reseau&s=services-reseau&p=ntp). Los dos sentidos no toman necesariamente el mismo camino: dividir el RTT entre 2 es solo una estimación ([RFC 2681](https://www.rfc-editor.org/rfc/rfc2681), un documento de referencia de Internet).

El **jitter** no tiene una definición única. La norma [RFC 3393](https://www.rfc-editor.org/rfc/rfc3393) habla de variación del retardo entre paquetes y evita esa palabra, que considera ambigua. El protocolo de la voz y el vídeo en directo, RTP ([RFC 3550](https://www.rfc-editor.org/rfc/rfc3550)), lo calcula así para cada paquete:

```text
jitter = jitter anterior + (|D| - jitter anterior) / 16
```

`D` es la diferencia entre el tiempo de viaje de este paquete y el del anterior; las barras `| |` quitan el signo menos. La división entre 16 suaviza los tirones aislados.

| Uso | Sensible sobre todo a |
|---|---|
| Descarga de un archivo grande | La tasa de transferencia |
| Página web con muchos archivos pequeños | La latencia |
| Llamada de voz, juego en línea | La latencia, el jitter y las pérdidas |

## Medir

### La latencia con `ping`

```bash
# -c 20: 20 envíos; -i 0.2: uno cada 0,2 s; -q: solo el resumen
ping -c 20 -i 0.2 -q 127.0.0.1
```

```text
PING 127.0.0.1 (127.0.0.1) 56(84) bytes of data.

--- 127.0.0.1 ping statistics ---
20 packets transmitted, 20 received, 0% packet loss, time 3945ms
rtt min/avg/max/mdev = 0.041/0.080/0.140/0.019 ms
```

| Valor | Significado ([manual](https://man7.org/linux/man-pages/man8/ping.8.html)) |
|---|---|
| `0% packet loss` | No falta ninguna respuesta |
| `min`, `avg`, `max` | RTT más corto, medio y más largo |
| `mdev` | Desviación típica: cuánto se apartan de media los RTT de la media |

El `mdev` indica la variabilidad, pero no es el jitter de la RFC 3550. La medida se hace aquí sobre la propia máquina (`127.0.0.1`): los valores son minúsculos.

### La tasa de transferencia con `curl`

[`curl`](https://curl.se/docs/manpage.html) descarga una dirección y puede mostrar sus cronómetros. Prepare un archivo de 10 millones de bytes y lance en una primera terminal un pequeño [servidor local](/?c=fondamentaux&s=bases-de-l-informatique&p=serveur-local-de-developpement):

```bash
# escribir 10 000 000 bytes nulos en un archivo
head -c 10000000 /dev/zero > archivo.bin

# servir la carpeta actual, solo para esta máquina
python3 -m http.server 8495 --bind 127.0.0.1
```

En una segunda terminal:

```bash
# -s: silencioso; -o /dev/null: desechar el archivo; -w: escribir las medidas
F='%{size_download} bytes en %{time_total} s: %{speed_download} bytes/s\n'
curl -s -o /dev/null -w "$F" http://127.0.0.1:8495/archivo.bin

# --limit-rate 1M: frenar a alrededor de un mebibyte (1 048 576 bytes) por segundo
curl -s -o /dev/null -w "$F" --limit-rate 1M http://127.0.0.1:8495/archivo.bin
```

```text
10000000 bytes en 0.009672 s: 1033912324 bytes/s
10000000 bytes en 8.701694 s: 1149201 bytes/s
```

El freno ha convertido un enlace rápido en uno lento. Para pasar a Mbit/s: `1 149 201 × 8 = 9 193 608 bits/s`, es decir, unos 9,2 Mbit/s.

`curl` también da el momento en que termina cada etapa, contado desde el inicio:

| Variable | Instante alcanzado |
|---|---|
| `time_namelookup` | El nombre se ha traducido a dirección |
| `time_connect` | La conexión TCP (transporte fiable) está abierta |
| `time_appconnect` | El cifrado [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats) está establecido (`0` sin cifrado) |
| `time_starttransfer` | Llega el primer byte de la respuesta |
| `time_total` | Se ha recibido todo |

Detenga el servidor con `Ctrl+C` y después elimine `archivo.bin`.

### El jitter y las pérdidas con un programa

El bucle local apenas muestra retardo ni pérdidas. Este programa [Python](/?c=langages&s=python&p=python) simula una mala red: un servidor [UDP](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#un-datagrama-udp) (mensajes sin garantía) responde con 20 a 30 ms de retardo e ignora aproximadamente un mensaje de cada diez.

```python
import random
import socket
import statistics
import threading
import time

DIRECCION = ("127.0.0.1", 8496)
ENVIOS = 50

def responder(servidor, azar):
    """Devuelve cada mensaje, con un retardo variable y algunas pérdidas voluntarias."""
    while True:
        mensaje, cliente = servidor.recvfrom(100)
        if azar.random() < 0.1:                      # un 10 % aprox. nunca se devuelve
            continue
        time.sleep(0.020 + azar.random() * 0.010)    # entre 20 y 30 ms
        servidor.sendto(mensaje, cliente)

servidor = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
servidor.bind(DIRECCION)
# la misma semilla (1) repite los mismos sorteos en cada ejecución
threading.Thread(target=responder, args=(servidor, random.Random(1)), daemon=True).start()

cliente = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
cliente.settimeout(0.2)                              # pasado este plazo, mensaje perdido
retardos = []                                        # idas y vueltas, en ms
for numero in range(ENVIOS):
    salida = time.monotonic()                        # reloj que nunca retrocede
    cliente.sendto(str(numero).encode(), DIRECCION)
    try:
        cliente.recvfrom(100)
    except TimeoutError:
        continue
    retardos.append((time.monotonic() - salida) * 1000)

jitter = 0.0                                         # fórmula de la RFC 3550
for anterior, siguiente in zip(retardos, retardos[1:]):
    jitter += (abs(siguiente - anterior) - jitter) / 16

perdidas = (ENVIOS - len(retardos)) / ENVIOS * 100
percentiles = statistics.quantiles(retardos, n=100)  # 99 umbrales: 1 %, 2 %, ... 99 %
print(f"recibidos: {len(retardos)} de {ENVIOS} (pérdida {perdidas:.0f} %)")
print(f"mínimo   : {min(retardos):.1f} ms")
print(f"mediana  : {statistics.median(retardos):.1f} ms")
print(f"perc. 95 : {percentiles[94]:.1f} ms")
print(f"máximo   : {max(retardos):.1f} ms")
print(f"jitter   : {jitter:.1f} ms")
```

```text
recibidos: 42 de 50 (pérdida 16 %)
mínimo   : 20.9 ms
mediana  : 25.9 ms
perc. 95 : 30.3 ms
máximo   : 30.7 ms
jitter   : 3.0 ms
```

Las duraciones varían un poco de una ejecución a otra. La pérdida fijada en un 10 % da aquí un 16 %: en 50 pruebas, el azar pesa mucho. El jitter se calcula sobre la ida y vuelta, una aproximación de la fórmula prevista para un solo sentido.

### La tasa de un enlace con iperf3

Para medir entre dos máquinas propias, [iperf3](https://software.es.net/iperf/invoking.html) envía datos de prueba (**sin volver a ejecutar**: no está instalado aquí).

```bash
# en la máquina A: esperar las pruebas (puerto 5201 por defecto)
iperf3 -s

# en la máquina B: enviar hacia A (aquí 203.0.113.10)
iperf3 -c 203.0.113.10

# -R: sentido inverso, de A hacia B
iperf3 -c 203.0.113.10 -R

# -u: hacer la prueba en UDP en lugar de TCP
iperf3 -c 203.0.113.10 -u
```

## Leer los resultados

| Indicador | Lo que dice |
|---|---|
| **Mínimo** | El trayecto sin esperas: sobre todo la distancia y la transmisión |
| **Mediana** | El valor central: la mitad de las medidas son más rápidas |
| **Percentil 95** | El 95 % de las medidas son más rápidas; muestra los malos momentos |
| **Máximo** | El peor caso observado, sensible a un solo incidente |
| Distancia entre el mínimo y el resto | Indicio de congestión ([RFC 2681](https://www.rfc-editor.org/rfc/rfc2681)) |

La media sola engaña: nueve medidas de 20 ms y una de 500 ms dan 68 ms, un valor que nadie ha vivido.

```text
 latencia
   |                              x        <- tirones: jitter fuerte
   |   x  x           x    x   x
   |  x x  xx x x  x x xxx xx x  x xx      <- suelo: latencia base
   +------------------------------------> tiempo
```

## Causas

La latencia de un paquete es la suma de cuatro partes.

| Parte | Qué es | Cómo actuar |
|---|---|---|
| **Propagación** | El tiempo de recorrer la distancia | Acercar el servidor ([CDN](/?c=reseau&s=reseaux-en-production&p=proxys-repartition-de-charge-et-cdn#cdn), copias cercanas) |
| **Transmisión** | El tiempo de empujar todos los bits al enlace | Enlace más rápido, envíos más pequeños |
| **Cola de espera** | La espera detrás de otros paquetes en un [router](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs#conmutador-o-router) | Reducir la congestión |
| **Procesamiento** | El tiempo de decisión de cada aparato y del servidor | Optimizar el servidor |

Ejemplo de transmisión: 10 millones de bytes (80 millones de bits) a 10 Mbit/s exigen al menos `80 000 000 / 10 000 000 = 8` segundos.

| Síntoma | Causas que buscar |
|---|---|
| Latencia alta y estable | Distancia, camino con rodeos |
| Latencia que sube durante una transferencia grande | Colas que se llenan |
| Pérdidas | Enlace saturado, [wifi](/?c=reseau&s=bases-et-reseau-local&p=wifi#compartir-el-aire) congestionado, cable dañado |
| Jitter | Esperas variables en las colas, reparto del aire |
| Tasa baja en un enlace rápido | [Ventana TCP dividida entre el RTT](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#lo-que-esto-cambia-para-la-tasa-de-transferencia), pérdidas |

TCP reenvía lo que se pierde y frena cuando aparecen pérdidas ([control de congestión](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#control-de-congestion)): bastan, pues, unas pocas pérdidas para reducir la tasa.

Con muchos intercambios pequeños, la latencia cuenta más que la tasa: véanse [el solapamiento de latencias](/?c=qualite-performance-et-outils&s=performance&p=recouvrement-de-latence) (lanzar peticiones sin esperar a la anterior) y [medir antes de optimizar](/?c=qualite-performance-et-outils&s=performance&p=mesurer-avant-d-optimiser).

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Confundir Mbit/s y MB/s | Hay un factor 8 (`MB`: millón de bytes) | Escribir la unidad completa |
| Creer que un enlace más rápido siempre reduce la latencia | La distancia no cambia | Medir las dos por separado |
| Concluir a partir de una sola medida | La red varía | Repetir, a horas distintas |
| Leer solo la media | Los malos momentos desaparecen | Mirar la mediana y el percentil 95 |
| Medir la tasa con `ping` | Envía paquetes pequeños | `curl` o iperf3 |
| Lanzar sin avisar una prueba de tasa en una red compartida | Satura el enlace de los demás | Elegir un momento y una duración corta |

## Buenas prácticas

- Guardar una medida de referencia cuando todo va bien, para comparar.
- Anotar la hora, el tamaño, el sentido y el enlace (con cable o wifi) con cada medida.
- Cambiar un solo ajuste entre dos medidas.

## Lo que hay que recordar

| Para recordar | Detalle |
|---|---|
| Latencia | Un retardo; el RTT cuenta la ida y la vuelta |
| Tasa de transferencia | Una cantidad por segundo, como mucho igual al ancho de banda |
| Jitter | La regularidad del retardo |
| Pérdida | Los paquetes que nunca llegan |
| Lectura | Mínimo, mediana y percentil 95 antes que la media sola |
