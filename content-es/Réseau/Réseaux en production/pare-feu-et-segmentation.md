---
order: 1
---

# Cortafuegos y segmentación

Un **cortafuegos** (*firewall*) es un programa o un aparato que examina el tráfico y bloquea lo que considera inapropiado o peligroso ([RFC 2979](https://www.rfc-editor.org/rfc/rfc2979), un documento de referencia de Internet). La **segmentación** consiste en dividir una red en trozos, para que el cortafuegos tenga fronteras donde filtrar. Los comandos [UFW y firewalld](/?c=infrastructure-devops&s=administration-systeme&p=pare-feu-ufw-firewalld), para proteger un servidor, tienen su propio capítulo.

## Filtrar

Un cortafuegos aplica una lista de **reglas**: unas condiciones seguidas de una decisión. Las condiciones se refieren a lo que los paquetes (las unidades de datos que circulan por la red) llevan en su cabecera, y a la tarjeta de red por la que pasan.

| Criterio | Ejemplo |
|---|---|
| Dirección de origen | `10.0.1.10` |
| Dirección de destino | `10.0.2.0/24` (un [bloque de direcciones](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr)) |
| Protocolo | [TCP, UDP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) (los dos transportes de Internet) o [ICMP](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp) (los mensajes de servicio) |
| [Puerto](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) (número que designa un programa) | `443` |
| Tarjeta y sentido | Lo que entra por la tarjeta del lado de Internet |

Una regla acepta el paquete o lo bloquea. Para bloquear hay dos maneras.

| Decisión | Qué hace el cortafuegos | Qué ve el emisor |
|---|---|---|
| **Rechazar** (*reject*) | Abandona el paquete y devuelve un mensaje de error | El programa falla enseguida ([conexión rechazada](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#reinicio-y-time-wait)) |
| **Descartar** (*drop*) | Abandona el paquete sin decir nada | El programa espera y luego desiste ([petición sin respuesta](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp#cuando-la-peticion-queda-sin-respuesta)) |

El filtrado que se aplica a la propia petición web (su dirección, sus cabeceras, su contenido) es cosa de otra herramienta, el [WAF](/?c=securite&s=cybersecurite&p=waf-pare-feu-applicatif) (cortafuegos de aplicaciones).

## Con o sin estado

Un intercambio tiene una ida y una vuelta. Las dos familias de cortafuegos tratan la vuelta de forma distinta ([NIST SP 800-41](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-41r1.pdf), la guía de cortafuegos del instituto estadounidense de normalización).

| | **Sin estado** (*stateless*) | **Con estado** (*stateful*) |
|---|---|---|
| Principio | Juzga cada paquete por separado | Mantiene una tabla de las conexiones en curso |
| Respuestas | Hace falta una regla para permitirlas | Reconocidas: pertenecen a una conexión aceptada |
| Efecto de una respuesta «inventada» | Pasa si se parece a una respuesta permitida | Bloqueada: ninguna conexión le corresponde |
| Coste | Poca memoria | Memoria para cada conexión |

```text
ida    : 10.0.1.10:50000 -> 10.0.2.11:3000   regla «TCP al puerto 3000»: aceptado
                                              el estado retiene la conexión
vuelta : 10.0.2.11:3000  -> 10.0.1.10:50000   conexión conocida: aceptado, sin regla
```

Sin estado, habría que abrir además un amplio [rango de puertos](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets#los-rangos) para la vuelta, porque el puerto del cliente lo elige al azar su sistema.

## Zonas y DMZ

Una **zona** es un grupo de redes con el mismo nivel de confianza. Las reglas se describen entonces de zona a zona, en lugar de máquina por máquina.

La **DMZ** es la zona de las máquinas que se quiere que sean accesibles desde Internet (servidor web, correo, [proxy inverso](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit), un intermediario colocado delante de los servidores). Si una se ve comprometida, el cortafuegos sigue separando al atacante del resto de la red: el tráfico entre la DMZ y el interior sigue pasando por sus reglas ([NIST SP 800-41](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-41r1.pdf), sección 3).

```text
              Internet
                 |
          [ cortafuegos externo ]
                 |
      DMZ   10.0.1.0/24   (proxy inverso)
                 |
          [ cortafuegos interno ]
                 |
   interna  10.0.2.0/24 (aplicación)   10.0.3.0/24 (base de datos)
```

| Zona | Quién puede entrar |
|---|---|
| DMZ | Internet, solo por el puerto `443` del proxy (el de [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), la Web cifrada) |
| Aplicación | El proxy de la DMZ, en el puerto `3000` |
| Datos | Los servidores de aplicación, en el puerto `3306` |

La separación se hace con [VLAN](/?c=reseau&s=bases-et-reseau-local&p=vlan) (redes virtuales en un mismo conmutador), cables distintos o redes virtuales en un [proveedor de alojamiento](/?c=reseau&s=reseaux-en-production&p=reseaux-docker-kubernetes-et-cloud). Un solo cortafuegos con tres tarjetas también puede sostener las dos fronteras del esquema.

## Denegación por defecto

La **política por defecto** es la decisión que se toma cuando ninguna regla corresponde. La **denegación por defecto** (*deny by default*) bloquea todo lo que no está permitido expresamente, tanto de entrada como de salida.

| Política por defecto | Efecto de un olvido |
|---|---|
| Aceptar todo y bloquear lo conocido | Lo que no está en la lista queda abierto, sin que nada lo señale |
| Rechazar todo y permitir lo útil | Lo que no está en la lista no funciona, y uno se da cuenta |

En Linux, [`nftables`](https://www.netfilter.org/projects/nftables/manpage.html) (la herramienta `nft`) configura el filtro del núcleo (el corazón del sistema). El archivo siguiente aplica el esquema a un cortafuegos que **hace pasar** los paquetes entre cuatro tarjetas: `eth0` (Internet), `eth1` (DMZ), `eth2` (aplicación) y `eth3` (datos). Exige permisos de administrador y **no se ha ejecutado**.

```text
# table: un contenedor de reglas; inet sirve para IPv4 e IPv6
table inet cortafuegos {
    # cadena: una lista de reglas; «hook forward» = los paquetes que pasan
    chain transito {
        # policy drop: todo lo que ninguna regla acepta se descarta
        type filter hook forward priority filter; policy drop;

        # con estado: la continuación de una conexión ya aceptada pasa
        ct state established,related accept
        # paquetes incoherentes con toda conexión conocida: descartados
        ct state invalid drop

        # de Internet al proxy de la DMZ, solo en HTTPS
        iifname "eth0" oifname "eth1" ip daddr 10.0.1.10 tcp dport 443 accept
        # del proxy a los dos servidores de aplicación
        iifname "eth1" oifname "eth2" ip daddr { 10.0.2.11, 10.0.2.12 } tcp dport 3000 accept
        # de los servidores de aplicación a la base de datos
        iifname "eth2" oifname "eth3" ip saddr { 10.0.2.11, 10.0.2.12 } \
            ip daddr 10.0.3.10 tcp dport 3306 accept
    }
}
```

`iifname` designa la tarjeta de entrada, `oifname` la de salida, `ip daddr` la dirección de destino, `tcp dport` el puerto de destino, `ct state` el estado de la conexión, y `\` continúa una regla en la línea siguiente. Queda un último paso que se trata aparte de estas reglas.

| Paso | Detalle |
|---|---|
| Pasar de `203.0.113.10` a `10.0.1.10` | Una [redirección de puertos](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat#redireccion-entrante) (NAT), aplicada antes del filtrado: por eso la regla apunta a la dirección privada |

Para proteger la propia máquina (y no lo que la atraviesa), las reglas se refieren a los paquetes dirigidos a ella (`hook input`), o se ponen con [UFW](/?c=infrastructure-devops&s=administration-systeme&p=pare-feu-ufw-firewalld).

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Pasar la política a `drop` a distancia antes de permitir SSH | Se corta uno el acceso a la máquina | Permitir primero [SSH](/?c=reseau&s=acces-distant-et-transferts&p=ssh) y conservar una consola de emergencia |
| Filtrar solo IPv4 | La puerta [IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6) queda abierta | Usar `inet`, o escribir los dos juegos de reglas |
| Bloquear todo ICMP | Fallan funciones de red | [Filtrar por tipo](/?c=reseau&s=ip-et-trajet-des-paquets&p=icmp#filtrar-icmp) |
| Publicar un puerto de [Docker](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#publicar-un-puerto-hacia-el-exterior) confiando en UFW | El tráfico del contenedor se desvía antes de las reglas de UFW ([documentación de Docker](https://docs.docker.com/engine/network/packet-filtering-firewalls/)) | Publicar en `127.0.0.1`, o filtrar con los mecanismos previstos por Docker |
| Confundir NAT y cortafuegos | La [NAT](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat#limites) bloquea como efecto secundario, sin regla explícita | Escribir reglas |
| Filtrar solo la entrada | Un programa malicioso ya presente sale libremente | Filtrar también la salida (*egress*) |

## Buenas prácticas

- Partir de la denegación total y añadir una regla por cada necesidad real, anotando para qué sirve.
- Restringir cada regla al origen, el destino y el puerto necesarios.
- Colocar en zonas distintas lo que no tiene el mismo nivel de confianza.
- Releer las reglas con regularidad y quitar las que ya no sirven.
- Probar tras cada cambio lo que debe pasar **y** lo que debe quedar bloqueado.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Regla | Unas condiciones (direcciones, protocolo, puertos, tarjeta) y una decisión |
| Rechazar o descartar | Error inmediato, o silencio hasta agotar el plazo |
| Con estado | Las respuestas de una conexión aceptada pasan solas |
| DMZ | Las máquinas expuestas, separadas del interior por reglas |
| Denegación por defecto | Todo lo no permitido se bloquea |
