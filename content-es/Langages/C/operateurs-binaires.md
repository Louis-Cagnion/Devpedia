---
order: 19
---

# Los operadores binarios

Los operadores binarios (o "bit a bit") trabajan directamente sobre la representación binaria de los enteros, bit por bit. En C se usan a diario sin que uno lo note: los indicadores pasados a las llamadas al sistema, los permisos de archivos, o incluso la optimización de cálculos simples se apoyan en ellos.

## El hexadecimal: una cifra para 4 bits

Un **bit** vale 0 o 1. El **hexadecimal** es la escritura en base 16: sus cifras van de `0` a `9`, y luego de `A` a `F` para los valores 10 a 15. Cuatro bits tienen exactamente 16 combinaciones, por lo que **una cifra hexadecimal sustituye a 4 bits**. En C, el prefijo `0x` anuncia esta escritura.

| Hexa | Bits | Decimal | Hexa | Bits | Decimal |
|---|---|---|---|---|---|
| `0` | `0000` | 0 | `8` | `1000` | 8 |
| `1` | `0001` | 1 | `9` | `1001` | 9 |
| `2` | `0010` | 2 | `A` | `1010` | 10 |
| `3` | `0011` | 3 | `B` | `1011` | 11 |
| `4` | `0100` | 4 | `C` | `1100` | 12 |
| `5` | `0101` | 5 | `D` | `1101` | 13 |
| `6` | `0110` | 6 | `E` | `1110` | 14 |
| `7` | `0111` | 7 | `F` | `1111` | 15 |

Basta con traducir cifra por cifra.

```c
0xF     // 1111        = 15
0x3C    // 0011 1100   = 60
0x10    // 0001 0000   = 16
```

## Los seis operadores

| Operador | Nombre | Efecto sobre cada bit |
|---|---|---|
| `&` | Y (AND) | 1 si **ambos** bits están a 1 |
| `\|` | O (OR) | 1 si **al menos uno** de los bits está a 1 |
| `^` | O exclusivo (XOR) | 1 si los bits son **diferentes** |
| `~` | NO (NOT) | invierte cada bit |
| `<<` | desplazamiento a la izquierda | desplaza los bits hacia la izquierda |
| `>>` | desplazamiento a la derecha | desplaza los bits hacia la derecha |

```c
unsigned char a = 12;  // 0000 1100
unsigned char b = 10;  // 0000 1010

a & b  // 0000 1000 = 8   -> bits presentes en ambos
a | b  // 0000 1110 = 14  -> bits presentes en uno u otro
a ^ b  // 0000 0110 = 6   -> bits presentes en solo uno de los dos
~a     // -13 como int; guardado en un unsigned char: 1111 0011 = 243
```

> No confundir `&` con `&&`, ni `|` con `||`. Las versiones dobles son los operadores **lógicos**: trabajan sobre valores verdadero/falso y devuelven 0 o 1. `1 & 2` vale `0` (ningún bit en común), mientras que `1 && 2` vale `1` (ambos valores son verdaderos). Esta confusión es una fuente de errores silenciosos.

## `&`, `^` y `~` sobre un `unsigned char`

