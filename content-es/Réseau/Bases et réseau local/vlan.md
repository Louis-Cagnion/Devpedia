---
order: 6
---

# Las VLAN

Un [conmutador](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) (el aparato que conecta los equipos de una red local) pone por defecto todas sus tomas en la misma red: un mensaje enviado a todos llega a todo el mundo. Las **VLAN** (*Virtual Local Area Network*, red de área local virtual) dividen este hardware en varias redes separadas.

## Dividir una red local

Una VLAN es una red local **lógica**: agrupa puertos (las tomas del conmutador) con independencia del cableado. Cada VLAN lleva un número.

```text
          un solo conmutador

   puerto 1 puerto 2 puerto 3 puerto 4
     PC       PC     cámara   impresora
     |        |        |        |
     +---VLAN 10 ---+  +--- VLAN 20 ---+
        (oficinas)        (aparatos)
```

| Sin VLAN | Con VLAN |
|---|---|
| Una sola red: la difusión llega a todos los aparatos | Una difusión se queda en su VLAN |
| Un aparato mal protegido ve a sus vecinos | Las VLAN no se ven sin un router |
| Separar exige más hardware | Basta un ajuste del conmutador |

La **difusión** es un envío a todas las tarjetas de red de una red local. Cada VLAN forma su propio **dominio de difusión**: el conjunto de tarjetas a las que llega una difusión.

## La etiqueta 802.1Q

Cuando un mismo cable transporta varias VLAN, hay que indicar a qué VLAN pertenece cada trama (el mensaje Ethernet). Para eso, la norma [IEEE 802.1Q](https://standards.ieee.org/ieee/802.1Q/10323/) (IEEE: una asociación de ingenieros que normaliza) añade una **etiqueta** de 4 bytes en la trama.

```text
sin etiqueta : [MAC dest.][MAC origen][Tipo][Datos][FCS]

con etiqueta : [MAC dest.][MAC origen][0x8100][Info][Tipo][Datos][FCS]
                                       \_____ 4 bytes _____/
```

| Parte de la etiqueta | Tamaño | Función |
|---|---|---|
| Identificador de etiqueta `0x8100` | 16 bits | Señala que la trama está etiquetada (el prefijo `0x` indica un número en base 16) |
| Prioridad | 3 bits | Clasificar las tramas más urgentes |
| Indicador de descarte | 1 bit | Señalar una trama que se puede descartar primero en caso de saturación |
| **Número de VLAN** (*VLAN ID*) | 12 bits | La VLAN de la trama |

12 bits dan 4096 valores (2 elevado a 12), dos de ellos reservados: quedan **4094** VLAN utilizables, de 1 a 4094 (el límite lo recuerda la [RFC 7348](https://www.rfc-editor.org/rfc/rfc7348)).

## Puertos de acceso y puertos troncales

| Tipo de puerto | Conectado a | Tramas | Función |
|---|---|---|---|
| **Acceso** | Un aparato corriente (equipo, impresora) | **Sin** etiqueta: el aparato no sabe nada de las VLAN | Pertenece a una sola VLAN |
| **Troncal** (*trunk*, enlace compartido por varias VLAN) | Otro conmutador, un router | **Etiquetadas** | Transporta varias VLAN por un solo cable |

```text
PC --(acceso, VLAN 10)--+                       +--(acceso, VLAN 10)-- PC
                        |                       |
                  conmutador A ==== trunk ==== conmutador B
                        |      (tramas etiquetadas 10 y 20)
cámara --(acceso, VLAN 20)--+                   +--(acceso, VLAN 20)-- cámara
```

Trayecto de una trama de un PC al otro:

| Etapa | Etiqueta | Explicación |
|---|---|---|
| PC hacia conmutador A | Ninguna | El puerto de acceso sabe que lo que entra es de la VLAN 10 |
| A hacia B, por el troncal | 10 | La etiqueta transporta la información |
| B hacia PC | Retirada | El puerto de acceso la quita al salir |

En Linux, el **puente** (un conmutador por software) sabe hacer estos dos tipos de puertos. Los comandos siguientes exigen permisos de administrador (`sudo`) y **no se han vuelto a ejecutar** para este capítulo. Suponen un puente existente, con el filtrado VLAN activado, del que son miembros `eth1` y `eth2`.

```bash
# Puerto de acceso: eth1 está en la VLAN 10; pvid = VLAN de las tramas que llegan sin etiqueta,
# untagged = quitar la etiqueta al salir
sudo bridge vlan add dev eth1 vid 10 pvid untagged

# Puerto troncal: eth2 transporta la VLAN 10 con su etiqueta
sudo bridge vlan add dev eth2 vid 10
# El mismo puerto, VLAN 20 también etiquetada
sudo bridge vlan add dev eth2 vid 20
```

Una máquina también puede estar conectada ella misma a un troncal y gestionar las etiquetas (comandos sin volver a ejecutar):

```bash
# Crear una tarjeta virtual eth0.10 que añade y quita la etiqueta 10 en eth0
sudo ip link add link eth0 name eth0.10 type vlan id 10

# Darle una dirección en la red de la VLAN 10
sudo ip address add 192.168.10.2/24 dev eth0.10

# Activar la tarjeta
sudo ip link set eth0.10 up
```

Una **dirección IP** identifica la máquina en la red, y `/24` indica que sus 24 primeros bits designan la red ([fundamentos](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau)). Referencias: manuales de [`ip link`](https://man7.org/linux/man-pages/man8/ip-link.8.html) y de [`bridge`](https://man7.org/linux/man-pages/man8/bridge.8.html).

## Pasar de una VLAN a otra

Dos VLAN son dos redes separadas: para ir de una a otra hace falta un **router** (el aparato que conecta redes distintas), o un conmutador capaz de encaminar.

```text
PC (VLAN 10, 192.168.10.x) --> conmutador --trunk--> router
                                                        |
cámara (VLAN 20, 192.168.20.x) <-- conmutador <---------+
```

| Punto | Consecuencia |
|---|---|
| Cada VLAN tiene su propia red IP | Aquí `192.168.10.0/24` y `192.168.20.0/24` |
| El paso se hace en el router | Se pueden poner ahí reglas de filtrado (un **cortafuegos**) |
| Ningún router entre dos VLAN | No se comunican en absoluto |

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Creer que las VLAN cifran | Separan, sin ocultar el contenido a quien accede al troncal | Cifrar los datos sensibles |
| Dejar un puerto troncal hacia un aparato no controlado | Puede alcanzar varias VLAN | Poner las tomas de usuario en acceso |
| Olvidar una VLAN en un lado del troncal | La trama se descarta sin mensaje claro | Comprobar la lista de VLAN en los dos lados |
| Creer que separar basta si un router lo une todo | Sin filtrado, el router lo deja pasar todo | Añadir reglas en el punto de paso |

## Buenas prácticas

- Agrupar por uso: equipos, aparatos conectados, invitados, administración.
- Mantener al día una tabla «VLAN, número, red IP, puertos».
- Desactivar los puertos sin usar.
- Aplicar en el router el rechazo por defecto entre VLAN sensibles: todo se bloquea salvo lo autorizado expresamente.

## Lo que hay que recordar

| Para recordar | Detalle |
|---|---|
| VLAN | Varias redes lógicas en un mismo hardware |
| 802.1Q | Etiqueta de 4 bytes, número en 12 bits |
| Acceso, troncal | Sin etiqueta hacia el aparato, con etiqueta entre conmutadores |
| Paso | Solo a través de un router, donde se filtra |
