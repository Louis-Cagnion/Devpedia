---
order: 3
---

# Transporte y programación de red

La [subsección anterior](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets) lleva un paquete de una máquina a otra. Queda entregarlo al **programa** correcto y decidir qué hacer si se pierde. Es el trabajo del **transporte**, y esta subsección muestra cómo lo usa un programa.

## El papel del transporte

Una máquina ejecuta muchos programas a la vez: navegador, correo, juego. La dirección IP designa la máquina; el **puerto**, un número, designa el programa.

```text
   cliente 192.168.1.10                         servidor 203.0.113.10
  +---------------------+                     +---------------------+
  | navegador :50000  --|----- IP (paquetes) -|--> :443 servidor web|
  | correo    :50001    |                     |    :22  acceso SSH  |
  +---------------------+                     +---------------------+
        programas             la máquina             programas
```

SSH es el protocolo que permite abrir una [sesión remota](/?c=reseau&s=acces-distant-et-transferts&p=ssh) en una máquina.

| Capa | Pregunta | Respuesta |
|---|---|---|
| [Enlace](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip) | ¿A qué vecino entregar? | La dirección MAC, el número de la tarjeta de red |
| [IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=ip-et-trajet-des-paquets) | ¿A qué máquina? | La dirección IP |
| **Transporte** | ¿A qué programa? ¿Y si se pierde? | El puerto y el protocolo de transporte |

## TCP, UDP, QUIC

Un **protocolo** es un conjunto de reglas de intercambio. Tres protocolos de transporte aparecen por todas partes.

| | **TCP** | **UDP** | **QUIC** |
|---|---|---|---|
| Nombre completo | *Transmission Control Protocol* | *User Datagram Protocol* | QUIC (un nombre, no unas siglas) |
| Conexión que abrir antes de enviar | Sí | No | Sí |
| Llegada y orden garantizados | Sí | No | Sí, flujo por flujo |
| Qué recibe el programa | Un flujo continuo de bytes | Mensajes separados (**datagramas**) | Varios flujos independientes |
| Cifrado incluido | No | No | Sí |
| Transportado por | IP | IP | UDP |
| Ejemplo de uso | Páginas web, SSH, correo | Resolución de nombres, voz y vídeo en directo | HTTP/3, la versión reciente del protocolo de la web |
| Referencia (documento oficial, una **RFC**) | [RFC 9293](https://www.rfc-editor.org/rfc/rfc9293) | [RFC 768](https://www.rfc-editor.org/rfc/rfc768) | [RFC 9000](https://www.rfc-editor.org/rfc/rfc9000) |

Un **byte** son 8 bits (8 cifras que valen 0 o 1). Un **flujo** es una serie de bytes que llega en el orden de envío, sin separación entre los envíos.

## En esta subsección

| Orden | Capítulo | La pregunta que trata |
|---|---|---|
| 1 | [Puertos y sockets](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) | ¿Cómo designar un programa? |
| 2 | [Abrir y cerrar una conexión TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) | ¿Qué se intercambia antes y después de los datos? |
| 3 | [Acuses, retransmisiones y tasa de transferencia de TCP](/?c=reseau&s=transport-et-programmation-reseau&p=fiabilite-et-debit-tcp) | ¿Cómo no se pierde nada y a qué velocidad? |
| 4 | [Hacer hablar a dos programas](/?c=reseau&s=transport-et-programmation-reseau&p=echanger-en-udp-et-tcp) | ¿Cómo escribir un intercambio UDP y uno TCP? |
| 5 | [Sockets y E/S no bloqueante](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante) | ¿Cómo atender a varios clientes a la vez? |
| 6 | [QUIC](/?c=reseau&s=transport-et-programmation-reseau&p=quic) | ¿Qué aporta un transporte construido sobre UDP? |
