---
order: 2
---

# Las versiones de HTTP

HTTP ha cambiado de forma varias veces sin cambiar de sentido: los métodos, códigos y cabeceras son los mismos ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110)). Lo que cambia es la forma de **transportarlos**. Se dan por conocidas las [peticiones y respuestas](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses).

## HTTP/1.0 y 1.1

Los mensajes son texto, enviado por una conexión [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp). La [RFC 9112](https://www.rfc-editor.org/rfc/rfc9112) describe HTTP/1.1.

| Punto | HTTP/1.0 | HTTP/1.1 |
|---|---|---|
| Conexión | Una por petición, salvo que se pida otra cosa | **Persistente** por defecto: sirve para varias peticiones |
| Cabecera `Host` | Opcional | Obligatoria: un servidor puede alojar varios sitios |
| Cuerpo de tamaño desconocido | Cierre de la conexión | Envío **por trozos** (*chunked*), cada uno precedido de su tamaño |

Una conexión persistente evita repetir la [apertura en tres intercambios](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#tres-intercambios) con cada archivo. Pero las respuestas llegan **en el orden de las peticiones**: una respuesta lenta bloquea las siguientes. Es el **bloqueo en la cabeza de la cola** (*head-of-line blocking*).

## HTTP/2

La [RFC 9113](https://www.rfc-editor.org/rfc/rfc9113) conserva TCP y sustituye el texto por **tramas** binarias (pequeños bloques etiquetados).

```text
 HTTP/1.1, una conexión           HTTP/2, una conexión
 petición A -------->             [A][B][C]  --------->   tres «flujos» mezclados
            <-------- respuesta A            <---------   [B][A][B][C][A]
 petición B -------->
            <-------- respuesta B
```

| Aporte | Definición |
|---|---|
| **Multiplexación** | Varios intercambios simultáneos, cada uno en su **flujo** (*stream*) numerado |
| **HPACK** ([RFC 7541](https://www.rfc-editor.org/rfc/rfc7541)) | Compresión de las cabeceras repetidas de una petición a otra |
| Control de flujo por flujo | Un flujo que su lector no absorbe deja de alimentarse, sin ocupar toda la conexión |
| *Server push* | El servidor envía un recurso antes de que se lo pidan (el cliente puede desactivarlo); los principales navegadores lo han abandonado desde entonces ([Chrome](https://developer.chrome.com/blog/removing-push), [Firefox](https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/132)) |

HTTP/2 elimina el bloqueo entre respuestas, pero no el de TCP: un paquete perdido retrasa **todos** los flujos ([ver QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic#flujos-independientes)).

## HTTP/3 sobre QUIC

**HTTP/3** ([RFC 9114](https://www.rfc-editor.org/rfc/rfc9114)) transporta el mismo HTTP sobre [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic), llevado a su vez por [UDP](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#un-datagrama-udp). Las cabeceras se comprimen con **QPACK** ([RFC 9204](https://www.rfc-editor.org/rfc/rfc9204)), una variante de HPACK adaptada a flujos que llegan desordenados.

| | HTTP/1.1 | HTTP/2 | HTTP/3 |
|---|---|---|---|
| Formato | Texto | Binario | Binario |
| Transporte | TCP | TCP | QUIC (sobre UDP) |
| Intercambios simultáneos por conexión | No | Sí | Sí |
| Una pérdida bloquea | La conexión | Toda la conexión | Solo el flujo afectado |
| Cifrado | Opcional | TLS en la práctica, `h2c` en claro posible | Siempre |

## Negociación de la versión

Cliente y servidor deben ponerse de acuerdo.

| Caso | Mecanismo |
|---|---|
| HTTP/2 o 1.1 en HTTPS | **ALPN** ([RFC 7301](https://www.rfc-editor.org/rfc/rfc7301)): durante el [saludo TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), el cliente propone `h2` y `http/1.1`, el servidor elige |
| Paso a HTTP/3 | El servidor lo anuncia con la cabecera `Alt-Svc: h3=":443"`; el cliente prueba después con QUIC |
| Puerto UDP filtrado | El cliente se repliega a HTTP/2 o 1.1 |

### Ver la negociación

Un servidor de prueba [Node.js](/?c=langages&s=javascript&p=javascript) (un programa que ejecuta JavaScript fuera del navegador), que se guarda como `servidor_versiones.js`, acepta las dos versiones. Necesita un certificado: los archivos `servidor.key`, `servidor.pem` y `ca.pem` se fabrican [en el capítulo siguiente](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats#fabricar-una-cadena-de-prueba).

```javascript
const http2 = require("node:http2");                  // HTTP/2, con repliegue a HTTP/1.1
const fs = require("node:fs");                        // lectura de archivos

const opciones = {
  key: fs.readFileSync("servidor.key"),               // clave privada
  cert: fs.readFileSync("servidor.pem"),              // certificado
  allowHTTP1: true,                                   // acepta también HTTP/1.1
};

const servidor = http2.createSecureServer(opciones, (peticion, respuesta) => {
  respuesta.setHeader("content-type", "text/plain");  // cabecera de respuesta
  respuesta.end(`usted habla HTTP/${peticion.httpVersion}\n`);   // versión usada
});

servidor.listen(8482, "127.0.0.1");                   // esta máquina, puerto 8482
```

```bash
node servidor_versiones.js &   # &: el servidor se ejecuta en segundo plano
# --cacert: confía en la autoridad de prueba; -v: muestra el diálogo
curl -sv --cacert ca.pem --resolve www.exemple.test:8482:127.0.0.1 \
    --http1.1 https://www.exemple.test:8482/
curl -sv --cacert ca.pem --resolve www.exemple.test:8482:127.0.0.1 \
    --http2 https://www.exemple.test:8482/
```

Líneas útiles de las dos salidas:

```text
* ALPN: curl offers http/1.1
* ALPN: server accepted http/1.1
> GET / HTTP/1.1
< HTTP/1.1 200 OK
usted habla HTTP/1.1

* ALPN: curl offers h2,http/1.1
* ALPN: server accepted h2
> GET / HTTP/2
< HTTP/2 200
usted habla HTTP/2.0
```

### Contar las conexiones

Tres direcciones pedidas en paralelo (`-Z`); `%{num_connects}` muestra el número de conexiones abiertas para cada una.

```bash
# {a,b,c}: curl fabrica tres direcciones; -o /dev/null: descarta el cuerpo
curl -s -Z --http1.1 --cacert ca.pem --resolve www.exemple.test:8482:127.0.0.1 \
    -o /dev/null -w '%{url_effective} : %{num_connects}\n' \
    'https://www.exemple.test:8482/{a,b,c}'
# el mismo comando en HTTP/2
curl -s -Z --http2 --cacert ca.pem --resolve www.exemple.test:8482:127.0.0.1 \
    -o /dev/null -w '%{url_effective} : %{num_connects}\n' \
    'https://www.exemple.test:8482/{a,b,c}'
```

| Versión | Conexiones abiertas para `a`, `b`, `c` |
|---|---|
| HTTP/1.1 | 1, 1, 1: una conexión por petición simultánea |
| HTTP/2 | 1, 0, 0: las tres comparten la misma |

HTTP/3 no se prueba aquí: el `curl` utilizado (8.5.0) responde que la opción `--http3` no está soportada.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Creer que hay que reescribir una aplicación para HTTP/2 | El sentido de los mensajes no cambia | Activar la versión en el servidor o en el [proxy](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit) |
| Conservar trucos de HTTP/1.1 (archivos agrupados, imágenes en varios dominios) | La multiplexación reduce su interés, y varios dominios obligan a varias conexiones | Medir antes de conservarlos |
| Abrir solo TCP 443 para HTTP/3 | QUIC pasa por UDP | Permitir también UDP |
| Enviar `Connection: close` en todas partes | Cada petición paga una apertura nueva | Reutilizar las conexiones |

## Buenas prácticas

- Dejar que el servidor web negocie la versión ([Caddy, nginx, Apache](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web)).
- En un programa, reutilizar el mismo objeto de conexión para varias peticiones.
- Comprobar la versión realmente usada (`curl -v`, herramientas del navegador) antes de sacar conclusiones.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Sentido | Idéntico en todas las versiones |
| HTTP/1.1 | Texto, conexión persistente, una respuesta cada vez |
| HTTP/2 | Tramas binarias, flujos multiplexados sobre TCP |
| HTTP/3 | Sobre QUIC: una pérdida solo bloquea un flujo |
| Elección | ALPN para `h2`, `Alt-Svc` para anunciar `h3` |
