---
order: 4
---

# El wifi

El **wifi** conecta aparatos a una red local mediante ondas de radio, sin cable. Sigue las normas [IEEE 802.11](https://standards.ieee.org/ieee/802.11/7028/) (IEEE: una asociación de ingenieros que normaliza). Este capítulo es la continuación de [Ethernet](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs): las mismas direcciones MAC (el número de una tarjeta de red), pero un medio compartido y abierto a todos los que estén al alcance.

## Punto de acceso y nombre de la red

Un **punto de acceso** es el aparato que emite y recibe las ondas y conecta los aparatos inalámbricos al resto de la red. En una casa está integrado en el router.

```text
  teléfono   )))        (((
                  punto de acceso ---- cable ------ resto de la red
  portátil   )))        (((
```

| Término | Significado |
|---|---|
| **SSID** (*Service Set Identifier*) | El nombre de la red, el que se elige en la lista |
| **BSSID** (*Basic Service Set Identifier*) | La dirección MAC del punto de acceso |
| **Baliza** (*beacon*) | Mensaje que el punto de acceso emite con regularidad para anunciar su nombre y su seguridad |
| **Asociación** | La etapa en la que un aparato pide unirse a la red y recibe el acuerdo |

El recorrido de un aparato que se conecta, según la [RFC 8110](https://www.rfc-editor.org/rfc/rfc8110) (un documento de referencia de Internet):

| Etapa | Lo que pasa |
|---|---|
| 1. Descubrir | El aparato oye las balizas, o envía una petición de búsqueda |
| 2. Autenticarse | Un intercambio previo, casi siempre vacío |
| 3. Asociarse | El aparato pide el acceso y el punto de acceso responde |
| 4. Intercambiar claves | En una red protegida, un intercambio de cuatro mensajes demuestra que se conoce el secreto y crea las claves de cifrado |

## Compartir el aire

Todos los aparatos de una red wifi, punto de acceso incluido, **comparten el mismo aire**. Si dos emiten a la vez, sus señales se mezclan: es una **colisión**. El wifi funciona en **semidúplex** (*half-duplex*): se emite o se recibe, no las dos cosas a la vez.

Como un emisor de radio no puede detectar la colisión mientras emite, el wifi intenta evitarla. El método se llama **CSMA/CA** (*Carrier Sense Multiple Access with Collision Avoidance*, acceso múltiple con escucha de la portadora y prevención de colisiones).

```text
¿canal ocupado?  --sí-->  esperar
      |
      no
      v
esperar un breve plazo fijo y luego un plazo elegido al azar
      |
      v
emitir  -->  el destinatario devuelve un acuse  -->  ¿sin acuse? volver a empezar
```

| Palabra | Significado |
|---|---|
| **Escuchar antes de hablar** | Comprobar que el canal está libre |
| **Plazo aleatorio** | Evita que dos aparatos que esperaban vuelvan a emitir en el mismo instante |
| **Acuse de recibo** | Mensaje corto del destinatario que dice «recibido» |
| **Canal** | La franja de frecuencias de radio que usa la red |

La [RFC 8325](https://www.rfc-editor.org/rfc/rfc8325) describe este mecanismo. Los mensajes enviados a **varios** aparatos a la vez (difusión, o **multidifusión** a un grupo) no tienen acuse de recibo: se pierden con más facilidad y suelen salir a la velocidad más lenta (la [RFC 9119](https://www.rfc-editor.org/rfc/rfc9119) lo detalla).

La **tasa de transferencia** (bits transmitidos por segundo) también varía con la distancia al punto de acceso: un enlace lejano usa una codificación más robusta pero más lenta, que ocupa el aire más tiempo y ralentiza a todos.

## Cifrado

**Cifrar** es transformar los datos para que solo quien tiene la clave pueda leerlos. Con las ondas es indispensable: cualquiera al alcance recibe la señal.

| Modo | Protección en las ondas | Observación |
|---|---|---|
| **Abierto** | Ninguna | El contenido no cifrado por otra vía lo pueden leer los vecinos |
| **Abierto mejorado** (*Enhanced Open*, u **OWE**) | Cifrado sin contraseña | No verifica la identidad del punto de acceso |
| **WPA2** | Cifrado con un secreto compartido | Generación anterior |
| **WPA3** | Cifrado reforzado, mejor protegido contra los intentos de adivinar contraseñas | Elegirlo cuando los aparatos lo permitan |

**WPA** (*Wi-Fi Protected Access*) designa las normas de protección certificadas por la [Wi-Fi Alliance](https://www.wi-fi.org/security), la asociación que certifica el hardware wifi.

> **Atención:** una contraseña expuesta en el mostrador de una cafetería no protege sus intercambios de los demás clientes. En WPA2, con un secreto conocido por todos, un observador que capte el intercambio de claves de un aparato puede calcular sus claves ([RFC 8110](https://www.rfc-editor.org/rfc/rfc8110)). WPA3 impide esta escucha pasiva, pero no un falso punto de acceso creado con el mismo nombre y la misma contraseña.

El cifrado wifi protege solo **el tramo de radio**, del aparato al punto de acceso. Más allá, los datos siguen por el cable e Internet: solo un cifrado de extremo a extremo como HTTPS (la web cifrada) los protege hasta el servidor.

## Ethernet o wifi

| Criterio | Ethernet (cable) | Wifi |
|---|---|---|
| Medio | Un cable por aparato hasta el conmutador | El aire, compartido por todos |
| Estabilidad | Regular | Depende de la distancia, las paredes, los vecinos |
| Movilidad | Ninguna | Total dentro del alcance |
| Quién puede escuchar | Quien acceda al cable o a un aparato de la red | Quien esté al alcance de las ondas |
| Acceso simultáneo | Cada toma emite cuando quiere | Cada uno espera su turno |

Las dos señales se propagan a una velocidad cercana a la de la luz: la diferencia viene de la tasa y de la regularidad, no de una onda «más lenta» ([del disco a la señal](/?c=reseau&s=bases-et-reseau-local&p=du-disque-au-signal)).

Las tramas wifi tienen su propio formato. El punto de acceso copia el contenido de una trama de radio en una trama Ethernet, y viceversa, lo que reúne en la misma red local los aparatos con cable y sin él.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Creerse a salvo porque hay una contraseña | Un secreto muy compartido protege poco | Usar HTTPS y una [VPN](/?c=reseau&s=reseaux-en-production&p=vpn) (un túnel cifrado) en una red pública |
| Creer que ocultar el SSID protege | El SSID sirve para designar la red, no es un secreto | Proteger con el cifrado, no con el secreto del nombre |
| Atribuir toda lentitud a Internet | El propio wifi puede ser el cuello de botella | Comparar con un cable |
| Conectarse sin comprobar a una red de nombre conocido | Cualquiera puede crear un punto de acceso con el mismo nombre | No ignorar las advertencias del navegador sobre el [certificado](/?c=securite&s=cybersecurite&p=cryptographie-appliquee) (el documento de identidad de un sitio) |

## Buenas prácticas

- Elegir WPA3, si no WPA2, con una contraseña larga y exclusiva de esa red.
- Cambiar la contraseña por defecto del router y mantenerlo actualizado.
- Colocar el punto de acceso en el centro de la vivienda, lejos de obstáculos.
- Cablear los equipos fijos que transfieren mucho.

## Lo que hay que recordar

| Para recordar | Detalle |
|---|---|
| Punto de acceso, SSID | Conecta lo inalámbrico a la red; el nombre elegido en la lista |
| Aire compartido | Semidúplex, CSMA/CA, acuses de recibo |
| Cifrado | WPA3 de preferencia; termina en el punto de acceso |
| Cable frente a ondas | El cable es más regular y está menos expuesto |
