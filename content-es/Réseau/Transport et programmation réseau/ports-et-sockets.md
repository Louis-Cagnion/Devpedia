---
order: 1
---

# Puertos y sockets

Un servidor recibe, en la misma dirección IP, peticiones destinadas a programas distintos. Este capítulo explica cómo se clasifican.

## El puerto

Un **puerto** es un número de 0 a 65535 (cabe en 16 **bits**, cifras que valen 0 o 1) colocado en la [cabecera](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip#el-encapsulado-en-el-hilo-conductor) de transporte, la información que precede a los datos. Cada envío lleva dos: el puerto de **origen** (el emisor) y el de **destino** (el programa al que va).

La dirección IP es la de un edificio, el puerto la de un piso. **TCP** (transporte fiable) y **UDP** (transporte sin garantía) cuentan cada uno sus puertos: el puerto 53 en TCP y el 53 en UDP son dos puertas distintas.

```text
  petición al servidor 203.0.113.10
                                  +--> puerto 22  : programa SSH (sesión remota)
  paquete --> dirección IP -------+--> puerto 443 : programa web cifrado
                                  +--> puerto 53  : programa de nombres (DNS)
```

El [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) traduce un nombre como `www.exemple.test` en una dirección IP.

## Los rangos

La [IANA](https://www.iana.org/assignments/service-names-port-numbers/), el organismo que lleva los registros de números de Internet, divide los puertos en tres rangos ([RFC 6335](https://www.rfc-editor.org/rfc/rfc6335), un documento oficial de Internet).

| Rango | Nombre | Uso |
|---|---|---|
| 0 a 1023 | Puertos de sistema (*System Ports*, llamados «bien conocidos») | Servicios clásicos, asignados por la IANA |
| 1024 a 49151 | Puertos de usuario (*User Ports*, llamados «registrados») | Asignados a aplicaciones previa solicitud |
| 49152 a 65535 | Puertos dinámicos (*Dynamic Ports*) | Nunca asignados: libres |

| Puerto | Servicio | Transporte |
|---|---|---|
| 22 | SSH, conexión cifrada a una máquina remota | TCP |
| 53 | DNS, nombres | UDP y TCP |
| 80 | HTTP, el protocolo de las páginas web | TCP |
| 443 | HTTPS, HTTP cifrado | TCP, y UDP para [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic) |

Un cliente no elige su puerto de origen: el sistema toma uno libre, llamado **efímero** (usado lo que dura un intercambio). Linux lo saca por defecto de entre 32768 y 60999, ajuste `ip_local_port_range` ([documentación del núcleo](https://docs.kernel.org/networking/ip-sysctl.html), siendo el núcleo el corazón del sistema). Este rango difiere del de la IANA.

```bash
# Muestra el rango de puertos efímeros de esta máquina Linux
cat /proc/sys/net/ipv4/ip_local_port_range
```

```text
32768	60999
```

En Linux, reservar un puerto inferior a 1024 exige por defecto permisos de administrador (ajuste `ip_unprivileged_port_start`). Prueba sin esos permisos, en [Python](/?c=langages&s=python&p=python) (un lenguaje de programación), después de crear un socket (definido más abajo):

```python
import socket                        # biblioteca estándar de sockets

toma = socket.socket()               # un socket TCP
toma.bind(("127.0.0.1", 80))         # reservar el puerto 80
```

```text
PermissionError: [Errno 13] Permission denied
```

`127.0.0.1` es la dirección de [bucle](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#puerto-localhost-dos-nociones-que-conocer): la máquina se habla a sí misma.

## La cuádrupla de una conexión

Un servidor web solo tiene un puerto 443 y, sin embargo, miles de clientes le hablan a la vez. Una conexión TCP se identifica con **cuatro** valores ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293)): dirección y puerto de cada lado.

| Conexión | Dirección origen | Puerto origen | Dirección destino | Puerto destino |
|---|---|---|---|---|
| Pestaña 1 | `192.168.1.10` | 50000 | `203.0.113.10` | 443 |
| Pestaña 2 | `192.168.1.10` | **50001** | `203.0.113.10` | 443 |
| Otro puesto | **`192.168.1.20`** | 50000 | `203.0.113.10` | 443 |

Basta un solo valor distinto: son tres conexiones diferentes. Es también lo que usa el [router con la NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat#la-tabla-de-traduccion), que sustituye la dirección privada y a veces el puerto.

## El socket

Un **socket** es el punto de acceso a la red que el sistema da a un programa. El programa escribe y lee en él; el sistema se ocupa de los paquetes. Es un [descriptor de archivo](/?c=langages&s=c&p=appels-systeme-et-descripteurs), es decir, un número que designa un recurso abierto.

```text
 programa  <--- escribe / lee --->  socket  <--->  sistema (TCP o UDP, y después IP)  <--->  red
```

| Tipo de socket | Nombre en Python | Transporte |
|---|---|---|
| Flujo | `SOCK_STREAM` | TCP |
| Datagrama (mensaje separado) | `SOCK_DGRAM` | UDP |

Un servidor **vincula** su socket a una dirección y un puerto (`bind`), para que se sepa dónde encontrarlo. El ciclo completo del lado del servidor se detalla en [Sockets y E/S no bloqueante](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante#el-ciclo-de-vida-de-un-socket-de-servidor), y los programas completos en [Hacer hablar a dos programas](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp).

## Leer `ss`

El comando [`ss`](https://man7.org/linux/man-pages/man8/ss.8.html) de Linux lista los sockets de la máquina. Se escribe en un [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal).

| Opción | Efecto |
|---|---|
| `-t` | Sockets TCP |
| `-u` | Sockets UDP |
| `-l` | Solo los que **escuchan** (esperan peticiones) |
| `-a` | Todos, escuchen o no |
| `-n` | Mostrar los números, sin traducirlos a nombres de servicio |
| `-p` | Indicar el programa propietario |

Salida obtenida con un servidor TCP en el puerto 8472 y un servidor UDP en el 8471, con las demás líneas quitadas por `grep` (un filtro que conserva las líneas que contienen un texto):

```bash
# -t TCP, -u UDP, -l a la escucha, -n en cifras; grep conserva los puertos 8471 a 8479
ss -tuln | grep ':847'
```

```text
udp   UNCONN 0      0          127.0.0.1:8471       0.0.0.0:*
tcp   LISTEN 0      128        127.0.0.1:8472       0.0.0.0:*
```

| Columna | Ejemplo | Sentido |
|---|---|---|
| Netid | `tcp` | Transporte |
| State | `LISTEN` | A la escucha (TCP); `UNCONN`: sin conexión (UDP) |
| Recv-Q, Send-Q | `0`, `128` | En un socket a la escucha: conexiones en espera y tamaño máximo de esa cola |
| Local Address:Port | `127.0.0.1:8472` | Dirección y puerto de este lado |
| Peer Address:Port | `0.0.0.0:*` | Interlocutor: ninguno por ahora |

Con `-p`, `ss` añade el programa y su número (el **PID**, identificador de un [proceso](/?c=langages&s=c&p=processus), un programa en ejecución):

```text
users:(("python3",pid=1234,fd=3))
```

`1234` es un ejemplo; `fd=3` es el descriptor del socket.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Creer que un puerto tiene un solo usuario a la vez | Miles de conexiones comparten el puerto 443 del servidor | Razonar con los cuatro valores |
| `Address already in use` al arrancar | El puerto ya está reservado, o queda una conexión antigua | Buscar con `ss -tlnp`, ver [`TIME-WAIT`](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#reinicio-y-time-wait) |
| Escuchar en `0.0.0.0` (todas las direcciones) por costumbre | Toda la red puede alcanzar el programa | Escuchar en `127.0.0.1` mientras se desarrolla |
| Elegir un puerto inferior a 1024 para una prueba | Hacen falta permisos de administrador | Tomar un puerto superior |
| Creer que un puerto «abierto» es seguro | El programa que hay detrás puede ser vulnerable | Exponer solo lo necesario ([cortafuegos](/?c=infrastructure-devops&s=administration-systeme&p=pare-feu-ufw-firewalld)) |

## Buenas prácticas

- Hacer configurable el puerto de un programa, con un valor por defecto fuera del rango de sistema.
- Comprobar con `ss -tln` lo que la máquina escucha de verdad, en lugar de suponerlo.
- No escribir a fuego un puerto efímero: cambia en cada ejecución.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Puerto | Número de 0 a 65535 que designa un programa |
| Rangos | 0-1023 sistema, 1024-49151 usuario, 49152-65535 dinámicos |
| Conexión TCP | Cuatro valores: dos direcciones y dos puertos |
| Socket | Punto de acceso a la red que se da al programa |
| `ss` | Lista los sockets y su estado |
