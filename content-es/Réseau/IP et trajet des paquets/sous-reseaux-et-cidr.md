---
order: 3
---

# Calcular subredes

Una **subred** es un trozo de un bloque de direcciones, tratado como una red aparte. Este capítulo enseña a encontrar sus límites y a dividir un bloque. Da por sabidas la [máscara y la notación CIDR](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#la-notacion-cidr-una-escritura-abreviada-de-la-mascara) (`/24`: los 24 primeros bits designan la red).

## Máscara en binario

Una dirección IPv4 tiene 32 **bits** (cada uno vale 0 o 1), agrupados en 4 **bytes** de 8 bits. Cada posición de un byte tiene un [valor](/?c=donnees&s=representation-des-donnees&p=binaire-et-hexadecimal), de izquierda a derecha: 128, 64, 32, 16, 8, 4, 2, 1.

| Bits a 1 en un byte | Escritura binaria | Valor |
|---|---|---|
| 0 | `00000000` | 0 |
| 1 | `10000000` | 128 |
| 2 | `11000000` | 192 |
| 3 | `11100000` | 224 |
| 4 | `11110000` | 240 |
| 5 | `11111000` | 248 |
| 6 | `11111100` | 252 |
| 7 | `11111110` | 254 |
| 8 | `11111111` | 255 |

Una **máscara** es una serie de bits a 1 seguida de bits a 0. Por tanto, `/26` vale `255.255.255.192`: tres bytes llenos (24 bits) y luego 2 bits.

## Dirección de red y difusión

En una subred hay dos direcciones reservadas:

| Dirección | Bits de la parte de host | Función |
|---|---|---|
| **Dirección de red** | Todos a 0 | Designa la propia subred |
| **Dirección de difusión** (*broadcast*) | Todos a 1 | Alcanza a todas las máquinas de la subred |

La dirección de red se obtiene con un **Y** bit a bit entre la dirección y la máscara: el resultado vale 1 solo cuando los dos bits valen 1.

```text
dirección 192.168.1.130   11000000.10101000.00000001.10000010
máscara   /26             11111111.11111111.11111111.11000000
Y                         11000000.10101000.00000001.10000000  -> 192.168.1.128
difusión  (host a 1)      11000000.10101000.00000001.10111111  -> 192.168.1.191
```

El método mental, sin escribir los bits:

| Paso | Cálculo para `192.168.1.130/26` |
|---|---|
| 1. Bits de host | 32 - 26 = 6 |
| 2. Tamaño del bloque | 2 elevado a 6 = 64 direcciones |
| 3. Los bloques empiezan en los múltiplos de 64 | 0, 64, 128, 192 |
| 4. Bloque que contiene 130 | de 128 a 191 |
| 5. Resultado | red `.128`, difusión `.191`, máquinas `.129` a `.190` |

El número de máquinas utilizables es el tamaño del bloque menos 2, es decir, aquí 62.

## Dividir un bloque

Cada bit añadido al prefijo corta el bloque en dos.

```text
192.168.1.0/24  (256 direcciones)
├── 192.168.1.0/25      (128)
│     ├── 192.168.1.0/26    (64)
│     └── 192.168.1.64/26   (64)
└── 192.168.1.128/25    (128)
```

| Prefijo | Máscara | Direcciones | Máquinas utilizables |
|---|---|---|---|
| `/24` | `255.255.255.0` | 256 | 254 |
| `/25` | `255.255.255.128` | 128 | 126 |
| `/26` | `255.255.255.192` | 64 | 62 |
| `/27` | `255.255.255.224` | 32 | 30 |
| `/28` | `255.255.255.240` | 16 | 14 |
| `/29` | `255.255.255.248` | 8 | 6 |
| `/30` | `255.255.255.252` | 4 | 2 |

Ejemplo: dividir `192.168.1.0/24` para 100 puestos, 50 cámaras y 20 invitados. Se atiende primero a los más grandes.

| Necesidad | Bloque elegido | Rango | Máquinas posibles |
|---|---|---|---|
| 100 puestos | `192.168.1.0/25` | `.0` a `.127` | 126 |
| 50 cámaras | `192.168.1.128/26` | `.128` a `.191` | 62 |
| 20 invitados | `192.168.1.192/27` | `.192` a `.223` | 30 |
| Libre | `192.168.1.224/27` | `.224` a `.255` | 30 |

Cada bloque empieza en un múltiplo de su tamaño. Las máquinas de dos subredes distintas solo se hablan a través de un [enrutador](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage) (el aparato que conecta redes).

Se pueden comprobar los cálculos con el módulo [`ipaddress`](https://docs.python.org/es/3/library/ipaddress.html) de Python:

```python
import ipaddress  # módulo de la biblioteca estándar para las direcciones

# strict=False: aceptar la dirección de una máquina y recuperar su red
red = ipaddress.ip_network("192.168.1.130/26", strict=False)

print(red)                    # 192.168.1.128/26
print(red.broadcast_address)  # 192.168.1.191
print(red.num_addresses)      # 64
```

## Casos /31 y /32

| Prefijo | Direcciones | Uso |
|---|---|---|
| `/31` | 2 | Solo un enlace entre dos enrutadores: las dos direcciones designan los dos extremos, sin dirección de red ni de difusión ([RFC 3021](https://www.rfc-editor.org/rfc/rfc3021)) |
| `/32` | 1 | Una sola máquina: ruta hacia un host concreto o regla de cortafuegos (filtro del tráfico) |

Sin la RFC 3021, un enlace entre dos enrutadores exige un `/30` y desperdicia 2 direcciones de 4.

## Prefijos IPv6

El cálculo es el mismo sobre 128 bits ([IPv6](/?c=reseau&s=ip-et-trajet-des-paquets&p=ipv6)). Una red local toma un `/64`; por tanto, se divide entre el prefijo recibido y 64.

```text
2001:db8:abcd::/48            bloque recibido (ejemplo)
2001:db8:abcd:0001::/64       red de los puestos
2001:db8:abcd:0002::/64       red de las cámaras
              ^^^^ 16 bits libres: 65 536 redes de /64
```

| Prefijo recibido | Número de redes `/64` |
|---|---|
| `/48` | 2 elevado a 16 = 65 536 |
| `/56` | 2 elevado a 8 = 256 |
| `/60` | 2 elevado a 4 = 16 |

No hay dirección de difusión que quitar ni hosts que contar: un `/64` contiene de sobra.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Dar a una máquina la dirección de red o de difusión | No se podrá contactar correctamente | Elegir entre los dos límites |
| Empezar un bloque en cualquier sitio (`192.168.1.100/26`) | No es un inicio de bloque | Comprobar que el inicio sea un múltiplo del tamaño |
| Hacer que dos subredes se solapen | El enrutamiento se vuelve incoherente | Dibujar los rangos antes de configurar |
| Máscaras distintas en una misma red | Una máquina cree que la otra está fuera de la red | Aplicar el mismo prefijo a todas |

## Buenas prácticas

- Mantener al día una tabla «bloque, uso, rango».
- Dejar margen: prever el crecimiento antes de elegir el prefijo.
- Asignar primero los bloques más grandes.
- Comprobar un cálculo dudoso con `ipaddress`.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Tamaño de un bloque | 2 elevado a (32 menos el prefijo) |
| Dirección de red | Dirección Y máscara |
| Máquinas | Tamaño menos 2, salvo `/31` y `/32` |
| IPv6 | Redes de `/64`, divididas entre el prefijo recibido y 64 |
