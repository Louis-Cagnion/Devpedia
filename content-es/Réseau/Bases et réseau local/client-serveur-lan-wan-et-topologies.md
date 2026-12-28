---
order: 1
---

# Cliente, servidor y formas de redes

Antes de hablar de cables y direcciones, hay que saber quién hace qué en un intercambio, hasta dónde llega una red y cómo se conectan las máquinas. Este capítulo fija ese vocabulario. Solo supone que una [red](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) conecta máquinas que se intercambian datos.

## Cliente y servidor

Cuando abre una página web, dos programas se hablan: su navegador pide y un programa de otra máquina responde.

| Papel | Lo que hace | Ejemplo |
|---|---|---|
| **Cliente** | Empieza el intercambio pidiendo un servicio | El navegador que pide una página |
| **Servidor** | Espera las peticiones y responde | El programa web que devuelve la página |

```text
   cliente                                 servidor
     |  -- petición: « dame la página » -->     |
     |                                          |   prepara la respuesta
     |  <-- respuesta: « aquí está la página » -|
```

La **petición** es el mensaje con la solicitud; la **respuesta**, el mensaje de vuelta. Estas dos palabras describen un **papel** y no una máquina: el mismo ordenador puede ser cliente para una página web y servidor para compartir sus archivos. La [RFC 4949](https://www.rfc-editor.org/rfc/rfc4949), el glosario de seguridad de Internet, define el cliente como la entidad que pide y usa un servicio, y el servidor como la que lo presta.

| Pregunta | Cliente | Servidor |
|---|---|---|
| ¿Quién habla primero? | Él | Espera |
| ¿Cuántos interlocutores? | A menudo uno cada vez por intercambio | A menudo muchos al mismo tiempo |
| ¿Dónde funciona? | En el ordenador, en el teléfono | En una máquina encendida permanentemente |

Existe un modelo sin servidor central, en el que cada máquina desempeña los dos papeles: el [par a par](/?c=reseau&s=services-reseau&p=protocoles-pair-a-pair).

## LAN y WAN

Las redes se clasifican ante todo por su extensión.

| Sigla | Nombre | Extensión | Quién la gestiona | Ejemplo |
|---|---|---|---|---|
| **LAN** (*Local Area Network*) | Red local | Una vivienda, una oficina, un edificio | La persona o la empresa del lugar | Los aparatos conectados a su router |
| **WAN** (*Wide Area Network*) | Red extensa | Una ciudad, un país, el mundo | Operadores de telecomunicaciones | Las líneas de un proveedor de acceso |

**Internet** es la interconexión mundial de muchísimas redes. Su casa es una LAN; el router la conecta con la WAN de su **proveedor de acceso** (la empresa que le vende la conexión a Internet).

```text
   LAN (casa)                           WAN (operador y luego Internet)

  PC ---+
        +--- router ============= proveedor de acceso ====== ... ====== servidor
  tel. -+
```

## Las topologías

La **topología** de una red es la forma de sus enlaces: quién está conectado con quién. Aparecen cuatro formas básicas.

```text
    ESTRELLA            BUS                      ANILLO            MALLA

      PC           PC    PC    PC              PC ---- PC         PC ------ PC
      |            |     |     |               |       |          |  \    / |
PC--centro--PC   ==+=====+=====+==             |       |          |    \/   |
      |              un solo cable             PC ---- PC         |    /\   |
      PC               compartido                                 |  /    \ |
                                                                  PC ------ PC
```

| Topología | Principio | Ventaja | Debilidad |
|---|---|---|---|
| **Estrella** | Cada máquina se conecta a un aparato central | Un enlace cortado solo aísla una máquina | Si cae el centro, cae todo |
| **Bus** | Todas las máquinas están en un mismo cable | Poco cable | El cable se comparte: dos emisiones simultáneas se estorban, y un corte rompe la red |
| **Anillo** | Cada máquina se conecta con dos vecinas, en bucle | Un orden de paso claro | Un corte interrumpe el bucle, salvo en un anillo doble |
| **Malla** | Varios caminos entre las máquinas | Un enlace cortado se rodea | Muchos enlaces que instalar |

Hoy una red doméstica o de oficina por cable se construye en **estrella**: cada equipo tiene su cable hasta el aparato central, un [conmutador](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs). Internet, en cambio, se parece a una malla: suele haber varios caminos entre dos redes.

## El router doméstico

El **router** (la «caja») de un proveedor de acceso es un solo aparato que desempeña varios papeles.

| Papel en el router doméstico | Lo que hace | Detalle |
|---|---|---|
| **Conmutador** | Conecta los aparatos enchufados por cable | [Ethernet y conmutadores](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) |
| **Punto de acceso wifi** | Conecta los aparatos inalámbricos a la misma red | [El wifi](/?c=reseau&s=bases-et-reseau-local&p=wifi) |
| **Router** (encaminador) | Conecta la red de casa con la del proveedor | [Fundamentos de redes](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) |

En el [hilo conductor](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local), el router es la puerta de enlace `192.168.1.1` y el servidor `203.0.113.10` está más allá de la WAN.

## Las trampas

| Trampa | Por qué es falso | Forma correcta de verlo |
|---|---|---|
| «Un servidor es una máquina grande» | Es ante todo un programa que espera peticiones; puede funcionar en un ordenador pequeño | Hablar del papel y después de la máquina que lo desempeña |
| «La caja es un router y punto» | Reúne conmutador, punto de acceso y router | Nombrar el papel implicado cuando se busca una avería |
| «LAN significa cable» | Una red wifi doméstica también es una LAN | LAN y WAN indican la extensión, no el medio |
| «Estrella wifi o estrella con cable es lo mismo» | Sin cable, todos los aparatos comparten el mismo aire | Véase [el wifi](/?c=reseau&s=bases-et-reseau-local&p=wifi) |

## Buenas prácticas

- Ante una avería, identificar primero quién es cliente y quién servidor en el intercambio que falla.
- Dibujar la topología de la propia red (cajas y líneas) antes de cambiar una conexión.
- No exponer un servidor a Internet sin quererlo: un servidor espera peticiones, así que también puede recibirlas de desconocidos.

## Lo que hay que recordar

| Para recordar | Detalle |
|---|---|
| Cliente y servidor | Papeles: uno pide, el otro espera y responde |
| LAN y WAN | Red local frente a red extensa |
| Topologías | Estrella, bus, anillo, malla; el cableado actual es en estrella |
| El router doméstico | Conmutador, punto de acceso wifi y router en un solo aparato |
