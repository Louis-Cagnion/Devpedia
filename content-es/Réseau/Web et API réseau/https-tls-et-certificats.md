---
order: 3
---

# HTTPS, TLS y certificados

**HTTPS** es HTTP transportado dentro de **TLS** (*Transport Layer Security*), la capa que cifra los intercambios. La versión 1.3 la define la [RFC 9846](https://www.rfc-editor.org/rfc/rfc9846). El capítulo [servidores web](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web#los-puertos-80-y-443-y-https) muestra cómo activar HTTPS en un servidor; aquí se mira qué garantiza el protocolo y cómo lo comprueba.

## Tres garantías

| Garantía | Pregunta | Medio |
|---|---|---|
| **Confidencialidad** | ¿Puede un intermediario leer? | Cifrado |
| **Integridad** | ¿Puede modificar sin que se note? | Control de autenticidad de cada bloque |
| **Autenticación del servidor** | ¿Es de verdad `www.exemple.test`? | Certificado |

TLS no dice nada sobre la honradez del sitio ni sobre lo que el servidor hace con los datos recibidos.

Un **certificado** es un archivo público que vincula un nombre con una **clave pública**, con la firma de una **autoridad de certificación** (CA). La clave pública va emparejada con una **clave privada** que solo posee el servidor ([criptografía aplicada](/?c=securite&s=cybersecurite&p=cryptographie-appliquee)).

## El saludo (handshake)

El **saludo** (*handshake*) es el intercambio de apertura que precede a los datos, después de la [apertura TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#tres-intercambios).

```text
 cliente                                            servidor
   | ClientHello  (nombre pedido, clave efímera) ---->|
   |<---------- ServerHello  (clave efímera)          |
   |<---------- EncryptedExtensions  (cifrado aquí)   |
   |<---------- Certificate                           |
   |<---------- CertificateVerify (prueba de la clave)|
   |<---------- Finished                              |
   | Finished ---------------------------------------->|
   |====== petición HTTP cifrada =====================>|
```

| Mensaje | Qué aporta |
|---|---|
| `ClientHello`, `ServerHello` | Las **claves efímeras** (desechables, propias de esta conexión) de las que los dos lados sacan el mismo secreto |
| `EncryptedExtensions` | Ajustes, ya cifrados |
| `Certificate` | La cadena de certificados |
| `CertificateVerify` | Una firma que demuestra que el servidor posee la clave privada |
| `Finished` | Un control de que nadie ha alterado el intercambio |

Estas claves desechables dan la **confidencialidad persistente**: robar más tarde la clave privada del servidor no descifra las conversaciones antiguas grabadas (RFC 9846). Los modos de 0 o 1 ida y vuelta los retoma [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic#negociacion-con-tls).

## La cadena de confianza

Su sistema y su navegador guardan una lista de **autoridades raíz** en las que confían. El certificado de un sitio suele estar firmado por una **autoridad intermedia**, a su vez firmada por una raíz.

```text
 autoridad raíz         (ya en el almacén de confianza de la máquina)
      | firma
 autoridad intermedia   (enviada por el servidor)
      | firma
 certificado del sitio  (enviado por el servidor)
```

El cliente comprueba cada eslabón ([RFC 5280](https://www.rfc-editor.org/rfc/rfc5280)):

| Control | Fallo típico |
|---|---|
| La firma de cada certificado remonta a una raíz conocida | Autoridad desconocida |
| La fecha de hoy está en el periodo de validez | Certificado caducado |
| El nombre pedido figura en el campo **SAN** (*Subject Alternative Name*) | Nombre incorrecto |
| El certificado no ha sido revocado (anulado antes de su término), según el programa | Certificado anulado |

### Fabricar una cadena de prueba

[`openssl`](https://docs.openssl.org) es una caja de herramientas de línea de comandos para estos archivos. Se crea una autoridad y después un certificado de sitio firmado por ella.

```bash
# autoridad de prueba: clave ca.key y certificado ca.pem, válido 30 días, sin contraseña
openssl req -x509 -newkey rsa:2048 -nodes -days 30 -keyout ca.key -out ca.pem \
    -subj "/CN=Autoridad de prueba"
# clave del sitio y solicitud de firma (servidor.csr)
openssl req -newkey rsa:2048 -nodes -keyout servidor.key -out servidor.csr \
    -subj "/CN=www.exemple.test"
# los nombres cubiertos (SAN) y «esto no es una autoridad»
printf 'subjectAltName=DNS:www.exemple.test\nbasicConstraints=CA:FALSE\n' > servidor.ext
# la autoridad firma la solicitud
openssl x509 -req -in servidor.csr -CA ca.pem -CAkey ca.key -CAcreateserial -days 30 \
    -extfile servidor.ext -out servidor.pem
```

Aquí no hay intermedia. Leer el certificado obtenido:

```bash
# -noout: no muestra el propio archivo; -ext: muestra la extensión pedida
openssl x509 -in servidor.pem -noout -subject -issuer -dates -ext subjectAltName
```

```text
subject=CN = www.exemple.test
issuer=CN = Autoridad de prueba
notBefore=Dec 28 09:41:49 2026 GMT
notAfter=Jan 27 09:41:49 2027 GMT
X509v3 Subject Alternative Name:
    DNS:www.exemple.test
```

### Observar las comprobaciones

`openssl s_server` hace de servidor de prueba y `openssl s_client` de cliente.

```bash
# servidor de prueba en el puerto 8483; -www: responde con una página de diagnóstico
openssl s_server -accept 127.0.0.1:8483 -cert servidor.pem -key servidor.key -www -quiet &
# -servername: el nombre pedido; -verify_hostname: el nombre que comprobar
openssl s_client -connect 127.0.0.1:8483 -servername www.exemple.test \
    -CAfile ca.pem -verify_hostname www.exemple.test </dev/null
```

`</dev/null` cierra enseguida la entrada para que el comando termine. Líneas útiles:

```text
 0 s:CN = www.exemple.test
   i:CN = Autoridad de prueba
Verification: OK
Verified peername: www.exemple.test
New, TLSv1.3, Cipher is TLS_AES_256_GCM_SHA384
```

`s:` es el sujeto del certificado, `i:` su emisor. Con `-msg`, el mismo comando lista los mensajes del esquema anterior, en orden.

Tres maneras de fallar:

| Prueba | Mensaje obtenido |
|---|---|
| Sin `-CAfile` (autoridad desconocida) | `unable to verify the first certificate` |
| `-verify_hostname banco.exemple.test` | `hostname mismatch` |
| Fecha llevada más allá de la caducidad (`openssl verify -attime`) | `certificate has expired` |

`curl` rechaza de la misma manera:

```bash
# el nombre banco.exemple.test lleva al servidor de prueba: el certificado no lo cubre
curl -sS --cacert ca.pem --resolve banco.exemple.test:8483:127.0.0.1 \
    https://banco.exemple.test:8483/
# sin --cacert: nuestra autoridad de prueba es desconocida para la máquina
curl -sS --resolve www.exemple.test:8483:127.0.0.1 https://www.exemple.test:8483/
```

```text
curl: (60) SSL: no alternative certificate subject name matches
    target host name 'banco.exemple.test'
curl: (60) SSL certificate problem: unable to get local issuer certificate
```

La tentación es desactivar el control: [vea lo que eso desactiva realmente](/?c=securite&s=cybersecurite&p=desactiver-la-verification-tls).

## El nombre pedido: SNI

Una misma dirección IP puede alojar varios sitios. El cliente anuncia el nombre que quiere en el `ClientHello` con **SNI** (*Server Name Indication*, [RFC 6066](https://www.rfc-editor.org/rfc/rfc6066)), para que el servidor elija el certificado correcto.

```bash
# -cert2 y -key2: segundo certificado, servido cuando el nombre es otro.exemple.test
openssl s_server -accept 127.0.0.1:8483 -cert servidor.pem -key servidor.key \
    -servername otro.exemple.test -cert2 otro.pem -key2 otro.key -www -quiet &
```

`otro.pem` y `otro.key` se fabrican como los del sitio, con el otro nombre (pare antes el primer servidor, que ocupa el puerto: `kill %1` detiene la tarea en segundo plano).

| `-servername` enviado | Sujeto del certificado recibido |
|---|---|
| `www.exemple.test` | `CN = www.exemple.test` |
| `otro.exemple.test` | `CN = otro.exemple.test` |

SNI viaja en claro: un observador puede leer el nombre del sitio visitado, salvo con la extensión *Encrypted Client Hello* ([RFC 9849](https://www.rfc-editor.org/rfc/rfc9849)).

## Renovación

Un certificado tiene una fecha de fin. Pasada esta, todos los clientes rechazan la conexión.

| Paso | Medio |
|---|---|
| Obtener un certificado reconocido | Una autoridad como [Let's Encrypt](https://letsencrypt.org/docs/), gratuita |
| Demostrar que se controla el nombre y después renovar sin intervención | El protocolo **ACME** ([RFC 8555](https://www.rfc-editor.org/rfc/rfc8555)) |
| Vigilar | Una alerta mucho antes de la fecha `notAfter` |

La duración de validez de los certificados públicos es corta y evoluciona: las [preguntas frecuentes de Let's Encrypt](https://letsencrypt.org/docs/faq/) indican la suya.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Desactivar la verificación para «que funcione» | Cualquiera puede hacerse pasar por el servidor | Confiar en el certificado concreto (`--cacert`) |
| Olvidar el certificado intermedio | Algunos clientes ya no encuentran la cadena | Servir la cadena completa |
| Confirmar la clave privada en un repositorio | Permite suplantar el sitio | Archivo protegido, fuera del repositorio; sustituirla si se filtra |
| Poner el nombre solo en `CN` | Los clientes comprueban el SAN | Rellenar siempre `subjectAltName` |
| Renovar a mano | Olvido y después sitio caído | Automatizar con ACME y vigilar |

## Buenas prácticas

- Redirigir HTTP a HTTPS.
- Dejar que el servidor web o el proxy gestionen TLS, con sus ajustes por defecto actualizados.
- Reservar los certificados autofirmados para las pruebas.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Garantías | Confidencialidad, integridad, autenticación del servidor |
| Cadena | Sitio, intermedia, raíz de confianza |
| Comprobaciones | Firma, fechas, nombre (SAN) |
| SNI | Nombre pedido, visible sin ECH |
| Fin de validez | Renovar automáticamente |