Un [`unsigned char`](/?c=langages&s=c&p=variables#los-caracteres-char) es un entero sin signo (sin valores negativos) de un byte, es decir, 8 bits: de `0x00` a `0xFF`. Antes de cualquier cálculo, C lo convierte en `int` (32 bits en la máquina de prueba): es la **promoción entera**.

```c
#include <stdio.h>                              // para printf

int main(void)
{
    unsigned char a = 0x3C;                     // 0011 1100
    unsigned char b = 0x0F;                     // 0000 1111

    printf("%02X\n", a & b);                    // 0C: conserva solo los 4 bits de la derecha
    printf("%02X\n", a ^ b);                    // 33: invierte esos 4 bits
    printf("%d\n", ~a);                         // -61: se invierten los 32 bits del int
    printf("%d\n", (unsigned char)~a);          // 195 (0xC3): solo se conservan 8 bits
    printf("%zu %zu\n", sizeof a, sizeof ~a);   // 1 4: ~a es un int
    return 0;                                   // éxito
}
```

`%02X` muestra en hexadecimal con 2 cifras, y `(unsigned char)` es una **conversión explícita** (*cast*) que devuelve el valor a un byte. Consecuencia de la promoción: `~a == 0xC3` es **falso**, cosa que `-Wextra` señala con un aviso.

| Expresión (`a = 0x3C`) | Efecto de la máscara `0x0F` o del operador | Resultado |
|---|---|---|
| `a & 0x0F` | Conserva los 4 bits de la derecha | `0x0C` |
| `a ^ 0x0F` | Invierte los 4 bits de la derecha | `0x33` |
| `(unsigned char)~a` | Invierte los 8 bits | `0xC3` |

Para un entero sin signo `n`, `n & 0xF` da el mismo resultado que `n % 16` (el resto de la división entre 16): `0x3C & 0xF` y `0x3C % 16` valen 12. Para un negativo, ya no es así: `-3 & 0xF` vale 13 y `-3 % 16` vale -3.

## Los desplazamientos

Desplazar `n` posiciones a la izquierda equivale a **multiplicar por 2ⁿ**, desplazar a la derecha a **dividir por 2ⁿ** (división entera):

```c
unsigned char x = 5;    // 0000 0101

x << 1  // 0000 1010 = 10   (5 * 2)
x << 3  // 0010 1000 = 40   (5 * 8)
x >> 1  // 0000 0010 = 2    (5 / 2, redondeado hacia abajo)
```

Los bits que salen del ancho de la variable que recibe el resultado se **pierden**; con `-Wall -Wextra`, no se señala:

```c
unsigned char y = 200;  // 1100 1000
y = y << 1;             // 1001 0000 = 144, y no 400: se perdió un bit
```

**Dos trampas que hay que conocer:**

- Desplazar un número de posiciones mayor o igual al ancho del tipo es un **comportamiento indefinido** (`x << 32` sobre un `int` de 32 bits): el resultado no está garantizado, aunque "parezca funcionar".
- `>>` sobre un entero **con signo negativo** depende de la implementación (el bit de signo puede propagarse o no). Para manipular bits, usa siempre tipos **sin signo** (`unsigned int`, `uint32_t`).

Desplazar a la derecha sirve también para **descartar** los bits de menor peso: es el principio de [sustituir una división por una multiplicación](/?c=qualite-performance-et-outils&s=performance&p=division-par-multiplication).

## Las máscaras: la verdadera utilidad del día a día

Una **máscara** es un valor que se usa para apuntar a bits precisos. Las cuatro operaciones básicas:

```c
#define BANDERA_LECTURA    (1u << 0)  // 0000 0001
#define BANDERA_ESCRITURA  (1u << 1)  // 0000 0010
#define BANDERA_AGREGAR    (1u << 2)  // 0000 0100

unsigned int opciones = 0;

opciones |= BANDERA_LECTURA;                 // ACTIVAR    un bit
opciones |= BANDERA_ESCRITURA;

if (opciones & BANDERA_ESCRITURA) { ... }    // COMPROBAR  un bit

opciones &= ~BANDERA_ESCRITURA;  // DESACTIVAR un bit
opciones ^= BANDERA_AGREGAR;     // ALTERNAR   un bit
```

Es exactamente el mecanismo de las llamadas al sistema: `open("f.txt", O_WRONLY | O_CREAT)` combina indicadores con `|`, y la función luego los comprueba con `&`. Véase el capítulo [Las llamadas al sistema y los descriptores de archivo](/?c=langages-de-programmation&s=c&p=appels-systeme-et-descripteurs).

Los permisos de archivos Unix siguen la misma lógica en base 8: `0644` codifica tres grupos de tres bits (lectura/escritura/ejecución para el propietario, el grupo, los demás). Véase también el capítulo [Permisos y gestión de archivos](/?c=shells&s=bash&p=permissions-et-fichiers) de [Bash](/?c=shells&s=bash&p=bash).

**¿Por qué usar indicadores en lugar de booleanos separados?** Un único `unsigned int` almacena 32 opciones independientes, se pasa en un solo argumento, y se comprueba en una sola instrucción de procesador.

## Modismos habituales

```c
// Paridad: el bit menos significativo vale 1 para un número impar
if (n & 1) { /* n es impar */ }

// Potencia de 2: el bit está a 1 una sola vez, por lo tanto n & (n-1) == 0
int es_potencia_de_2(unsigned int n) {
    return n != 0 && (n & (n - 1)) == 0;
}

// Contar los bits a 1 (algoritmo de Kernighan)
int contar_bits(unsigned int n) {
    int total = 0;
    while (n) {
        n &= n - 1;      // borra el bit a 1 más a la derecha
        total++;
    }
    return total;
}

// Intercambiar dos enteros sin variable temporal (curiosidad, no usar)
a ^= b; b ^= a; a ^= b;
```

Los dos primeros son útiles en la práctica (el conteo de bits es el [algoritmo de Kernighan](https://en.wikipedia.org/wiki/Hamming_weight#Language_support)). El último ilustra una propiedad del XOR (`x ^ x == 0`, `x ^ 0 == x`) pero debe evitarse en código real: es ilegible, más lento que una variable temporal en un procesador moderno, y **falso si las dos variables son la misma** (`a` y `a` se convertirían en 0).

## Recorrer los bits a 1: las funciones integradas del compilador

GCC y Clang ofrecen **funciones integradas** (*builtins*) que a menudo se traducen en una sola instrucción del procesador:

| Función | Devuelve | Ejemplo con `x = 0b101100` |
|---|---|---|
| `__builtin_popcount(x)` | El número de bits a 1 | 3 |
| `__builtin_ctz(x)` | El número de ceros a la derecha (*count trailing zeros*), es decir, la posición del bit a 1 más a la derecha | 2 |
| `__builtin_clz(x)` | El número de ceros a la izquierda (*count leading zeros*) en 32 bits | 26 |

Modismo habitual: una máscara en la que cada bit indica si un valor sigue siendo posible, y un bucle que visita **solo** los bits a 1 (su coste depende del número de valores posibles, no del tamaño de la palabra):

```c
#include <stdio.h>

int main(void)
{
    unsigned int posibles = 0x2C;            // 0b101100: valores 2, 3 y 5 aún posibles
    printf("%d valores posibles\n", __builtin_popcount(posibles));   // 3
    unsigned int m = posibles;
    while (m) {
        int v = __builtin_ctz(m);            // posición del bit a 1 más a la derecha
        printf("valor %d\n", v);             // 2, luego 3, luego 5
        m &= m - 1;                          // borra ese bit (truco de Kernighan)
    }
    return 0;
}
```

> **Trampa:** `__builtin_ctz(0)` y `__builtin_clz(0)` tienen un resultado **indefinido**: comprobar siempre antes que la máscara no es nula. Para un `unsigned long long`, usar las variantes con el sufijo `ll` (`__builtin_ctzll`, `__builtin_popcountll`). Estas funciones son propias de GCC y Clang; C23 estandariza las mismas operaciones en `<stdbit.h>` (`stdc_count_ones`, `stdc_trailing_zeros`).

## ¿`n & 1` en lugar de `n % 2`?

Históricamente, `n & 1` era más rápido que `n % 2`, y `n << 1` más rápido que `n * 2`. **Ya no es un argumento válido**: cualquier compilador moderno realiza estas sustituciones por su cuenta cuando son correctas.

Escribe entonces lo que expresa tu intención: `n % 2 == 0` si hablas de paridad, `n & MASCARA` si hablas de bits. La legibilidad sale ganando y el rendimiento es idéntico.

> Cuidado de todos modos: `n % 2` y `n & 1` no son equivalentes para un `n` negativo en C (`-3 % 2` vale `-1`). Es una razón más para reservar las operaciones binarias a los tipos sin signo.

## Las trampas

| Trampa | Consecuencia | Qué hacer |
|---|---|---|
| Confundir `&` con `&&`, o `\|` con `\|\|` | Resultado falso sin mensaje | Bit a bit o lógico: elegir |
| Comparar `~a` con un byte (`~a == 0xC3`) | Siempre falso: `~a` es un `int` | `(unsigned char)~a` |
| Desplazar un número de bits mayor o igual al ancho del tipo | Comportamiento indefinido | Comprobar la cantidad desplazada |
| Usar `>>` sobre un entero negativo con signo | Depende de la implementación | Tipos sin signo |
| `__builtin_ctz(0)` o `__builtin_clz(0)` | Resultado indefinido | Comprobar que la máscara no es nula |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| Reservar las operaciones binarias a los tipos sin signo | No hay bit de signo que vigilar |
| Escribir las máscaras en hexadecimal | Los bits se leen cifra por cifra |
| Escribir `n % 2` o `n * 2` cuando se habla de aritmética | Más legible, y el compilador optimiza |

## Lo que hay que recordar

Los operadores binarios (`&`, `\|`, `^`, `~`, `<<`, `>>`) trabajan bit a bit; sirven para los indicadores, los permisos y las máscaras. Una cifra hexadecimal vale 4 bits.

| Objetivo | Escritura |
|---|---|
| Activar un bit | `x \|= MASCARA` |
| Desactivar un bit | `x &= ~MASCARA` |
| Alternar un bit | `x ^= MASCARA` |
| Comprobar un bit | `if (x & MASCARA)` |
| Crear una máscara para el bit *n* | `1u << n` |
| Recorrer los bits a 1 | `__builtin_ctz`, luego `m &= m - 1` |
| Contar los bits a 1 | `__builtin_popcount` |
