---
order: 3
---

# DNS: registros y caché

El [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) (el directorio de nombres) no contiene solo direcciones. Cada información es un **registro**: un nombre, un tiempo de vida, un tipo y un valor ([RFC 1035](https://www.rfc-editor.org/rfc/rfc1035), un documento de referencia de Internet).

## A, AAAA, CNAME, MX, TXT, NS, PTR

| Tipo | Contiene | Ejemplo |
|---|---|---|
| `A` | Una dirección IPv4 | `www.exemple.test. A 203.0.113.10` |
| `AAAA` | Una dirección [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) ([RFC 3596](https://www.rfc-editor.org/rfc/rfc3596)) | `www.exemple.test. AAAA 2001:db8::10` |
| `CNAME` | Otro nombre: este es un **alias** | `tienda.exemple.test. CNAME www.exemple.test.` |
| `MX` | El servidor que recibe el correo, con una prioridad (primero el número más pequeño) | `exemple.test. MX 10 correo.exemple.test.` |
| `TXT` | Un texto libre, leído por programas | `exemple.test. TXT "v=spf1 -all"` |
| `NS` | Un servidor con autoridad sobre la zona | `exemple.test. NS ns1.exemple.test.` |
| `PTR` | El nombre de una dirección (resolución **inversa**) | `10.113.0.203.in-addr.arpa. PTR www.exemple.test.` |
| `SOA` | La ficha de la zona (servidor principal, contacto, plazos) | Una por zona |

El `TXT` del ejemplo es una regla **SPF** (*Sender Policy Framework*, [RFC 7208](https://www.rfc-editor.org/rfc/rfc7208)): aquí, ninguna máquina tiene derecho a enviar correo para este dominio.

Un nombre que lleva un `CNAME` no debe llevar ningún otro dato ([RFC 1034](https://www.rfc-editor.org/rfc/rfc1034)). El resolutor sigue el alias hasta la dirección.

```text
tienda.exemple.test  --CNAME-->  www.exemple.test  --A-->  203.0.113.10
```

La resolución inversa escribe la dirección al revés en una rama reservada: `in-addr.arpa` en IPv4, `ip6.arpa` en IPv6.

```bash
# MX: servidores de correo del dominio
dig +noall +answer example.com MX

# TXT: textos publicados por el dominio
dig +noall +answer example.com TXT

# NS: servidores con autoridad
dig +noall +answer example.com NS

# -x: resolución inversa de una dirección (aquí un resolutor público)
dig +noall +answer -x 1.1.1.1
```

Extracto de las salidas obtenidas el 28/12/2026:

```text
example.com.             300     IN   MX    0 .
example.com.             300     IN   TXT   "v=spf1 -all"
example.com.             76554   IN   NS    hera.ns.cloudflare.com.
1.1.1.1.in-addr.arpa.    913     IN   PTR   one.one.one.one.
```

El `MX` reducido a `.` declara que el dominio no recibe ningún correo ([RFC 7505](https://www.rfc-editor.org/rfc/rfc7505)).

## TTL

El **TTL** (*Time To Live*, tiempo de vida) es el número de segundos durante los que un resolutor puede conservar la respuesta en memoria: la **caché**. Evita rehacer todo el camino cada vez.

```text
t = 0 s      pregunta -> servidor con autoridad: «203.0.113.10, TTL 300»
t = 100 s    pregunta -> caché: misma respuesta, TTL restante 200
t = 200 s    la dirección cambia en casa del propietario del dominio
t = 250 s    pregunta -> caché: todavía la dirección antigua
t = 300 s    la entrada expira; la pregunta siguiente obtiene la nueva
```

| TTL | Ventaja | Inconveniente |
|---|---|---|
| Corto (unos minutos) | Un cambio se ve pronto | Más preguntas y, por tanto, más carga |
| Largo (un día) | Menos tráfico, respuestas rápidas | Un cambio tarda mucho en verse |

Antes de mover un servidor, se reduce el TTL, se espera el TTL antiguo y después se cambia la dirección.

La caché tiene varios niveles: resolutor recursivo, sistema y a veces el propio programa (un navegador). En Linux con `systemd-resolved` (un servicio de resolución incluido en algunas distribuciones), el comando [`resolvectl flush-caches`](https://man7.org/linux/man-pages/man1/resolvectl.1.html) vacía la caché local (**no ejecutado**).

## Caché negativa

Una ausencia de respuesta también se recuerda ([RFC 2308](https://www.rfc-editor.org/rfc/rfc2308)).

| Caso | Sentido |
|---|---|
| `NXDOMAIN` | El nombre no existe |
| `NOERROR` sin respuesta (*NODATA*) | El nombre existe, pero no para ese tipo |

La duración es la menor de dos valores de la ficha `SOA` de la zona: su TTL y su último campo.

```bash
# +authority: muestra la sección «autoridad», donde está la ficha SOA
dig +noall +authority noexiste.example.com A
```

Salida obtenida el 28/12/2026 (cortada aquí en dos líneas entre paréntesis):

```text
example.com. 1800 IN SOA elliott.ns.cloudflare.com. dns.cloudflare.com. (
    2422151317 10000 2400 604800 1800 )
```

| Campo de la ficha | Valor | Sentido |
|---|---|---|
| Servidor principal | `elliott.ns.cloudflare.com.` | La referencia de la zona |
| Contacto | `dns.cloudflare.com.` | Una dirección de correo, donde el primer punto hace de `@` |
| Número de serie | `2422151317` | Cambia con cada modificación de la zona |
| Tres plazos | `10000 2400 604800` | Copia a los servidores secundarios: relectura, nuevo intento, expiración |
| Último campo | `1800` | Limita la duración de la caché negativa |

Aquí la respuesta «no existe» puede conservarse 1800 segundos, es decir, 30 minutos. Por eso un nombre pedido **antes** de crearlo sigue sin encontrarse durante un rato.

## DNS cifrado

Una pregunta DNS clásica circula en claro: cualquiera que vea pasar el tráfico lee los nombres pedidos.

| Variante | Transporte | Puerto | Referencia |
|---|---|---|---|
| DNS clásico | UDP o TCP, en claro | 53 | [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035) |
| **DoT** (*DNS over TLS*) | TCP, cifrado con TLS | 853 | [RFC 7858](https://www.rfc-editor.org/rfc/rfc7858) |
| **DoH** (*DNS over HTTPS*) | Dentro del protocolo cifrado de la web | 443 | [RFC 8484](https://www.rfc-editor.org/rfc/rfc8484) |
| **DoQ** (*DNS over QUIC*) | [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic) | 853 (UDP) | [RFC 9250](https://www.rfc-editor.org/rfc/rfc9250) |

**TLS** (*Transport Layer Security*) es el protocolo de cifrado que protege también las páginas `https` ([principios del cifrado](/?c=securite&s=cybersecurite&p=cryptographie-appliquee)).

| Lo que el cifrado protege | Lo que no hace |
|---|---|
| La lectura y la modificación entre el puesto y el resolutor | Ocultar los nombres al propio resolutor |
| | Demostrar que los datos vienen de verdad del propietario del dominio: esa es la función de **DNSSEC** ([RFC 4033](https://www.rfc-editor.org/rfc/rfc4033)), que firma los registros |

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Creer que un cambio de DNS es inmediato | Las cachés conservan el valor antiguo hasta que acaba el TTL | Reducir el TTL con antelación |
| Probar un nombre antes de haberlo creado | La respuesta negativa se queda en caché | Crear y después preguntar; si hace falta, preguntar al servidor con autoridad (`dig @servidor`) |
| Añadir un `CNAME` junto a un `MX` o un `A` | Un alias no lleva nada más | Usar un `A` / `AAAA` |
| Meter un secreto en un `TXT` | Es público | No escribir nada confidencial |
| Confundir cifrado y autenticidad | DoT y DoH no firman los datos | Verificar también el certificado del sitio |

## Buenas prácticas

- Publicar `A` y `AAAA` cuando el servidor responda de verdad en IPv4 y en IPv6.
- Elegir el TTL según la frecuencia de los cambios previstos.
- Comprobar una modificación en el servidor con autoridad y después en un resolutor.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Registro | Nombre, duración, tipo, valor |
| Tipos comunes | A, AAAA, CNAME, MX, TXT, NS, PTR |
| TTL | Duración máxima en caché, en segundos |
| Caché negativa | La inexistencia también se recuerda |
| Cifrado | DoT, DoH y DoQ protegen el trayecto hasta el resolutor |
