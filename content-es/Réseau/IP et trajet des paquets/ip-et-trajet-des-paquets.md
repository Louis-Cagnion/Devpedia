---
order: 2
---

# IP y el recorrido de los paquetes

La [subsección anterior](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) se detenía en la puerta de la red local. Aquí los datos la cruzan: cómo una dirección designa una máquina en cualquier parte, cómo cada repetidor elige el resto del camino y cómo vuelve la respuesta.

## El papel de IP

**IP** (*Internet Protocol*) es el protocolo (un conjunto de reglas de intercambio) que da una dirección a cada máquina y lleva los datos de una red a otra, divididos en bloques llamados **paquetes**.

| IP hace | IP no hace |
|---|---|
| Direccionar el origen y el destino | Garantizar que el paquete llegue |
| Hacer avanzar el paquete de red en red | Garantizar que los paquetes lleguen en orden |
| Admitir redes de naturaleza distinta (cable, wifi, fibra) | Reenviar un paquete perdido |

Lo que falta se añade por encima, en la capa de [transporte](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip) (la que une dos programas, con TCP en particular).

Hay dos versiones en servicio: **IPv4**, con direcciones de 32 bits (un **bit** vale 0 o 1), e **IPv6**, con direcciones de 128 bits.

## Esquema de ida y vuelta

El [hilo conductor](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) del curso: el cliente `192.168.1.10` pide una página al servidor `203.0.113.10`.

```text
                    ida: origen 192.168.1.10, destino 203.0.113.10
   cliente ----> router ----> routers de Internet ----> servidor
   cliente <---- router <---- routers de Internet <---- servidor
                    vuelta: las dos direcciones se intercambian
```

Un **router** es un aparato que conecta redes distintas y hace pasar los paquetes de una a otra. El router de casa sustituye al paso la dirección privada del cliente: es el [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat).

## En esta subsección

| Orden | Capítulo | La cuestión que trata |
|---|---|---|
| 1 | [Fundamentos de redes](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) | Dirección IP, máscara, puerta de enlace: ¿qué son? |
| 2 | [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) | ¿Cómo escribir y obtener una dirección de 128 bits? |
| 3 | [Calcular subredes](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr) | ¿Cómo dividir un bloque de direcciones? |
| 4 | [Elegir una ruta](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage) | ¿Por dónde enviar un paquete? |
| 5 | [El recorrido de un paquete](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet) | ¿Qué cambia en cada salto y cómo vuelve la respuesta? |
| 6 | [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp) | ¿Cómo señala la red un problema? |
| 7 | [El NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) | ¿Cómo comparte un router una sola dirección pública? |
| 8 | [MTU y fragmentación](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation) | ¿Qué hacer con un paquete demasiado grande? |
| 9 | [OSPF y BGP](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage-dynamique-ospf-bgp) | ¿Cómo aprenden los routers los caminos? |
