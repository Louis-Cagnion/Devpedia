---
order: 11
---

# Binario y hexadecimal

Un ordenador lo guarda todo en forma de **bits**: casillas que valen `0` o `1`. Escritos tal cual, esos bits son largos de leer. El hexadecimal es una escritura corta de los mismos bits: `0011 1100` se convierte en `3C`. Este capítulo enseña a pasar de una a otra.

## Tres formas de escribir un número

La **base** de una escritura es el número de símbolos de los que dispone. El número no cambia; solo cambia la forma en que se escribe.

| Escritura | Base | Símbolos | Sesenta se escribe |
|---|---|---|---|
| **Decimal** (la de todos los días) | 10 | `0` a `9` | `60` |
| **Binaria** (la de los bits) | 2 | `0` y `1` | `0011 1100` |
| **Hexadecimal** | 16 | `0` a `9`, luego `A` a `F` | `0x3C` |

El prefijo `0x` no cuenta en el valor: anuncia que lo que sigue está en hexadecimal. Sin él, `10` podría leerse diez o dieciséis. El espacio en medio de `0011 1100` solo sirve para facilitar la lectura.

## Los 16 símbolos

Un grupo de 4 bits puede tomar 16 combinaciones distintas. Por tanto, hacen falta 16 símbolos para nombrarlas: las diez cifras no bastan, así que se añaden las letras `A` a `F`. **Un símbolo hexadecimal sustituye exactamente 4 bits.**

| Símbolo | Valor decimal | 4 bits | Símbolo | Valor decimal | 4 bits |
|---|---|---|---|---|---|
| `0` | 0 | `0000` | `8` | 8 | `1000` |
| `1` | 1 | `0001` | `9` | 9 | `1001` |
| `2` | 2 | `0010` | `A` | 10 | `1010` |
| `3` | 3 | `0011` | `B` | 11 | `1011` |
| `4` | 4 | `0100` | `C` | 12 | `1100` |
| `5` | 5 | `0101` | `D` | 13 | `1101` |
| `6` | 6 | `0110` | `E` | 14 | `1110` |
| `7` | 7 | `0111` | `F` | 15 | `1111` |

## Los pesos 8, 4, 2 y 1

No hace falta aprenderse la tabla de memoria. En un grupo de 4 bits, cada posición tiene un **peso**, es decir, el valor que añade cuando su bit vale `1`. De izquierda a derecha: 8, 4, 2 y 1.

Para hallar el valor de un grupo, se suman los pesos de los bits que están a `1`. Este es `1010`:

```text
peso      8   4   2   1      <- valor de cada posición
bits      1   0   1   0      <- el grupo que hay que leer
sumado    8 + 0 + 2 + 0      <- total: 10, es decir, el símbolo A
```

En el otro sentido, se descompone el valor empezando por el peso mayor. Este es 11, el símbolo `B`:

| Peso | ¿Cabe en lo que queda? | Bit escrito | Queda después |
|---|---|---|---|
| 8 | sí (11 contiene 8) | `1` | 3 |
| 4 | no (3 es menor que 4) | `0` | 3 |
| 2 | sí | `1` | 1 |
| 1 | sí | `1` | 0 |

Se lee la columna de los bits de arriba abajo: 11 = 8 + 2 + 1 = `1011`.

## Del hexadecimal al binario

Se sustituye cada símbolo por sus 4 bits, sin calcular nunca el número entero.

```text
0x     5      A        <- los símbolos, uno a uno
     0101   1010       <- 4 bits para cada uno: 0x5A da 0101 1010
```

## Del binario al hexadecimal

Se cortan los bits en grupos de 4 **empezando por la derecha**. Si al grupo de más a la izquierda le faltan bits, se añaden `0` delante: el valor no cambia. Este es `101101`:

```text
101101           <- 6 bits al principio
  10  1101       <- grupos de 4 contados desde la derecha
0010  1101       <- dos ceros añadidos a la izquierda
   2     D       <- un símbolo por grupo: 0x2D
```

## Bytes y longitud de las escrituras

Un **byte** es un paquete de 8 bits, es decir, dos grupos de 4: se escribe con dos símbolos, de `0x00` a `0xFF`, o sea, 256 valores.

| El mayor valor de un byte | Escritura | Número de símbolos |
|---|---|---|
| Binaria | `1111 1111` | 8 |
| Decimal | `255` | 3 |
| Hexadecimal | `FF` | 2 |

El binario es cuatro veces más largo que el hexadecimal, que es la más corta de estas tres escrituras.

La escritura por sí sola no indica ni el **tamaño** (en cuántos bits se guarda el número) ni el **signo** (si puede ser negativo). Eso lo indica el tipo del dato: véase [los enteros y los desbordamientos](/?c=donnees&s=representation-des-donnees&p=entiers-et-debordements).

Para actuar sobre bits en un programa, véase [los operadores binarios en C](/?c=langages&s=c&p=operateurs-binaires).

## Comprobar con el shell

El **shell** es el programa que lee los comandos escritos en una [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal). Los ejemplos siguientes usan el shell Bash. En cada uno, `printf` muestra un valor con el formato pedido: `%d` en decimal, `%x` en hexadecimal, `\n` para saltar de línea.

```bash
printf "%d\n" 0x3C        # de hexadecimal a decimal: muestra 60
printf "%x\n" 60          # de decimal a hexadecimal: muestra 3c (minúscula)
echo $((2#00111100))      # 2# anuncia binario, $(( )) calcula: muestra 60
printf "%d\n" 0xG         # G no existe: "número hexadecimal inválido"
```

El último comando muestra su mensaje de error (en español si el sistema está configurado en español) y luego `0`. Las letras se escriben indistintamente en mayúsculas o en minúsculas: `0x3C` y `0x3c` son el mismo número.

## Las trampas

| Trampa | Lo que es cierto | Qué hacer |
|---|---|---|
| Creer que `F` vale 16 | `F` es el símbolo mayor: 15, `1111` | Dieciséis se escribe `0x10`, es decir, `0001 0000` |
| Contar de `A` a `F` hasta 16 | Valen de 10 a 15 | Contar a partir de `A` = 10 |
| Confundir `1101` y `1011` | `1101` es `D` (13), `1011` es `B` (11) | Volver a escribir los pesos 8, 4, 2, 1 encima |
| Agrupar los bits desde la izquierda | `101101` daría un resultado falso | Partir de la derecha y completar por la izquierda |
| Leer `0x10` como diez | Es dieciséis | Fijarse en el prefijo `0x` |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| Escribir los bits en grupos de 4 | Cada grupo se traduce en un símbolo |
| Poner siempre `0x` delante del hexadecimal | El lector sabe qué base leer |
| Escribir un byte con dos símbolos (`0x05`) | Se ve que se trata de 8 bits |
| Comprobar con `printf` una conversión dudosa | El error se ve enseguida |

## Lo que hay que recordar

| Noción | Para recordar |
|---|---|
| Bit y byte | Un bit vale `0` o `1`; un byte contiene 8 |
| Hexadecimal | 16 símbolos, `0` a `9` y luego `A` a `F`, anunciados por `0x` |
| Correspondencia | 1 símbolo = 4 bits, 1 byte = 2 símbolos |
| Valor de un grupo | Sumar los pesos 8, 4, 2, 1 de los bits a `1` |
| Hacia el binario | Sustituir cada símbolo por sus 4 bits |
| Hacia el hexadecimal | Agrupar de 4 en 4 desde la derecha y completar con `0` |
