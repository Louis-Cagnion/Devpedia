---
order: 6
---

# QUIC

**QUIC** es un protocolo de transporte reciente ([RFC 9000](https://www.rfc-editor.org/rfc/rfc9000), un documento oficial de Internet): fiable como [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp), cifrado de serie y capaz de llevar varios intercambios independientes en una sola conexión. **HTTP/3**, la versión reciente del protocolo de las páginas web, se basa en él ([RFC 9114](https://www.rfc-editor.org/rfc/rfc9114)).

Este capítulo describe lo que dicen esos documentos: no se ejecuta ningún intercambio QUIC, porque la biblioteca estándar de Python no lo ofrece.

## Por qué encima de UDP

QUIC viaja en [datagramas UDP](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp#un-datagrama-udp) (mensajes autónomos, sin garantía). La RFC 9000 explica esta elección: facilita el despliegue en los sistemas y redes existentes.

```text
      TCP + cifrado                           QUIC
  +----------------------+          +----------------------------+
  | aplicación (HTTP/2)  |          | aplicación (HTTP/3)        |
  +----------------------+          +----------------------------+
  | TLS (cifrado)        |          | QUIC: fiabilidad, flujos,  |
  +----------------------+          |        congestión, TLS     |
  | TCP                  |          +----------------------------+
  +----------------------+          | UDP (puertos)              |
  | IP                   |          +----------------------------+
  +----------------------+          | IP                         |
                                    +----------------------------+
```

**TLS** (*Transport Layer Security*) es la capa de cifrado de la web: hace ilegibles los intercambios por el camino y permite al cliente comprobar con quién habla (ver [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats)).

| Tarea | Quién la hace bajo TCP | Quién la hace bajo QUIC |
|---|---|---|
| Designar el programa | Puerto TCP | Puerto UDP |
| Numerar, acusar, retransmitir | TCP, en el sistema | QUIC |
| Control de flujo y de [congestión](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp#control-de-congestion) | TCP | QUIC ([RFC 9002](https://www.rfc-editor.org/rfc/rfc9002)) |
| Cifrar | TLS, aparte | QUIC, con TLS 1.3 integrado |

UDP solo aporta los puertos: todo lo demás lo rehace QUIC.

## Negociación con TLS

Con TCP, primero hace falta el [saludo de TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#tres-intercambios) y después el del cifrado. QUIC reúne los dos ([RFC 9001](https://www.rfc-editor.org/rfc/rfc9001)).

```text
 TCP y luego TLS 1.3                     QUIC
 SYN        -------->                    primer paquete (con TLS)   -------->
            <-------- SYN+ACK                       <--------  respuesta (con TLS)
 ACK        -------->                    datos de la aplicación     -------->
 inicio TLS -------->
            <-------- respuesta TLS
 datos      -------->
```

Una **ida y vuelta** (**RTT**, *Round-Trip Time*) es el tiempo que tarda un mensaje en salir y volver la respuesta.

| Modo | Antes de enviar datos | Condición |
|---|---|---|
| **1-RTT** | Una ida y vuelta | Primer encuentro |
| **0-RTT** | Ninguna espera | El cliente ya ha hablado con este servidor y guarda información de la vez anterior |

El 0-RTT tiene un precio: un atacante puede **repetir** esos primeros datos (reenviarlos una segunda vez). Por eso la RFC 9001 lo reserva a las peticiones sin consecuencias molestas si se repiten: leer una página, sí; hacer un pedido, no.

El primer datagrama del cliente debe pesar al menos 1200 bytes. Y mientras no se haya verificado la dirección del interlocutor, el servidor no devuelve más del triple de lo que ha recibido: esto impide usarlo para inundar a una víctima cuya dirección se haya suplantado ([RFC 9000](https://www.rfc-editor.org/rfc/rfc9000)).

## Flujos independientes

Un **flujo** (*stream*) es una secuencia ordenada de bytes dentro de la conexión. Una conexión QUIC lleva varios, numerados.

Con [HTTP/2 sobre TCP](https://www.rfc-editor.org/rfc/rfc9113), varios archivos comparten **un solo** flujo TCP. Si se pierde un paquete, todo lo que sigue espera la retransmisión, incluso los archivos sin relación: es el **bloqueo en la cabeza de la cola** (*head-of-line blocking*).

```text
 TCP  :  [imagen][estilo][imagen X perdida][script][estilo]   todo se para en la X

 QUIC :  flujo 0  [imagen][imagen X perdida]                  solo el flujo 0 espera
         flujo 4  [estilo][estilo]                            entregado
         flujo 8  [script]                                    entregado
```

| | HTTP/2 sobre TCP | HTTP/3 sobre QUIC |
|---|---|---|
| Intercambios simultáneos | Sí, sobre un flujo TCP | Sí, un flujo QUIC cada uno |
| Una pérdida bloquea | Todos los intercambios | Solo el flujo afectado |
| Número de paquete tras un reenvío | El número de secuencia original | Siempre un número nuevo |

El último punto ayuda a medir la ida y vuelta: un acuse designa sin ambigüedad la copia recibida ([RFC 9002](https://www.rfc-editor.org/rfc/rfc9002)), cosa que TCP no puede hacer de entrada.

## Cambio de red

Una conexión TCP está ligada a [cuatro valores](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#la-cuadrupla-de-una-conexion): direcciones y puertos. Un teléfono que pasa del [wifi](/?c=reseau&s=bases-et-reseau-local&p=wifi) a la red móvil cambia de dirección, y la conexión muere.

QUIC identifica la conexión con un **identificador de conexión**, incluido en sus paquetes. La dirección puede cambiar: es la **migración de conexión** ([RFC 9000](https://www.rfc-editor.org/rfc/rfc9000)).

```text
 antes   :  192.168.1.10:50000  --- identificador A --->  203.0.113.10:443
 después :  198.51.100.77:61000 --- identificador B --->  203.0.113.10:443
            la misma conexión: los flujos continúan
```

| Regla | Detalle |
|---|---|
| Quién puede migrar | Solo el **cliente**, en esta versión |
| Privacidad | El identificador cambia con el camino, para que un observador no relacione las dos direcciones |
| Verificación | El servidor prueba el nuevo camino antes de enviar mucho por él |
| [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) | Un cambio de puerto por el router se tolera de la misma manera |

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Abrir solo el puerto TCP 443 en el cortafuegos (el filtro del tráfico) | HTTP/3 pasa por **UDP** 443 (u otro puerto anunciado) | Permitir también UDP, o aceptar el repliegue a TCP |
| Enviar en 0-RTT una acción que modifica datos | Puede repetirse | Reservar el 0-RTT para la lectura |
| Creer que aquí UDP significa «no fiable» | QUIC añade la fiabilidad | Distinguir el portador del protocolo |
| Esperar flujos ordenados entre sí | Solo se garantiza el orden **dentro** de un flujo | No hacer que un flujo dependa de otro |
| Creer que QUIC elimina toda espera tras una pérdida | El flujo afectado espera su retransmisión | Repartir los datos independientes en flujos distintos |

## Buenas prácticas

- Usar una biblioteca o un servidor web que implemente QUIC, no escribirlo uno mismo.
- Conservar un acceso en HTTP/2 sobre TCP: una red puede filtrar UDP.
- Buscar la versión usada en las herramientas del navegador antes de diagnosticar una lentitud.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Portador | UDP; la fiabilidad y el cifrado están en QUIC |
| Apertura | 1-RTT, o 0-RTT si ya se conoce (repetible) |
| Flujos | Independientes: una pérdida solo bloquea uno |
| Migración | La conexión sobrevive a un cambio de dirección |
| Uso | HTTP/3 |
