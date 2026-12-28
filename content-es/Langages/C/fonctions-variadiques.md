---
order: 14
---

# Las funciones variádicas (va_list)

Una función **variádica** admite un número variable de argumentos: `printf("%d %s\n", 42, "texto")` es el ejemplo más conocido: `printf` admite 1, 2 o 10 argumentos según el formato proporcionado. En C, este mecanismo es posible gracias a las macros de `<stdarg.h>`.

## Declarar una función variádica

Una función variádica siempre tiene al menos un parámetro fijo, seguido de `...`:

```c
#include <stdarg.h>

int suma(int cantidad, ...)
{
    va_list argumentos;
    // "cantidad" es el último parámetro fijo, justo antes de los "..."
    va_start(argumentos, cantidad);

    int total = 0;
    for (int i = 0; i < cantidad; i++) {
        // recupera el siguiente argumento, tratándolo como un int
        total += va_arg(argumentos, int);
    }

    va_end(argumentos);
    return total;
}

suma(3, 10, 20, 30); // 60 -> cantidad = 3, se suman los 3 argumentos siguientes
```

## Las macros de `<stdarg.h>`

| Macro | Función |
|---|---|
| `va_list` | Tipo que representa la lista de argumentos variables |
| `va_start(lista, ultimoParamFijo)` | Inicializa la lista, a partir del último parámetro fijo conocido |
| `va_arg(lista, tipo)` | Recupera el siguiente argumento, suponiendo que es del `tipo` indicado |
| `va_end(lista)` | Termina correctamente el uso de la lista |

> **Nota:** el compilador no tiene forma de comprobar que el `tipo` pasado a `va_arg()` se corresponda realmente con el tipo del argumento proporcionado por quien llama a la función: es responsabilidad exclusiva del desarrollador. Pasar un tipo incorrecto (por ejemplo, leer un `int` cuando se ha proporcionado un `double`) es un comportamiento indefinido, no detectado en la compilación.

## ¿Cómo sabe `printf` el número de argumentos?

`printf` no dispone de **ningún medio nativo** para saber cuántos argumentos variables se han proporcionado: es la propia cadena de formato la que sirve de guía, contando el número de `%` que contiene.

```c
// la cadena anuncia 3 valores -> printf lee 3 argumentos variádicos
printf("%d %d %d\n", 1, 2, 3);
```

> **Nota:** por eso, un número incorrecto de `%` en relación con los argumentos reales (o al revés) no provoca **ningún error de compilación**: solo un comportamiento indefinido en tiempo de ejecución (lectura de datos que no son argumentos reales). Es una fuente clásica de fallos de seguridad ("vulnerabilidad de cadena de formato") cuando una cadena de formato procede directamente de una entrada de usuario no controlada.

## El mini-lenguaje del formato `printf`

Cada `%` introduce una sintaxis precisa que hay que volver a analizar carácter por carácter, mucho más rica que una simple letra de conversión:

```text
%[flags][ancho][.precision]conversion
```

```c
// "42        |" -> '-': justificado a la IZQUIERDA (por defecto: a la derecha)
printf("%-10d|\n", 42);
printf("%010d\n", 42);      // "0000000042"  -> '0': rellena con ceros en vez de espacios
printf("%#x\n", 255);       // "0xff"        -> '#': forma alternativa (prefijo 0x/0X para x/X)
// "+42"         -> '+': fuerza a mostrar el signo, incluso si es positivo
printf("%+d\n", 42);

// "        42" -> ancho MÍNIMO: se rellena con espacios si hace falta
printf("%10d\n", 42);
// "005"        -> precisión sobre un entero: número mínimo de dígitos
printf("%.3d\n", 5);

// equivalente a "%10d" -> '*': el ancho se lee desde los argumentos, no está escrito a mano
printf("%*d\n", 10, 42);
```

| Elemento | Función |
|---|---|
| Flags (`-`, `0`, `#`, `+`, espacio) | Cambian la alineación, el relleno o la presentación, combinables entre sí |
| Ancho (número o `*`) | Número mínimo de caracteres mostrados (relleno con espacios o ceros) |
| Precisión (`.` seguido de un número) | Número mínimo de dígitos para un entero, longitud máxima para una cadena (`%s`) |
| Conversión (`d`/`i`/`u`/`x`/`X`/`s`/`c`/`p`/`%`) | El tipo de valor a mostrar |

