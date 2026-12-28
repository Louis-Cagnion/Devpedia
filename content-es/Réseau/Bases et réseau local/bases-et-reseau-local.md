---
order: 1
---

# Bases y red local

Una **red informática** es un conjunto de máquinas conectadas para intercambiarse datos. Esta subsección parte de las máquinas de un mismo lugar: quién pide y quién responde, cómo pasan los datos por un cable o por las ondas, y cómo una máquina encuentra a otra que tiene al lado.

## Qué es una red

Para intercambiarse datos, las máquinas necesitan tres cosas.

| Necesidad | Qué es | Ejemplo |
|---|---|---|
| Un **medio** | Lo que transporta la señal de una máquina a otra | Un cable, o las ondas de radio del wifi |
| Una **dirección** | Un número que designa la máquina de destino | `192.168.1.10` |
| Un **protocolo** | Un conjunto de reglas que los dos lados siguen para entenderse | HTTP, el protocolo de las páginas web |

Es la misma lógica que el correo: un medio de transporte, una dirección en el sobre y un idioma que el destinatario entiende.

```text
ordenador ---- medio ---- aparato de enlace ---- medio ---- otra máquina
(dirección)               (reenvía)                         (dirección)
```

## El hilo conductor

Todo el curso de Redes sigue el mismo intercambio: un ordenador de casa pide una página a un servidor lejano. Todas las direcciones siguientes están **reservadas para documentación**: no designan ninguna máquina real y se pueden copiar sin riesgo.

```text
  red local (la casa)                                   Internet

  cliente                        router                   servidor
  192.168.1.10/24 ------------ 192.168.1.1 ---- ... ---- www.exemple.test
  MAC 00:00:5e:00:53:10        MAC 00:00:5e:00:53:01      203.0.113.10, puerto 443
```

| Elemento | Valor | Significado, en una frase |
|---|---|---|
| Cliente | `192.168.1.10/24` | El ordenador que pide; `/24` indica que los 24 primeros bits de la dirección designan la red local ([véanse los fundamentos](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)) |
| **Puerta de enlace** | `192.168.1.1` | La puerta de salida de la red local, aquí el router |
| Servidor | `www.exemple.test`, `203.0.113.10` | La máquina que responde; un nombre legible y su dirección |
| **Puerto** | `443` | Un número que designa el programa al que se apunta en la máquina (aquí el servidor web cifrado) |
| **Dirección MAC** | `00:00:5e:00:53:10` | El número de la tarjeta de red, que sirve dentro de la red local |

Las direcciones `203.0.113.x` están reservadas para documentación por la [RFC 5737](https://www.rfc-editor.org/rfc/rfc5737) y los nombres en `.test` por la [RFC 6761](https://www.rfc-editor.org/rfc/rfc6761). Una **RFC** es un documento publicado por el IETF, el organismo que define los protocolos de Internet. Las direcciones MAC en `00:00:5e:00:53:..` están reservadas por la [RFC 9542](https://www.rfc-editor.org/rfc/rfc9542).

## En esta subsección

| Orden | Capítulo | La cuestión que trata |
|---|---|---|
| 1 | [Cliente, servidor y formas de redes](/?c=reseau&s=bases-et-reseau-local&p=client-serveur-lan-wan-et-topologies) | ¿Quién pide, quién responde y cómo se conectan las máquinas? |
| 2 | [Del disco a la señal](/?c=reseau&s=bases-et-reseau-local&p=du-disque-au-signal) | ¿Cómo se convierte un archivo en corriente, luz u onda? |
| 3 | [Ethernet, tramas y conmutadores](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) | ¿Cómo viajan los datos por un cable? |
| 4 | [El wifi](/?c=reseau&s=bases-et-reseau-local&p=wifi) | ¿Qué cambia sin cable? |
| 5 | [ARP y el descubrimiento de vecinos](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins) | ¿Cómo encontrar la tarjeta de red de una dirección IP vecina? |
| 6 | [Las VLAN](/?c=reseau&s=bases-et-reseau-local&p=vlan) | ¿Cómo dividir una red local en varias? |
| 7 | [Las capas OSI y TCP/IP](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip) | ¿Cómo encaja todo en un intercambio completo? |
