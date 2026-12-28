---
order: 4
---

# FTP y FTPS

**FTP** (*File Transfer Protocol*) es el antiguo protocolo de transferencia de archivos de Internet, definido por la [RFC 959](https://www.rfc-editor.org/rfc/rfc959) (una RFC es un documento que fija una regla de Internet). No está cifrado. **FTPS** es FTP protegido con **TLS** (*Transport Layer Security*), el cifrado que usa [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats).

Para una necesidad nueva, prefiera [SFTP](/?c=reseau&s=acces-distant-et-transferts&p=sftp-et-scp).

## Dos conexiones

FTP abre **dos** [conexiones TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp):

```text
 cliente                                              servidor
   |====== control (puerto 21): comandos, respuestas =====|   toda la sesión
   |------ datos: un archivo o una lista -----------------|   una por transferencia
```

| Conexión | Contenido | Duración |
|---|---|---|
| Control | Comandos en texto y respuestas de tres cifras | Toda la sesión |
| Datos | El archivo o la lista de la carpeta | Lo que dura una transferencia |

Este es un ejemplo de diálogo en la conexión de control (`C`: cliente, `S`: servidor), con los textos de la RFC:

```text
S: 220 Service ready for new user.
C: USER alice
S: 331 User name okay, need password.
C: PASS contrasena-ejemplo
S: 230 User logged in, proceed.
C: PASV
S: 227 Entering Passive Mode (203,0,113,10,195,80).
C: RETR informe.txt
S: 150 File status okay; about to open data connection.
      (el archivo llega por la conexión de datos)
S: 226 Closing data connection.
C: QUIT
```

| Comando | Función |
|---|---|
| `USER`, `PASS` | Nombre de la cuenta y contraseña |
| `LIST` | Listar una carpeta |
| `RETR` | Recuperar un archivo |
| `STOR` | Depositar un archivo |
| `TYPE A` / `TYPE I` | Transferencia como texto (ASCII) o byte a byte (binaria) |
| `QUIT` | Terminar |

El tipo por defecto del protocolo es ASCII, que puede adaptar los finales de línea: un archivo que no es texto debe pasar en binario.

## Activo y pasivo

Queda por saber **quién** abre la conexión de datos.

```text
 modo activo                              modo pasivo
 cliente           servidor               cliente           servidor
   |-- PORT ------->|                       |-- PASV ------->|
   |                |                       |<- 227 + puerto-|
   |<== datos ======| desde el puerto 20    |== datos ======>| a ese puerto
   el SERVIDOR llama al cliente            el CLIENTE llama al servidor
```

| | Activo | Pasivo |
|---|---|---|
| Comando | `PORT`: el cliente anuncia su dirección y su puerto | `PASV`: el servidor anuncia los suyos |
| Quién abre los datos | El servidor | El cliente |
| Cliente detrás de un router doméstico | Suele fallar | Funciona |
| Lado del servidor | Salida desde el puerto 20 | Rango de puertos que abrir en su [cortafuegos](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) |

Un [router que traduce las direcciones](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) no acepta espontáneamente una conexión venida del exterior, y el cliente anuncia su dirección privada (`192.168.1.10`), inalcanzable desde Internet. De ahí el uso habitual del pasivo.

Los seis números de la respuesta `227` dan la dirección (los cuatro primeros) y el puerto (los dos últimos):

```text
227 Entering Passive Mode (203,0,113,10,195,80)
dirección: 203.0.113.10
puerto   : 195 x 256 + 80 = 50000
```

En [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6), los comandos `EPRT` y `EPSV` sustituyen a `PORT` y `PASV` ([RFC 2428](https://www.rfc-editor.org/rfc/rfc2428)).

## Sin cifrar

En FTP, el nombre, la contraseña y los archivos circulan **legibles**: cualquier máquina situada en el trayecto puede capturarlos. Por eso una cuenta FTP nunca debe compartir la contraseña de otro servicio.

## TLS: FTPS

FTPS cifra estos intercambios y permite al cliente verificar la identidad del servidor con su [certificado](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats). Hay dos formas de empezar.

| | Explícito | Implícito |
|---|---|---|
| Puerto de control | 21 | 990 |
| Comienzo | Sin cifrar y luego `AUTH TLS` | TLS desde el primer byte |
| Referencia | [RFC 4217](https://www.rfc-editor.org/rfc/rfc4217) | Uso fuera de la RFC 4217 |

```text
C: AUTH TLS          pedir el cifrado de la conexión de control
S: 234               aceptado: empieza la negociación TLS
C: PBSZ 0            paso previo obligatorio antes de PROT (0 con TLS)
C: PROT P            P (private): cifrar TAMBIÉN la conexión de datos
C: USER alice        lo que sigue circula cifrado
```

`PROT C` (*clear*) deja los datos sin cifrar, y es el estado inicial de la conexión de datos: sin `PROT P`, solo se protege el control.

Como el control está cifrado, un cortafuegos ya no puede leer en él el puerto que anuncia `PASV` para abrirlo sobre la marcha: el rango de puertos pasivos debe abrirse de antemano.

## En la práctica

[`curl`](https://curl.se/docs/manpage.html) es un programa de línea de comandos que transfiere datos mediante una dirección. Usa el modo pasivo por defecto.

```bash
# lista la carpeta; -u: cuenta (se pide la contraseña)
# --ssl-reqd: FTPS explícito, abandona si el servidor rechaza el cifrado
curl --ssl-reqd -u alice ftp://www.exemple.test/
# recupera informe.txt; -O: conserva el mismo nombre en local
curl --ssl-reqd -u alice -O ftp://www.exemple.test/informe.txt
# envía un archivo; -T: archivo que depositar (la / final designa una carpeta)
curl --ssl-reqd -u alice -T informe.txt ftp://www.exemple.test/deposito/
# ftps://: modo implícito
curl -u alice ftps://www.exemple.test/
# -P -: modo activo, con la dirección de la conexión de control
curl --ssl-reqd -u alice -P - ftp://www.exemple.test/
```

> **Trampa:** sin `--ssl-reqd`, una dirección `ftp://` envía la contraseña sin cifrar.

## Comparar FTP, FTPS, SFTP y SCP

| | FTP | FTPS | SFTP | SCP (comando `scp`) |
|---|---|---|---|---|
| Se apoya en | TCP | FTP y TLS | SSH | SSH |
| Cifrado | Ninguno | TLS | SSH | SSH |
| Conexiones | Dos | Dos | Una | Una |
| Puertos | 21 y datos | 21 o 990, y datos | 22 | 22 |
| Identidad del servidor | No verificada | Certificado | Clave de host | Clave de host |
| Recorrer las carpetas | Sí | Sí | Sí | No |
| Cortafuegos y NAT | Delicado | Más delicado | Sencillo | Sencillo |
| Uso | Archivos públicos antiguos | Socios que lo imponen | Elección por defecto | Copia rápida |

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| FTP en Internet | Contraseña legible | SFTP, o FTPS |
| Confundir FTPS y SFTP | Ni el mismo protocolo ni el mismo puerto | Preguntar cuál ofrece el servidor |
| TLS solo en el control | Archivos legibles | `PROT P` |
| Desactivar la verificación del certificado | Se acepta a un impostor ([véase por qué](/?c=securite&s=cybersecurite&p=desactiver-la-verification-tls)) | Corregir el certificado |
| Imagen o archivo comprimido en ASCII | Archivo alterado | Transferencia binaria |
| Conexión establecida pero la lista se queda bloqueada | La conexión de datos no pasa | Probar el pasivo, revisar el rango de puertos |

## Buenas prácticas

- Elegir SFTP cuando el servidor lo permita.
- Si no, exigir FTPS con `PROT P` en el servidor y `--ssl-reqd` en el cliente.
- Restringir el rango de puertos pasivos y abrirlo en el cortafuegos.

## Lo que hay que recordar

| Para recordar | Detalle |
|---|---|
| Dos conexiones | Control (21) y datos |
| Pasivo | El cliente abre las dos: atraviesa mejor los routers |
| FTP | Todo sin cifrar |
| FTPS | FTP y TLS; explícito (21) o implícito (990) |