> **Nota:** este mini-lenguaje explica por qué reimplementar `printf` (como en el proyecto `ft_printf`) exige un pequeño analizador de verdad: tras cada `%` encontrado, hay que reconocer en orden los flags presentes, un ancho opcional, una precisión opcional, y luego la letra de conversión que cierra la secuencia -- cada uno de estos elementos es opcional salvo la conversión final.

## Una limitación: el número de argumentos debe comunicarse de otra forma

A diferencia de `printf` (guiado por la cadena de formato), el ejemplo `suma()` anterior debe recibir explícitamente el número de argumentos como primer parámetro (`cantidad`): `va_list` no permite saber por sí solo "cuántos argumentos quedan", siempre hace falta un medio externo para comunicarlo (un contador, un valor centinela como `NULL` en el último argumento, o una cadena de formato).
## No hay valor por defecto para un argumento

En C++, un parámetro puede tener un **valor por defecto**, usado cuando quien llama omite el argumento: `void saludar(const char *nombre, int veces = 1);`. C no tiene esa sintaxis: cada parámetro declarado debe recibir un argumento. Existen dos soluciones alternativas.

**Una segunda función**, que llama a la primera con el valor elegido:

```c
#include <stdio.h>

// versión completa: todos los parámetros son obligatorios
void saludar_veces(const char *nombre, int veces)
{
    for (int i = 0; i < veces; i++)
        printf("Hola %s\n", nombre);
}

// versión corta: fija "veces" en 1
void saludar(const char *nombre)
{
    saludar_veces(nombre, 1);
}
```

**Una macro con argumentos variables**. Una **macro** es un nombre que el preprocesador (la etapa que reescribe el texto antes de la compilación) sustituye por otro texto. Con `...`, acepta un número variable de argumentos, copiados donde aparece `__VA_ARGS__`. Esta elige la función según su número:

```c
#include <stdio.h>

// las dos funciones, como arriba
void saludar_veces(const char *nombre, int veces)
{
    for (int i = 0; i < veces; i++)
        printf("Hola %s\n", nombre);
}

void saludar_una_vez(const char *nombre)
{
    saludar_veces(nombre, 1);
}

// ELEGIR solo conserva su tercer argumento
#define ELEGIR(primero, segundo, funcion, ...) funcion
// los argumentos de la llamada desplazan los nombres: el correcto queda tercero
#define SALUDAR(...) \
    ELEGIR(__VA_ARGS__, saludar_veces, saludar_una_vez, sin_uso)(__VA_ARGS__)

int main(void)
{
    SALUDAR("Ana");       // se convierte en saludar_una_vez("Ana")
    SALUDAR("Bob", 2);    // se convierte en saludar_veces("Bob", 2)
    return 0;
}
```

| Llamada | Tercer argumento que recibe `ELEGIR` | Función llamada |
|---|---|---|
| `SALUDAR("Ana")` | `saludar_una_vez` | Un solo argumento |
| `SALUDAR("Bob", 2)` | `saludar_veces` | Dos argumentos |

La macro es más corta de llamar, pero más difícil de leer: la segunda función basta en la mayoría de los casos.

---

## 📋 Resumen

| | |
|---|---|
| **Para recordar** | Una función variádica (`...`) admite un número variable de argumentos, leídos mediante las macros de `<stdarg.h>` (`va_list`, `va_start`, `va_arg`, `va_end`). El número de argumentos siempre debe comunicarse por un medio externo. |
| **Herramientas utilizables** | `va_list`, `va_start`, `va_arg`, `va_end`; sintaxis de formato `printf` `%[flags][ancho][.precision]conversion`. |
| **Trampas a evitar** | Pasar a `va_arg()` un tipo diferente del realmente proporcionado por quien llama a la función: comportamiento indefinido, no detectado en la compilación. |
| **Buenas prácticas** | Nunca construir una cadena de formato a partir de una entrada de usuario no controlada: fuente clásica de vulnerabilidades ("vulnerabilidad de cadena de formato"). |
