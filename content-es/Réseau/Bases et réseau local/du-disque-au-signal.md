---
order: 2
---

# Del disco a la señal

Usted envía un archivo. Está guardado en un disco y llega a otra máquina por un cable o por las ondas. Entre medias, **nada material sale del disco**: solo se lee una información, se copia y se transforma en señal. Este capítulo sigue ese trayecto. Da por conocidos el [bit, el byte y la memoria RAM](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage) (un bit vale 0 o 1, un byte reúne 8 bits, la RAM es la memoria de trabajo).

```text
disco  -->  controlador  -->  RAM  -->  tarjeta de red  -->  medio  -->  tarjeta de red
(estado)    (lee 0/1)         (bytes)   (modula)             (señal)     (demodula)
```

## Lo que se lee en el disco

Un disco guarda bits en muchísimas celdas pequeñas. Cada una está en un **estado**, y ese estado es lo que se lee.

| Disco | Cómo se guarda un bit | Modelo simple |
|---|---|---|
| **SSD** (disco de chips, sin piezas móviles) | Una celda retiene o no una **carga eléctrica** (una pequeña cantidad de electricidad atrapada) | Cargada o no = 0 o 1 |
| **Disco duro** (platos que giran) | Una pequeña zona está **imantada** en un sentido o en el otro | Un sentido u otro = 0 o 1 |

Es un modelo simplificado: los discos reales usan codificaciones más elaboradas. La idea sigue siendo exacta: **se lee un estado, no se lleva nada**. Las cargas del SSD y la imantación del disco duro permanecen; el archivo sigue ahí después del envío.

El **controlador** del disco es el circuito que lee esas celdas y las traduce en una secuencia de 0 y 1.

## Del bit al byte

Ocho bits forman un **byte**. Un carácter sencillo cabe en un byte, gracias a una tabla que asocia un número con cada carácter: el [ASCII](/?c=donnees&s=representation-des-donnees&p=encodage-des-textes). La letra `a` vale en él 97, escrito `01100001` en [binario](/?c=donnees&s=representation-des-donnees&p=binaire-et-hexadecimal) (la escritura de los números solo con 0 y 1).

| Posición (peso) | 128 | 64 | 32 | 16 | 8 | 4 | 2 | 1 |
|---|---|---|---|---|---|---|---|---|
| Bit | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 1 |
| Contado | | 64 | 32 | | | | | 1 |

Se suman los pesos de los bits a 1: 64 + 32 + 1 = **97**. El archivo que contiene el texto `a` contiene, pues, el byte `01100001`.

## De la RAM a la tarjeta de red

El programa que envía no transmite directamente desde el disco. Los bytes pasan primero por la **RAM**, la memoria de trabajo del procesador.

| Etapa | Quién actúa | Lo que pasa |
|---|---|---|
| 1. Lectura | El controlador del disco | Lee las celdas y produce bytes |
| 2. Carga en memoria | El [sistema operativo](/?c=infrastructure-devops&s=systemes-d-exploitation&p=systemes-d-exploitation) (el programa que gestiona la máquina) | Guarda esos bytes en la RAM |
| 3. Entrega | El sistema operativo | Confía los bytes a la tarjeta de red |
| 4. Emisión | La **tarjeta de red** (el componente que conecta la máquina con la red) | Transforma los bits en señal |

Los bytes se cortan en trozos antes de salir, cada uno acompañado de una dirección: véanse [las tramas](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs).

## Modulación y demodulación

Un bit no es un objeto: para transportarlo hay que **hacer variar algo** que el receptor sepa medir. Hacer variar una señal para inscribir en ella bits se llama **modulación**; recuperar los bits a partir de la señal recibida se llama **demodulación**.

Una **onda** de radio es una vibración que se propaga, con una **amplitud** (su altura, es decir, su fuerza) y una **fase** (en qué punto de su ciclo está, es decir, si empieza subiendo o bajando).

Versión simplificada, solo con la amplitud:

| Bit que enviar | Lo que produce el emisor | Lo que mide el receptor |
|---|---|---|
| `1` | Una onda de gran amplitud | Amplitud fuerte: anota `1` |
| `0` | Una onda de poca amplitud | Amplitud débil: anota `0` |

```text
bits :        1          0          1          1
señal :    /\/\/\     ~~~~~~     /\/\/\     /\/\/\
          (fuerte)   (débil)    (fuerte)   (fuerte)
```

El wifi lo hace mejor: hace variar **la amplitud y la fase** a la vez. Cada estado distinto de la señal, llamado **símbolo**, transporta entonces varios bits. Esta técnica es la **QAM** (*Quadrature Amplitude Modulation*, modulación de amplitud en cuadratura).

