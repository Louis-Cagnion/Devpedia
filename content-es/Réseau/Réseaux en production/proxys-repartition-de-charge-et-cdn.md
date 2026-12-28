---
order: 3
---

# Proxys, balanceo de carga y CDN

Cuando las peticiones se multiplican, una sola máquina ya no basta. Se colocan entonces **intermediarios** entre los clientes y los servidores: programas que reciben las peticiones y las reenvían. Este capítulo los sitúa unos respecto a otros; los detalles están en los capítulos enlazados.

## Directo o inverso

Un **proxy** (*intermediario*) habla en nombre de otro. La diferencia entre sus dos formas es el lado que representa; [el proxy directo frente al proxy inverso](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit#proxy-directo-frente-a-proxy-inverso) los detalla con sus esquemas.

```text
 proxy directo :  puestos ---> [ proxy ] ---> Internet ---> sitio
 proxy inverso :  clientes ---> Internet ---> [ proxy ] ---> servidores del sitio
```

| | Proxy directo | Proxy inverso |
|---|---|---|
| Habla en nombre de | Los clientes | Los servidores |
| Lo elige | La organización de los puestos | El equipo del sitio |
| El cliente lo sabe | Sí, está configurado para usarlo | No, cree que habla con el sitio |

Una forma de proxy directo es **SOCKS** ([RFC 1928](https://www.rfc-editor.org/rfc/rfc1928)): el cliente le pide que abra una conexión hacia el destino que quiera, y el proxy retransmite los bytes sin interpretarlos. Es lo que ofrece [`ssh -D`](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#las-tres-formas-de-redireccion).

Un proxy corta la conexión en dos: el servidor ve la dirección del proxy y no la del cliente, salvo que se la transmita ([esta trampa](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit#la-trampa-de-la-direccion-vista-detras-de-un-proxy)).

## Repartir

Un **balanceador de carga** (*load balancer*) es el proxy inverso que elige, para cada petición, uno de varios servidores idénticos. Las estrategias (por turnos, al de menos conexiones) se explican en [el balanceo de carga](/?c=infrastructure-devops&s=conception-a-grande-echelle&p=autoscaling-et-repartition-de-charge#el-balanceador-de-carga-load-balancer).

```text
                          +--> 10.0.2.11:3000
 cliente --> balanceador -+
             10.0.1.10    +--> 10.0.2.12:3000
```

Puede decidir en dos niveles.

| Nivel | Qué lee | Qué puede hacer | Ejemplo |
|---|---|---|---|
| **Transporte** (llamado «capa 4») | Direcciones y [puertos](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) | Retransmitir cualquier intercambio TCP o UDP | [Módulo `stream` de nginx](https://nginx.org/en/docs/stream/ngx_stream_proxy_module.html) |
| **Aplicación** (llamado «capa 7») | La petición [HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) (el protocolo de la Web): ruta, cabeceras | Enviar `/api` a un grupo y `/images` a otro | [Proxy inverso](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit#un-ejemplo-con-nginx) |

Los números de capa son los del [modelo OSI](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip), una división de la red en siete niveles. Una aplicación que guarda en memoria los datos de un visitante da problemas en cuanto este cambia de servidor: ver [los tokens de sesión](/?c=securite&s=sessions-et-tokens&p=jwt-et-tokens).

## Comprobaciones de salud

Una **comprobación de salud** (*health check*) prueba cada servidor para dejar de enviar peticiones al que está averiado.

| Tipo | Cómo se detecta la avería | Ejemplo |
|---|---|---|
| **Pasiva** | Las peticiones reales que fallan | nginx: `max_fails` (1 fallo por defecto) en `fail_timeout` (10 s por defecto) aparta el servidor durante el mismo tiempo |
| **Activa** | Una petición de prueba enviada con regularidad | Según el programa; en nginx, reservada a la oferta de pago |

Los valores de nginx proceden de la documentación del [módulo `upstream`](https://nginx.org/en/docs/http/ngx_http_upstream_module.html).

Este programa muestra el principio con tres «servidores» en su máquina (`127.0.0.1`), uno de ellos averiado. No es un balanceador: solo muestra el puerto que se elegiría. Un [socket](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) es la puerta por la que un programa se comunica por la red.

```python
import socket                                    # las conexiones de red

# tres servidores de aplicación: (dirección, puerto); aquí la propia máquina
servidores = [("127.0.0.1", 8491), ("127.0.0.1", 8492), ("127.0.0.1", 8493)]


def esta_sano(servidor):
    """
    @brief Comprueba si una conexión TCP se abre en menos de un segundo.

    @param servidor par (dirección, puerto)

    @returns True si la conexión se abre, False si no
    """
    try:
        # abre la conexión y la cierra enseguida (bloque with)
        with socket.create_connection(servidor, timeout=1):
            return True
    except OSError:                              # rechazo, silencio, red inaccesible
        return False


# 8491 y 8493 escuchan (servidores en marcha); nada escucha en 8492 (servidor averiado)
escuchas = [socket.create_server(servidores[0]), socket.create_server(servidores[2])]
sanos = [s for s in servidores if esta_sano(s)]
print("sanos:", [puerto for _, puerto in sanos])
for numero in range(1, 5):                       # cuatro peticiones que repartir
    # % es el resto de la división: se recorren los servidores sanos por turnos
    _, puerto = sanos[(numero - 1) % len(sanos)]
    print(f"petición {numero} -> puerto {puerto}")
escuchas[0].close()                              # el servidor 8491 cae a su vez
print("sanos:", [puerto for host, puerto in servidores if esta_sano((host, puerto))])
escuchas[1].close()                              # fin de la prueba
```

```text
sanos: [8491, 8493]
petición 1 -> puerto 8491
petición 2 -> puerto 8493
petición 3 -> puerto 8491
petición 4 -> puerto 8493
sanos: [8493]
```

Un puerto abierto demuestra que el programa acepta conexiones, no que responda correctamente. Una comprobación más fina pide una página dedicada (a menudo `/health`) que controla también aquello de lo que depende la aplicación.

## CDN

Un **CDN** (*Content Delivery Network*, red de distribución de contenidos) guarda copias de los archivos en servidores repartidos por el mundo, para servirlos cerca de cada visitante. El principio se detalla en [CDN y difusión adaptativa](/?c=infrastructure-devops&s=conception-a-grande-echelle&p=cdn-et-diffusion-adaptative#el-cdn-copias-del-contenido-repartidas-por-todo-el-mundo).

```text
 visitante --> nodo CDN cercano --(solo si falta la copia)--> balanceador --> servidores
```

| Intermediario | Dónde está | Qué aporta |
|---|---|---|
| Proxy inverso | Delante de los servidores del sitio | Un punto de entrada único, el cifrado, una caché |
| Balanceador de carga | En el mismo sitio | El reparto de peticiones y la exclusión de las averías |
| CDN | Cerca de los visitantes | Distancias más cortas y menos peticiones al origen |

El **servidor de origen** es el que tiene la versión de referencia. La duración de una copia se regula con las [cabeceras de caché](/?c=infrastructure-devops&s=serveurs-web&p=codes-de-statut-et-en-tetes-de-controle) de la respuesta.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Un solo balanceador | Su avería lo detiene todo | Prever al menos dos |
| Comprobación de salud demasiado exigente | Una dependencia lenta hace apartar todos los servidores a la vez | Probar lo que el servidor puede reparar al ser retirado |
| Guardar en caché una página personalizada | Un visitante recibe la página de otro | Guardar en caché solo los contenidos comunes |
| Creer que el origen está oculto tras un CDN | Si se conoce su dirección, se puede contactar directamente | Aceptar en el origen solo las [direcciones del CDN](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) |

## Buenas prácticas

- Hacer intercambiables los servidores, sin datos de sesión en la memoria local.
- Retirar un servidor del balanceador antes de actualizarlo y volver a ponerlo después.
- Transmitir la dirección del cliente en una cabecera, y creerla solo si viene del proxy.
- Comprobar con regularidad que una avería simulada se detecta bien.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Directo o inverso | Representa a los clientes, o a los servidores |
| Balanceo | A nivel de transporte (puertos) o de aplicación (peticiones) |
| Salud | Pasiva (fallos reales) o activa (pruebas periódicas) |
| CDN | Copias cerca de los visitantes, para los contenidos comunes |
