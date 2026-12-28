---
order: 7
---

# Las capas OSI y TCP/IP en un intercambio

Los capítulos anteriores han visto señales, tramas y direcciones. Las **capas** ordenan todo eso: cada una tiene una tarea y se apoya en la de abajo. Este capítulo las aplica a la petición de página del [hilo conductor](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local).

## Por qué capas

Un **protocolo** es un conjunto de reglas de intercambio. En lugar de un único protocolo gigante, se apilan varios, cada uno con una responsabilidad.

| Ventaja | Ejemplo |
|---|---|
| Cambiar una capa sin tocar las demás | Pasar del cable al [wifi](/?c=reseau&s=bases-et-reseau-local&p=wifi): la página web no cambia |
| Reutilizar | El mismo protocolo IP transporta la web, el correo, los juegos |
| Diagnosticar | Buscar la avería capa por capa |

Es como enviar un paquete: usted escribe la carta, se mete en un sobre, luego en una saca de correos y después en un camión. El camión no lee la carta.

## Los dos modelos frente a frente

Hay dos divisiones habituales. El **modelo OSI** (*Open Systems Interconnection*), normalizado por la [UIT](https://www.itu.int/rec/T-REC-X.200) (la agencia de telecomunicaciones de las Naciones Unidas, recomendación X.200), tiene 7 capas. El **modelo TCP/IP**, el de Internet, tiene 4 ([RFC 1122](https://www.rfc-editor.org/rfc/rfc1122), un documento de referencia de Internet).

| Capa OSI | Capa TCP/IP | Función | Ejemplos |
|---|---|---|---|
| 7. Aplicación | Aplicación | El protocolo del programa | HTTP (web), DNS (nombres) |
| 6. Presentación | Aplicación | Formato y cifrado de los datos | TLS, en este punto por aproximación |
| 5. Sesión | Aplicación | Abrir y seguir una conversación | Rara vez un protocolo aparte |
| 4. Transporte | Transporte | Intercambiar entre dos programas | **TCP**, **UDP** |
| 3. Red | Internet | Direccionar y encaminar entre redes | **IP**, el router |
| 2. Enlace | Enlace | Entregar a un vecino de la red local | Ethernet, direcciones MAC, conmutador |
| 1. Física | Enlace | La señal en el medio | Cable, fibra, ondas de radio |

La RFC 1122 precisa que su capa de aplicación reúne las funciones de las capas de presentación y aplicación de OSI. En la práctica se habla con los números de OSI («un problema de capa 2») aunque Internet siga TCP/IP.

| Sigla | Significado |
|---|---|
| **HTTP** | *HyperText Transfer Protocol*, el protocolo de las páginas web ([API y HTTP](/?c=infrastructure-devops&s=infrastructure&p=api-et-http)) |
| **[DNS](/?c=reseau&s=services-reseau&p=dns-resolution)** | *Domain Name System*, traduce un nombre como `www.exemple.test` a una dirección IP |
| **TLS** | *Transport Layer Security*, cifra los intercambios |
| **TCP** | *Transmission Control Protocol*, transporte fiable: numera y reenvía lo que se pierde ([sockets](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante)) |
| **UDP** | *User Datagram Protocol*, transporte sin garantía de llegada |
| **IP** | *Internet Protocol*, las direcciones y el encaminamiento ([fundamentos](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)) |

## El encapsulado en el hilo conductor

Al enviar, cada capa añade su **cabecera** (una información colocada delante de los datos) alrededor de lo que recibe de la capa superior. Es el **encapsulado**. El destinatario hace lo contrario: quita las cabeceras una a una, el **desencapsulado**.

```text
aplicación                                       [ petición HTTP ]
transporte                           [ cabecera TCP ][ petición HTTP ]
internet              [ cabecera IP ][ cabecera TCP ][ petición HTTP ]
enlace  [ cabecera Ethernet ][ cabecera IP ][ cabecera TCP ][ petición HTTP ][ FCS ]
física                        señal en el cable o en el aire
```

El **FCS** es el valor de control colocado al final de la [trama](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs). Cada nivel tiene un nombre para su unidad.

| Capa | Nombre de la unidad | Dirección usada | Valor en el hilo conductor |
|---|---|---|---|
| Aplicación | Mensaje | Nombre | `www.exemple.test` |
| Transporte | **Segmento** (TCP) o **datagrama** (UDP) | **Puerto**, número del programa de destino | 443 |
| Internet | **Paquete** | Dirección IP | `192.168.1.10` hacia `203.0.113.10` |
| Enlace | **Trama** | Dirección MAC | `...53:10` hacia `...53:01` |

Las cabeceras IPv4 y TCP ocupan cada una al menos 20 bytes ([RFC 791](https://www.rfc-editor.org/rfc/rfc791), [RFC 9293](https://www.rfc-editor.org/rfc/rfc9293)). Una trama transporta como mucho 1500 bytes de datos: quedan, pues, como mucho 1460 bytes para la aplicación cuando las dos cabeceras son mínimas.

El trayecto completo:

| Etapa | Quién | Capas leídas | Lo que cambia |
|---|---|---|---|
| 1 | Cliente `192.168.1.10` | 7 a 1 | Añade todas las cabeceras; MAC de destino = la del router |
| 2 | Conmutador | 1 y 2 | Nada, reenvía según la MAC |
| 3 | Router doméstico | 1 a 3 | Desecha la trama y fabrica una nueva para la red siguiente |
| 4 | Routers de Internet | 1 a 3 | Lo mismo en cada **salto** (paso por un router) |
| 5 | Servidor `203.0.113.10` | 1 a 7 | Quita las cabeceras y lee la petición |

Dos reglas que retener de esta tabla:

| Dirección | Durante el trayecto |
|---|---|
| **MAC** | Cambia en cada red atravesada |
| **IP** | Es la misma de extremo a extremo, **salvo** cuando un equipo la reescribe: es el **NAT**, que hace el router para las direcciones privadas como `192.168.1.10` ([NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat)) |

Antes de la primera trama han actuado otros dos mecanismos: el DNS ha traducido el nombre a `203.0.113.10`, y [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins) ha encontrado la MAC del router.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Creer que los modelos son una ley estricta | Algunos protocolos se solapan entre capas (TLS, ARP) | Usarlos como un mapa, no como una regla |
| Confundir paquete, trama y segmento | Designan niveles distintos | Usar el nombre del nivel implicado |
| Decir que la dirección IP no cambia nunca | El NAT la reescribe | Comprobar si hay un NAT en el camino |
| Buscar la avería arriba cuando el cable está desconectado | Las capas altas dependen de las bajas | Subir desde abajo |

## Buenas prácticas

- Diagnosticar de abajo arriba: enlace (tarjeta `UP`), IP, transporte, aplicación.
- En un mensaje de error, localizar la capa implicada (dirección inalcanzable, conexión rechazada, página con error).
- Cifrar en el nivel de aplicación o de transporte (HTTPS) sin contar con las capas bajas.

## Lo que hay que recordar

| Para recordar | Detalle |
|---|---|
| Dos modelos | OSI de 7 capas, TCP/IP de 4 |
| Encapsulado | Cada capa añade su cabecera, el destinatario las quita |
| Unidades | Mensaje, segmento o datagrama, paquete, trama |
| Trayecto | La MAC cambia en cada salto, la IP solo con un NAT |
