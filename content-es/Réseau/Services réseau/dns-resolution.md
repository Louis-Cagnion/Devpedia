---
order: 2
---

# DNS: resolver un nombre

Las máquinas se comunican con números (`203.0.113.10`), los humanos recuerdan nombres (`www.exemple.test`). El **DNS** (*Domain Name System*, sistema de nombres de dominio, [RFC 1034](https://www.rfc-editor.org/rfc/rfc1034), un documento de referencia de Internet) es el directorio repartido que hace la traducción. **Resolver** un nombre es encontrar lo que le corresponde.

## El árbol de los nombres

Un nombre se lee de derecha a izquierda, como un camino en un árbol cuya cima es la **raíz**.

```text
                         . (raíz)
              +-------------+-------------+
             com           org           test
              |                           |
           example                      exemple
              |                           |
             www                         www        ->  www.exemple.test.
```

| Parte de `www.exemple.test.` | Nombre |
|---|---|
| El punto final | La raíz, casi siempre sobrentendida |
| `test` | Dominio de primer nivel (**TLD**, *Top-Level Domain*) |
| `exemple` | Dominio, dentro de `test` |
| `www` | Nombre dentro de `exemple.test` |

| Regla ([RFC 1035](https://www.rfc-editor.org/rfc/rfc1035)) | Límite |
|---|---|
| Un fragmento entre dos puntos (**etiqueta**) | 63 bytes como máximo (un **byte**: 8 bits, aquí un carácter) |
| El nombre entero | 255 bytes como máximo |
| Mayúsculas y minúsculas | Equivalentes |

Una **zona** es la parte del árbol que gestiona una misma organización; puede **delegar** una rama a otra.

Los nombres en `.test` y `example.com` están reservados para pruebas y ejemplos ([RFC 6761](https://www.rfc-editor.org/rfc/rfc6761)).

## Resolutor, raíz, servidores con autoridad

Ningún servidor conoce todos los nombres: cada uno sabe a quién remitir.

| Actor | Función |
|---|---|
| **Resolutor local** (*stub resolver*) | El fragmento del sistema que hace la pregunta y espera la respuesta completa |
| **Resolutor recursivo** | Hace todo el trabajo en lugar del puesto (el del router, del proveedor de acceso o un servicio público) y conserva las respuestas |
| **Servidores raíz** | Conocen los servidores de cada TLD |
| **Servidores de TLD** | Conocen los servidores de cada dominio |
| **Servidor con autoridad** | Guarda los datos de la zona y da la respuesta ([RFC 9499](https://www.rfc-editor.org/rfc/rfc9499), el vocabulario del DNS) |

```text
puesto --(1) ¿www.exemple.test? --> resolutor recursivo
                                     |--(2)--> raíz       «ver los servidores de test»
                                     |--(3)--> test       «ver los de exemple.test»
                                     |--(4)--> autoridad  «203.0.113.10»
puesto <--(5) 203.0.113.10 --------- resolutor (que conserva la respuesta)
```

El puesto pide una respuesta completa (pregunta **recursiva**); el resolutor, en cambio, sigue las remisiones una a una (preguntas **iterativas**). Las preguntas suelen pasar por el puerto `53` en [UDP o TCP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) (los dos transportes de Internet).

## Primero el archivo hosts

Antes de preguntar al DNS, el sistema suele consultar un archivo local, **hosts**, que asocia a mano direcciones con nombres. Su ubicación, el orden de las fuentes en Linux (`/etc/nsswitch.conf`) y la forma de modificarlo están en [el archivo hosts](/?c=infrastructure-devops&s=infrastructure&p=environnement-local-php-sql-server#el-archivo-hosts-darle-un-nombre-a-127-0-0-1).

| Comando | A quién pregunta |
|---|---|
| `getent hosts nombre` | Las fuentes del sistema, en su orden (incluido el archivo hosts) |
| `dig nombre` | A un servidor DNS; `dig` no lee por sí mismo el archivo hosts |
| `nslookup nombre` | A un servidor DNS; también presente en Windows |

```bash
# dirección del nombre «localhost», tal como la ven los programas
getent hosts localhost
```

Así que la respuesta de `dig` viene del servidor consultado. Una excepción que conviene conocer: en un sistema que usa `systemd-resolved` (un servicio de resolución local), ese servidor local lee también por defecto el archivo hosts ([manual](https://man7.org/linux/man-pages/man5/resolved.conf.5.html)).

## dig

[`dig`](https://bind9.readthedocs.io/en/latest/manpages.html) (*Domain Information Groper*) envía una pregunta DNS y muestra la respuesta detallada. Se necesita acceso a la red.

```bash
# pregunta simple: direcciones IPv4 (tipo A) del nombre, solo la respuesta
# +noall: no mostrar nada; +answer: salvo la sección de respuesta
dig +noall +answer example.com A

# rehacer uno mismo el camino raíz -> TLD -> autoridad
dig +trace example.com

# preguntar a un servidor concreto (aquí el del router del hilo conductor)
dig @192.168.1.1 www.exemple.test
```

Salida del primer comando, obtenida el 28/12/2026 (las direcciones y la duración cambian de una vez a otra):

```text
example.com.        157    IN    A    172.66.147.243
example.com.        157    IN    A    104.20.23.154
```

| Columna | Ejemplo | Sentido |
|---|---|---|
| Nombre | `example.com.` | La pregunta |
| Duración | `157` | Segundos durante los que se puede conservar la respuesta |
| Clase | `IN` | Internet |
| Tipo | `A` | Una dirección IPv4 ([los tipos](/?c=reseau&s=services-reseau&p=dns-enregistrements-et-cache)) |
| Valor | `172.66.147.243` | La respuesta |

El segundo comando muestra las etapas: los servidores raíz (`a.root-servers.net.` a `m.root-servers.net.`), después los de `com` y después los del dominio. El tercero supone un router y un nombre que no existen: es una ilustración.

| Estado de la respuesta | Sentido |
|---|---|
| `NOERROR` | La pregunta se ha tratado (la respuesta puede estar vacía) |
| `NXDOMAIN` | Ese nombre no existe |
| `SERVFAIL` | El servidor no ha conseguido responder |
| `REFUSED` | El servidor se niega a responder |

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Probar con `dig` un nombre escrito en hosts | La respuesta depende del servidor consultado, que puede ignorar ese archivo | Probar con `getent hosts`, que sigue el orden del sistema |
| Olvidar una línea antigua en hosts | Prevalece sobre el DNS | Comentarla con `#` después de la prueba |
| Concluir que «Internet está caído» | La dirección responde pero no el nombre: la avería es del DNS | Comparar un acceso por dirección y otro por nombre |
| Creer que un nombre designa una sola máquina | Pueden devolverse varias direcciones | Leer la respuesta entera |

## Buenas prácticas

- Usar en los ejemplos los nombres reservados (`.test`, `example.com`).
- Anotar el servidor consultado: dos resolutores pueden responder de forma distinta.
- Leer el estado antes que la respuesta.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Función | Traducir un nombre en una dirección |
| Estructura | Un árbol que se lee de derecha a izquierda, dividido en zonas |
| Camino | Raíz, TLD, servidor con autoridad, seguidos por el resolutor recursivo |
| Prioridad local | El archivo hosts suele ir antes que el DNS |
| Herramientas | `getent`, `dig`, `nslookup` |