| Símbolo (ejemplo ficticio de cuatro estados) | Amplitud | Fase | Bits que lleva |
|---|---|---|---|
| A | débil | sube primero | `00` |
| B | débil | baja primero | `01` |
| C | fuerte | sube primero | `10` |
| D | fuerte | baja primero | `11` |

Cuatro símbolos distintos, es decir, 2 bits por símbolo en lugar de uno. Con más estados se transportan aún más bits a la vez, pero los estados se parecen más y se confunden más fácilmente en presencia de interferencias. Los ajustes reales del wifi no son los de esta tabla.

La misma tarjeta de red modula al enviar y demodula al recibir. Es el origen de la palabra **módem**: *modulador-demodulador*.

## Cable, fibra, aire

El medio cambia, la idea no: un emisor hace variar algo y un receptor lo mide.

| Medio | Lo que varía | Observación |
|---|---|---|
| Cable de cobre (Ethernet) | **Tensiones** (la diferencia de potencial eléctrico, medida en voltios) | Los niveles de tensión codifican los bits |
| **Fibra óptica** (un hilo de vidrio muy fino) | **Luz** | Insensible a las interferencias eléctricas |
| Aire (wifi) | Una **onda de radio** | Atraviesa paredes, se capta a distancia |

| Criterio | Ethernet (cable) | Wifi (ondas) |
|---|---|---|
| Estabilidad | Más estable: sin interferencias de otros aparatos, sin compartir el aire | Variable según la distancia, las paredes, los vecinos |
| Alcance fuera de las paredes | El del cable | Las ondas salen de la vivienda |
| Interceptación | Hace falta acceder al cable o a un aparato de la red | Basta con estar al alcance; el cifrado protege el contenido |

El detalle está en [Ethernet](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) y en [el wifi](/?c=reseau&s=bases-et-reseau-local&p=wifi).

## Límites y envío físico del disco

| Límite | Lo que pasa | Solución |
|---|---|---|
| **Volumen frente a tasa de transferencia** | Un gran volumen tarda horas | Calcular la duración antes de empezar |
| **RAM volátil** (se borra sin corriente) | Un corte durante la transferencia pierde los datos en memoria | Reanudar la transferencia y verificar el archivo recibido |
| **Ruido** (interferencias que emborronan la señal) | Se leen mal algunos bits | Los **protocolos** (reglas de intercambio) detectan el error y pueden reenviar |
| **Interceptación** | Las ondas se captan | **Cifrar** los datos (hacerlos ilegibles sin la clave) |

La **tasa de transferencia** es la cantidad de bits transmitidos por segundo. Un Mbit/s vale un millón de bits por segundo; un Gbit/s, mil millones. Un byte vale 8 bits, y 1 GB vale mil millones de bytes. Esta es la duración en el mejor de los casos, sin perder nada, para 500 GB:

| Tasa | Cálculo | Duración aproximada |
|---|---|---|
| 100 Mbit/s | 500 × 8 = 4 billones de bits, divididos entre 100 millones | unas 11 horas |
| 1 Gbit/s | los mismos bits divididos entre mil millones | alrededor de 1 hora y 7 minutos |

Para un volumen enorme, la alternativa es **enviar el propio disco** por correo o llevarlo en mano: la duración del trayecto deja de depender de la velocidad de la línea. A cambio, hay que proteger el disco (cifrado, embalaje) contra la pérdida y el robo.

## Las trampas

| Trampa | La realidad | Forma correcta de decirlo |
|---|---|---|
| «La onda de radio es más lenta que la señal eléctrica del cable» | Las dos se propagan a una velocidad cercana a la de la luz | Lo que difiere es la **tasa estable**, no la velocidad de propagación |
| «El sentido de la carga codifica el bit» | Se habla del **estado** de la celda (cargada o no), no de un sentido | Decir «estado de la carga» |
| «El cable codifica los bits con intensidades» | En un cable Ethernet son **tensiones** | Decir «niveles de tensión» |
| «Enviar un archivo lo quita del disco» | Solo se lee y se copia su estado | El original se queda mientras no se borre |

## Buenas prácticas

- Antes de un envío grande, dividir el volumen en bits entre la tasa para estimar la duración.
- Preferir el cable para las transferencias largas y pesadas.
- Comparar el archivo recibido con el original (tamaño o huella, un valor calculado a partir del contenido, por ejemplo con [`sha256sum`](https://man7.org/linux/man-pages/man1/sha256sum.1.html)) cuando importe la integridad.

## Lo que hay que recordar

| Para recordar | Detalle |
|---|---|
| Leer no es mover | El disco conserva sus celdas; se copia su estado |
| Byte | 8 bits; `a` = 97 = `01100001` |
| Trayecto | Disco, controlador, RAM, tarjeta de red, medio |
| Modular | Hacer variar una señal; demodular, medirla |
| Medio | Tensión, luz u onda: el mismo principio |
| Alternativa | Enviar el disco cuando el volumen es enorme |
