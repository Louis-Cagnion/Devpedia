---
order: 6
---

# El descubrimiento de servicios

¿Cómo encontrar la impresora del salón sin conocer su dirección, en una red donde nadie lleva un directorio? El **descubrimiento de servicios** permite a una máquina preguntar «¿quién ofrece impresión?» y obtener un nombre, una dirección y un puerto (el número que designa el programa, ver [puertos](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets)).

## mDNS y `.local`

**mDNS** (*Multicast DNS*, [RFC 6762](https://www.rfc-editor.org/rfc/rfc6762), un documento de referencia de Internet) retoma las preguntas del [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) (el directorio de nombres), pero las envía a un [grupo de multidifusión](/?c=reseau&s=services-reseau&p=diffusion-et-multidiffusion) (las máquinas inscritas de la red local). No hay servidor: **la propia máquina afectada responde**.

```text
puesto --- «¿quién es impresora.local?» ---> grupo 224.0.0.251 (escucha toda la red local)
puesto <-- «soy yo: 192.168.1.30» ---------- impresora
```

| | DNS clásico | mDNS |
|---|---|---|
| Quién responde | Unos servidores | La máquina que lleva el nombre |
| Destino de la pregunta | Un servidor concreto | `224.0.0.251` (IPv4) o `ff02::fb` (IPv6) |
| Puerto | 53 | 5353 (UDP) |
| Alcance | Internet | Solo la red local |
| Nombres | Todos los dominios | Los que terminan en `.local` |

Al arrancar, una máquina comprueba que nadie usa ya su nombre; en caso de conflicto, elige otro.

En Linux, el soporte depende de los programas instalados, a menudo [Avahi](https://avahi.org/). La línea `mdns4_minimal` de `/etc/nsswitch.conf`, explicada junto con [el archivo hosts](/?c=infrastructure-devops&s=infrastructure&p=environnement-local-php-sql-server#el-archivo-hosts-darle-un-nombre-a-127-0-0-1), lo añade a la resolución de nombres.

```bash
# pide a las fuentes del sistema la dirección de un nombre en .local (nombre de ejemplo)
getent hosts impresora.local
```

Este comando **no se ha ejecutado**: depende de una máquina que lleve ese nombre.

## DNS-SD

mDNS encuentra una máquina cuyo nombre se conoce. **DNS-SD** (*DNS-Based Service Discovery*, [RFC 6763](https://www.rfc-editor.org/rfc/rfc6763)) encuentra las máquinas que ofrecen un **servicio**, con registros DNS. Funciona con mDNS o con un DNS clásico.

Un tipo de servicio se escribe `_nombre._tcp` o `_nombre._udp`: `_ipp._tcp` para la impresión, `_http._tcp` para un sitio.

| Paso | Registro pedido | Respuesta |
|---|---|---|
| 1. ¿Qué impresoras hay? | `PTR` sobre `_ipp._tcp.local` | La lista de instancias (`Impresora sala`) |
| 2. ¿Dónde está esta? | `SRV` sobre `Impresora sala._ipp._tcp.local` | El nombre de la máquina y el puerto ([RFC 2782](https://www.rfc-editor.org/rfc/rfc2782)) |
| 3. ¿Qué detalles? | `TXT` sobre el mismo nombre | Ajustes (`clave=valor`) |
| 4. ¿Qué dirección? | `A` o `AAAA` sobre el nombre de la máquina | La dirección IP |

```text
_ipp._tcp.local            PTR  Impresora sala._ipp._tcp.local
Impresora sala._ipp...    SRV  0 0 631 impresora.local
Impresora sala._ipp...    TXT  "note=sala"
impresora.local            A    192.168.1.30
```

Los dos `0` del `SRV` son la prioridad y el peso, que desempatan entre varios servidores; `631` es el puerto.

Con Avahi, la herramienta `avahi-browse` lista los servicios anunciados (**no ejecutado**, herramienta ausente en la máquina de verificación).

## En una red de contenedores

Un **contenedor** es un programa aislado con sus archivos, que tiene su propia dirección. Los contenedores de una misma red Docker creada por el usuario se comunican por su nombre, sin mDNS: ver [las redes de Docker](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#redes-los-contenedores-se-ven-por-su-nombre).

| Contexto | Quién lleva el directorio |
|---|---|
| Red doméstica | Nadie: cada máquina se anuncia (mDNS) |
| Red de empresa | El DNS, eventualmente con DNS-SD |
| Red de contenedores | La plataforma de contenedores |

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Esperar que mDNS atraviese un enrutador o una [VPN](/?c=reseau&s=reseaux-en-production&p=vpn) (red privada a través de Internet) | Se queda en la red local | Usar un DNS, o un repetidor mDNS |
| Usar `.local` para un dominio interno en un servidor DNS | Esos nombres están reservados para mDNS | Elegir otro nombre |
| Fiarse de una respuesta | Cualquier máquina puede responder | Verificar la identidad del servicio (certificado, clave) |
| Anunciar en una red pública | Los nombres y servicios son visibles para todos | Cortar el descubrimiento en redes desconocidas |

## Buenas prácticas

- Dar a cada aparato un nombre que no revele nada personal.
- Anunciar solo los servicios realmente destinados a los vecinos.
- En los servidores, desactivar el descubrimiento si no se usa.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| mDNS | Preguntas DNS en multidifusión, para los nombres `.local` |
| DNS-SD | Encontrar un servicio: PTR, luego SRV y TXT, y luego la dirección |
| Alcance de mDNS | La red local |
| Seguridad | Las respuestas no están autenticadas |
