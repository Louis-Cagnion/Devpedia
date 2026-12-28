---
order: 7
---

# La traducción de direcciones (NAT)

El router de una casa suele recibir una sola dirección IPv4 [pública](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#direcciones-privadas-y-publicas) (utilizable en Internet) para todos sus aparatos. La **NAT** (*Network Address Translation*, traducción de direcciones) reescribe las direcciones al pasar para que la compartan ([RFC 3022](https://www.rfc-editor.org/rfc/rfc3022), documento de referencia de Internet).

## La necesidad

Las direcciones privadas (`192.168.1.10`) no se encaminan por Internet. El servidor no podría responder a una dirección que usan miles de redes.

```text
  192.168.1.10 ---+
                   \
  192.168.1.20 ------ router (NAT) -- 198.51.100.20 ----> servidor 203.0.113.10
                   /
  192.168.1.30 ---+
```

| Forma | Qué se reescribe |
|---|---|
| **NAT simple** (*Basic NAT*) | Solo la dirección IP: una dirección pública por máquina activa |
| **NAPT** (*Network Address Port Translation*) | La dirección **y el puerto**: una sola dirección pública para todos. Es lo que hace un router doméstico |

Un **puerto** es un número que designa un programa en una máquina.

## La tabla de traducción

Cuando un paquete sale, el router anota la correspondencia. A la vuelta, la lee al revés.

| Dirección y puerto privados | Dirección y puerto públicos | Destino |
|---|---|---|
| `192.168.1.10:50000` | `198.51.100.20:50000` | `203.0.113.10:443` |
| `192.168.1.20:50000` | `198.51.100.20:50001` | `203.0.113.10:443` |

Los dos puestos han elegido el mismo puerto `50000`: el router cambia uno para distinguirlos.

```text
ida    : origen 192.168.1.10:50000       -> reescrito como 198.51.100.20:50000
vuelta : destino 198.51.100.20:50000     -> reescrito como 192.168.1.10:50000
```

Una entrada sin uso se borra tras un plazo. Para **UDP** (un transporte sin conexión), la [RFC 4787](https://www.rfc-editor.org/rfc/rfc4787) pide que no sea inferior a 2 minutos, salvo excepciones. Un programa que permanece en silencio más tiempo envía pequeños mensajes periódicos para conservar su entrada.

La reescritura modifica la cabecera: el router recalcula las sumas de comprobación (los valores que detectan una alteración) de IP y de TCP o UDP.

## Redirección entrante

Sin una entrada en la tabla, un paquete llegado de Internet no sabe a qué puesto ir: se abandona. Para alojar un servicio en casa, se crea una entrada fija, la **redirección de puertos** (*port forwarding*).

```text
Internet -> 198.51.100.20:8443  ==redirección==>  192.168.1.20:443
```

| Ajuste de una redirección | Ejemplo |
|---|---|
| Puerto externo | `8443` |
| Máquina interna | `192.168.1.20` (dirección **fija**) |
| Puerto interno | `443` |
| Protocolo | TCP |

Se configura en la interfaz de administración del router. En un enrutador Linux, la herramienta [`nft`](https://www.netfilter.org/projects/nftables/manpage.html) la crea; los comandos siguientes exigen permisos de administrador (`sudo`) y **no se han ejecutado**. `eth1` designa aquí la tarjeta del lado de Internet.

```bash
# Permitir que el enrutador haga pasar paquetes entre sus tarjetas
sudo sysctl -w net.ipv4.ip_forward=1

# Crear una tabla «nat» para IPv4
sudo nft add table ip nat

# Cadena aplicada a la salida, después de elegir la ruta
sudo nft add chain ip nat postrouting '{ type nat hook postrouting priority srcnat; }'

# Salida por eth1: sustituir el origen por la dirección de esta tarjeta
sudo nft add rule ip nat postrouting oifname "eth1" masquerade

# Cadena aplicada a la llegada, antes de elegir la ruta
sudo nft add chain ip nat prerouting '{ type nat hook prerouting priority dstnat; }'

# Llegada por eth1, puerto TCP 8443: enviar a la máquina interna
sudo nft add rule ip nat prerouting iifname "eth1" tcp dport 8443 dnat to 192.168.1.20:443
```

La misma idea existe entre una máquina y sus máquinas virtuales: ver [QEMU y las redirecciones](/?c=infrastructure-devops&s=administration-systeme&p=qemu-kvm-et-disques-qcow2). El [túnel SSH](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) redirige puertos sin tocar el router.

## Límites

| Límite | Explicación |
|---|---|
| No hay conexión entrante espontánea | Hace falta una redirección, o que el interior haya hablado primero |
| Protocolos que escriben una dirección en sus datos (FTP, una transferencia de archivos) | El router debe entenderlos y corregirlos, cosa que el cifrado impide |
| **Doble NAT** | Dos aparatos en serie: hay que crear dos redirecciones |
| **NAT de operador** (*CGNAT*) | El propio operador comparte una dirección entre abonados, con el bloque `100.64.0.0/10` ([RFC 6598](https://www.rfc-editor.org/rfc/rfc6598)): la redirección en el router ya no basta para ser alcanzado |
| Registros | El servidor solo ve una dirección para todo un hogar |

La NAT **no es un cortafuegos**: bloquea las llegadas imprevistas como efecto secundario, sin ninguna regla de seguridad explícita. En [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6), las direcciones públicas hacen inútil este reparto: la protección recae en el cortafuegos (el filtro del tráfico).

Las aplicaciones [entre pares](/?c=reseau&s=services-reseau&p=protocoles-pair-a-pair), donde dos particulares se conectan directamente, son las primeras en verse afectadas por la NAT.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Redirigir a una dirección asignada al azar | Puede cambiar | Reservar una dirección fija para la máquina |
| Probar la redirección desde la propia red | Algunos routers no la tratan desde dentro | Probar desde una conexión exterior |
| Abrir un puerto hacia un servicio sin actualizar | Todo Internet puede alcanzarlo | Actualizar, autenticar o pasar por un túnel cifrado |
| Confundir la dirección del puesto con la que ve el servidor | El router la sustituye | Mirar las dos |

## Buenas prácticas

- Abrir solo los puertos necesarios y volver a cerrarlos después de usarlos.
- Revisar de vez en cuando las redirecciones activas.
- Para un acceso remoto, preferir un túnel cifrado a un puerto expuesto.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Función | Compartir una dirección pública entre varias máquinas |
| Mecanismo | Una tabla «privado, público», leída en los dos sentidos |
| Entrada | Únicamente por redirección explícita |
| Seguridad | La NAT no sustituye a un cortafuegos |
