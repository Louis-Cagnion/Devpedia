---
order: 2
---

# Diagnosticar una avería paso a paso

La página `https://www.exemple.test` no se muestra. En lugar de probarlo todo al azar, se comprueban las [cinco etapas](/?c=reseau&s=diagnostic-et-performances&p=diagnostic-et-performances#el-metodo-capa-por-capa) en orden. Los comandos son para Linux; los [equivalentes de Windows](#equivalentes-de-windows) están al final.

Las salidas con los valores `192.168.1.x`, `203.0.113.10` o `eth0` son **ejemplos de documentación**. Las demás se han obtenido dirigiéndose a la propia máquina (`127.0.0.1`).

## IP: ¿tiene la máquina una dirección?

```bash
# -br (brief, resumido): una línea por interfaz (punto de entrada de red de la máquina)
ip -br address
```

```text
lo               UNKNOWN        127.0.0.1/8
eth0             UP             192.168.1.10/24
```

| Lo que se lee | Significado |
|---|---|
| `UP` | La interfaz está activa (`lo`, el bucle local, muestra `UNKNOWN`, es normal) |
| `DOWN` | Interfaz cortada: cable, wifi desactivado |
| `192.168.1.10/24` | Dirección y [tamaño de la red](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#la-notacion-cidr-una-escritura-abreviada-de-la-mascara) |
| `169.254.x.x` | La máquina se ha dado una dirección por falta de [DHCP](/?c=reseau&s=services-reseau&p=dhcp), el servicio que reparte direcciones |
| Ninguna dirección IPv4 | No hay nada configurado |

## Rutas: ¿sabe el paquete por dónde salir?

Una **ruta** dice a qué vecino enviar un paquete (bloque de datos con sus direcciones) para alcanzar un destino. La **puerta de enlace** es el vecino que lleva fuera de la red local, aquí el router.

```bash
# ¿qué ruta se usaría para este destino?
ip route get 203.0.113.10
```

```text
203.0.113.10 via 192.168.1.1 dev eth0 src 192.168.1.10 uid 1000
    cache
```

Sin ruta por defecto, la respuesta es un error de red inalcanzable ([leer las rutas](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage#leer-ip-route)).

Después se prueba de cerca a lejos con `ping`, que envía una petición de [eco](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#eco) y espera la respuesta.

| Orden | Objetivo | Si falla, la avería está probablemente |
|---|---|---|
| 1 | `127.0.0.1` | En la máquina |
| 2 | `192.168.1.1`, la puerta de enlace | En la red local (cable, wifi, router) |
| 3 | `203.0.113.10`, el servidor | Más allá del router, o el eco está filtrado |

```bash
# -c 2: dos envíos; -W 1: esperar como mucho 1 segundo una respuesta
# 192.0.2.1 está reservada para ejemplos: nadie responde
ping -c 2 -W 1 192.0.2.1
```

```text
PING 192.0.2.1 (192.0.2.1) 56(84) bytes of data.

--- 192.0.2.1 ping statistics ---
2 packets transmitted, 0 received, 100% packet loss, time 1020ms
```

`ping` devuelve un **código de salida** (un número que queda al final del comando, legible con `echo $?`): `0` si ha recibido al menos una respuesta, `1` si no ha recibido ninguna, `2` para otro error ([manual](https://man7.org/linux/man-pages/man8/ping.8.html)).

Para ver dónde se detiene el camino, `tracepath` interroga los saltos uno tras otro aumentando el [TTL](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#tiempo-excedido) (el número de saltos permitidos), sin permisos especiales.

```bash
# -n: mostrar direcciones, no nombres
tracepath -n 127.0.0.1
```

```text
 1:  127.0.0.1                                             0.057ms reached
     Resume: pmtu 65535 hops 1 back 1
```

| Trozo | Significado |
|---|---|
| `1:` | Primer salto (aquí el propio destino) |
| `0.057ms` | Tiempo de ida y vuelta hasta él |
| `reached` | Se ha alcanzado el destino |
| `pmtu 65535` | Mayor paquete admitido en todo el camino ([MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation)) |
| `no reply` | Ese salto no ha respondido (puede filtrar sin bloquear el paso) |

`traceroute` presta el mismo servicio ([manual](https://man7.org/linux/man-pages/man8/traceroute.8.html)). No siempre está instalado. Envía por defecto mensajes **UDP** (transporte sin conexión); `-I` usa el eco y `-T` peticiones de conexión [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp), útiles cuando un filtro bloquea lo demás (estas dos variantes pueden exigir permisos de administrador; **sin volver a ejecutar**). Un asterisco `*` significa «sin respuesta a tiempo».

## DNS: ¿da el nombre la dirección correcta?

El **DNS** es la guía que traduce un nombre en una dirección. Una prueba reveladora: si `ping 203.0.113.10` responde pero `ping www.exemple.test` falla con «Name or service not known», la avería está en los nombres.

```bash
# getent sigue la misma cadena que los programas: archivo hosts y luego DNS
getent hosts localhost
```

```text
127.0.0.1       localhost
```

Para un nombre desconocido, `getent` no escribe nada y devuelve el código de salida `2`.

```bash
# dig interroga el DNS directamente y muestra todo el detalle
# .invalid es un sufijo reservado para nombres que no existen
dig noexiste.invalid
```

Extracto de la salida (el número `id` cambia cada vez):

```text
;; ->>HEADER<<- opcode: QUERY, status: NXDOMAIN, id: 44980
```

| `status` | Significado |
|---|---|
| `NOERROR` | La consulta se ha tratado |
| `NXDOMAIN` | El nombre no existe: revisar la ortografía |
| `SERVFAIL` | El servidor de nombres no ha logrado responder |

Si el servidor de nombres no responde en absoluto, el mensaje cambia:

```bash
# @: interrogar este servidor; -p: su puerto; no hay nada escuchando
# +tries=1: un solo intento; +time=2: esperar 2 segundos como mucho
dig @127.0.0.1 -p 8497 www.exemple.test +tries=1 +time=2
```

```text
;; communications error to 127.0.0.1#8497: connection refused
[...]
;; no servers could be reached
```

Comparar con otro servidor de nombres (`dig @dirección nombre`) distingue un servidor averiado de un nombre erróneo ([el detalle de `dig`](/?c=reseau&s=services-reseau&p=dns-resolution#dig)). `nslookup nombre` hace una búsqueda parecida.

## Transporte: ¿hay un programa a la escucha?

La dirección responde: queda llegar al **puerto**, el número del programa buscado. En el **servidor** se mira qué está a la escucha. Para probarlo, lance en una primera terminal un pequeño servidor web incluido con [Python](/?c=fondamentaux&s=bases-de-l-informatique&p=serveur-local-de-developpement):

```bash
# servidor de archivos de la carpeta actual, accesible solo desde esta máquina
python3 -m http.server 8495 --bind 127.0.0.1
```

En una segunda terminal:

```bash
# -t TCP, -l a la escucha, -n en cifras; grep conserva la cabecera y el puerto 8495
ss -tln | grep -E 'State|:8495'
```

```text
State  Recv-Q Send-Q Local Address:Port  Peer Address:PortProcess
LISTEN 0      5          127.0.0.1:8495       0.0.0.0:*
```

`LISTEN` en `127.0.0.1` significa que solo los programas de la misma máquina pueden conectarse: es una causa frecuente de acceso imposible desde la red ([leer `ss`](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#leer-ss)).

Desde el **cliente**, `nc` (netcat, [manual](https://man.openbsd.org/nc.1)) intenta una conexión TCP sin enviar nada:

```bash
# -z: solo probar; -v: decir el resultado; -w 2: abandonar tras 2 s
nc -zv -w 2 127.0.0.1 8495
nc -zv -w 2 127.0.0.1 8499
```

```text
Connection to 127.0.0.1 8495 port [tcp/*] succeeded!
nc: connect to 127.0.0.1 port 8499 (tcp) failed: Connection refused
```

| Resultado | Significado probable |
|---|---|
| Éxito | Un programa acepta la conexión |
| Rechazo inmediato | La máquina está ahí, nada escucha en ese puerto (o un filtro rechaza) |
| Espera y abandono | Paquete descartado en silencio por un [cortafuegos](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) (filtro), o máquina ausente |

Con **UDP** no hay ninguna conexión que abrir: el silencio no demuestra nada. En Linux, un error «puerto inalcanzable» solo se comunica al socket (el punto de acceso a la red de un programa) tras un `connect`, que fija el interlocutor ([prueba completa](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#tiempos-de-espera)).

## Respuesta de la aplicación: ¿qué dice el servidor?

La conexión se abre. [`curl`](https://curl.se/docs/manpage.html) envía entonces una petición [HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) de verdad (el protocolo de las páginas web); `-v` detalla el diálogo.

```bash
# -v: mostrar la conexión, la petición (>) y la respuesta (<)
curl -v http://127.0.0.1:8495/
```

Extracto con un archivo `index.html` que contiene `hola` (las fechas y la versión cambian):

```text
*   Trying 127.0.0.1:8495...
* Connected to 127.0.0.1 (127.0.0.1) port 8495
> GET / HTTP/1.1
> Host: 127.0.0.1:8495
[...]
< HTTP/1.0 200 OK
[...]
hola
```

| Línea | Lo que queda demostrado |
|---|---|
| `Trying` | El nombre se ha resuelto |
| `Connected` | El transporte funciona |
| `>` | La petición ha salido |
| `< HTTP/1.0 200 OK` | El servidor responde ([códigos de estado](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses#los-codigos-de-estado)) |

En caso de fallo, el código de salida de `curl` señala la etapa. Estos casos se han reproducido con `-sS` (`-s` sin barra de progreso, `-S` conservando los errores):

| Prueba | Mensaje | Código de salida | Etapa |
|---|---|---|---|
| `http://noexiste.invalid/` | `Could not resolve host` | `6` | DNS |
| `http://127.0.0.1:8499/` | `Failed to connect` | `7` | Transporte: rechazo |
| `--connect-timeout 2 http://192.0.2.1/` | `Timeout was reached` | `28` | Ruta o filtro: silencio |
| `https://127.0.0.1:8495/` (servidor sin cifrado) | `wrong version number` | `35` | [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), la capa de cifrado |
| `-f http://127.0.0.1:8495/ausente` | `error: 404` | `22` | Aplicación |

Sin `-f`, una página ausente devuelve `0`: la petición ha tenido éxito, es la respuesta la que dice que no. Para ver solo el código de estado:

```bash
# -o /dev/null: desechar la página; -w: escribir el valor pedido
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8495/ausente
```

```text
404
```

Detenga el servidor con `Ctrl+C` en su terminal.

## Árbol de decisión

```text
La página no se muestra
|
+-- ¿Tiene la interfaz una dirección? --- no ---> cable, wifi, DHCP
|        sí
+-- ¿Responde la puerta de enlace?    --- no ---> red local, router
|        sí
+-- ¿Da el nombre una dirección?      --- no ---> DNS
|        sí
+-- ¿Acepta el puerto la conexión?
|        rechazo ---------------------------> servicio detenido, puerto erróneo
|        silencio --------------------------> cortafuegos, ruta
|        sí
+-- ¿Responde el servidor un código?  --- no ---> aplicación bloqueada o TLS
         sí
         4xx: el problema es la petición; 5xx: el problema es el servidor
```

`4xx` designa los códigos de 400 a 499, `5xx` los de 500 a 599. Un `ping` a la puerta de enlace sin respuesta puede deberse a un filtrado: compruebe entonces la tabla de [vecinos](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins#leer-la-tabla-de-vecinos) con `ip neigh`.

## Equivalentes de Windows

Los comandos siguientes **no se han vuelto a ejecutar** (no hay máquina Windows para este capítulo); siguen la documentación de Microsoft. `PowerShell` es la terminal de Windows.

| Etapa | Comando de Windows | Documentación |
|---|---|---|
| IP | `ipconfig /all` | [ipconfig](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ipconfig) |
| Rutas | `route print` | [route](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/route_ws2008) |
| Eco | `ping /n 3 192.168.1.1` | [ping](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ping) |
| Camino | `tracert /d 203.0.113.10` | [tracert](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/tracert) |
| DNS | `Resolve-DnsName www.exemple.test` o `nslookup` | [Resolve-DnsName](https://learn.microsoft.com/en-us/powershell/module/dnsclient/resolve-dnsname) |
| Transporte, lado cliente | `Test-NetConnection www.exemple.test -Port 443` | [Test-NetConnection](https://learn.microsoft.com/en-us/powershell/module/nettcpip/test-netconnection) |
| Transporte, lado servidor | `netstat -ano` | [netstat](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/netstat) |

En el resultado de `Test-NetConnection`, `TcpTestSucceeded : True` significa que la conexión al puerto ha tenido éxito. Sin `-Port`, el comando hace una prueba de eco y muestra `PingSucceeded`.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Empezar por el navegador | Mezcla todas las etapas y guarda copias | Probar etapa por etapa, con `curl` |
| Concluir «servidor apagado» tras un `ping` mudo | El eco puede estar filtrado | Probar el puerto del servicio |
| Probar el DNS solo con `dig` | `dig` no lee por sí mismo el archivo [hosts](/?c=reseau&s=services-reseau&p=dns-resolution#primero-el-archivo-hosts) | Comparar con `getent hosts` |
| Probar desde el propio servidor | No se atraviesan el trayecto de red ni el cortafuegos | Probar también desde el cliente |
| Cambiar varios ajustes a la vez | Ya no se sabe cuál ha actuado | Un cambio y luego una prueba |

## Buenas prácticas

- Anotar el mensaje de error exacto y la hora antes de tocar nada.
- Comparar con una máquina o un servicio que funcione.
- Cuando quede una duda, [capturar el intercambio](/?c=reseau&s=diagnostic-et-performances&p=capturer-un-echange).

## Lo que hay que recordar

| Para recordar | Detalle |
|---|---|
| Orden | IP, rutas, DNS, transporte, aplicación |
| Rechazo o silencio | Un rechazo: la máquina responde; un silencio: filtro, ruta o ausencia |
| `curl` | Su código de salida señala la etapa que falla |
| UDP | El silencio no demuestra nada |
| Windows | `ipconfig`, `tracert`, `Resolve-DnsName`, `Test-NetConnection` |
