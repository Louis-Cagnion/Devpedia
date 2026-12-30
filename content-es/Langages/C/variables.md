---
order: 1
---

# Variables y tipos de datos

Recordemos que [una variable es una caja etiquetada que contiene un valor](/?c=bases-de-l-informatique&p=la-variable). En el lenguaje C, cada variable posee además un tipo que determina:

- La cantidad de memoria asignada.
- Los valores que puede contener.
- Las operaciones que se pueden realizar con ella.

Comprender los diferentes tipos de datos es esencial para escribir programas eficientes y comprender mejor la gestión de la memoria.

## Los números enteros (`int`)

El tipo `int` permite almacenar números enteros positivos o negativos.

```c
int edad = 25;
int temperatura = -5;
```

El tamaño de un `int` depende de la arquitectura de la máquina, pero suele ser de 4 bytes (32 bits).

## Los caracteres (`char`)

El tipo `char` permite almacenar un único carácter.

```c
char letra = 'A';
char digito = '5';
```

Un `char` suele ocupar 1 byte en memoria y contiene el valor ASCII del carácter.

> **Trampa:** confundir `'A'` (comillas simples) con `"A"` (comillas dobles). El primero es un único `char` (el valor ASCII 65); el segundo es una **cadena** de dos bytes, `'A'` seguido del carácter nulo `'\0'` (véase la sección dedicada más abajo). Escribir `char letra = "A";` es un error de tipo, no una simple diferencia de estilo.
>
> **Buena práctica:** reservar las comillas simples para un carácter aislado, y las comillas dobles para una cadena, incluso si es de un solo carácter.
>
> **Nota:** el estándar C no fija si un `char` "desnudo" (sin `signed`/`unsigned` explícito) es con signo o sin signo: esta elección depende del compilador y de la arquitectura. Un código que almacena en un `char` algo distinto de texto (un pequeño valor numérico, por ejemplo) debería especificar `signed char` o `unsigned char` en lugar de suponer uno de los dos comportamientos.

## Los valores booleanos (`bool`)

Desde la norma [C99](https://en.wikipedia.org/wiki/C99), el lenguaje proporciona el tipo `bool` mediante la biblioteca `stdbool.h`.

```c
#include <stdbool.h>

bool isConnected = true;
bool isAdmin = false;
```

Un booleano representa un valor lógico:

- `true`
- `false`

Antes de C99, era habitual utilizar números enteros (`0` para falso, un valor distinto de cero para verdadero).

> **Trampa:** suponer que un `bool` almacena fielmente cualquier entero asignado. `bool b = 5;` no almacena `5`: cualquier valor distinto de cero se reduce a `1` (`true`) en la asignación. Comparar después `b == 5` da entonces falso, un resultado que sorprende a quien esperaba recuperar el valor original.
>
> **Buena práctica:** nunca reutilizar un `bool` como si todavía pudiera contener el valor numérico original; limitarse a `true`/`false` una vez que la variable está declarada como `bool`.

> **Nota:** parte del código C más antiguo (anterior a C99, o que no incluye `stdbool.h`) todavía utiliza un simple `int` para representar un booleano. Leer ese código requiere tener presente la misma convención: `0` es falso, cualquier otro valor es verdadero, incluidos los valores negativos.

## Los números de coma flotante

El C ofrece varios tipos para representar números decimales:

```c
float precio = 9.99f;
double pi = 3.1415926535;
```

- `float`: precisión simple (32 bits)
- `double`: precisión doble (64 bits)

Estos tipos almacenan una **aproximación**, no un valor exacto: `0.1 + 0.2` no vale exactamente `0.3`. Este comportamiento no es propio del C: se debe a la norma IEEE 754 impuesta por el procesador, y se encuentra de forma idéntica en [Python](/?c=langages-de-programmation&s=python&p=python), [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript) o [PHP](/?c=langages-de-programmation&s=php&p=php) (véase el capítulo [Los números de coma flotante](/?c=representation-des-donnees&p=nombres-flottants) para la explicación de la codificación).

> **Trampa:** comparar dos flotantes con `==`, esperando que `0.1 + 0.2 == 0.3` sea verdadero. Debido a la aproximación, esta prueba falla silenciosamente la mayoría de las veces: ningún error, solo un resultado inesperado.
>
> **Buena práctica:** comparar dos flotantes por su diferencia (`fabs(a - b) < epsilon`, una tolerancia elegida), nunca por igualdad estricta; véase la [forma correcta de comparar](/?c=representation-des-donnees&p=nombres-flottants) para más detalle.

Del mismo modo, el rango de valores de los enteros y su comportamiento en caso de desbordamiento se derivan del número de bits asignados: véase [Los enteros, los bits y los desbordamientos](/?c=representation-des-donnees&p=entiers-et-debordements).

## Las cadenas de caracteres

El lenguaje C no dispone de un tipo "string" nativo. Una cadena de caracteres se representa mediante un array de caracteres terminado por el carácter nulo (`\0`).

```c
char nombre[] = "Devpedia";
```

En memoria:

```text
D e v p e d i a \0
```

Por lo tanto, una cadena es simplemente una sucesión de caracteres almacenados de forma contigua.

> **Trampa:** confundir `sizeof(nombre)` con la longitud real del texto. Aquí, `sizeof(nombre)` vale `9` (8 caracteres + el `\0`), calculado en tiempo de **compilación** a partir del tamaño del array. Pero en cuanto ese mismo array se pasa a una función, se comporta como un simple puntero (véase la [trampa equivalente con los arrays](/?c=langages-de-programmation&s=c&p=boucles)): `sizeof` devuelve entonces el tamaño de un puntero (a menudo `8`), no el de la cadena.
>
> **Buena práctica:** usar `sizeof` únicamente sobre un array todavía declarado como tal en el ámbito actual; usar `strlen()` (que recorre la cadena hasta el `\0`) para obtener su longitud real en cualquier otro contexto, en particular dentro de una función que la recibe como parámetro.

Véase también [La gestión de la memoria](/?c=langages-de-programmation&s=c&p=memoire) para conocer las funciones recomendadas (`strncpy`, `snprintf`...) que permiten no escribir nunca más allá del tamaño realmente asignado de una cadena.

### Dos literales vecinos se unen

Un **literal** de cadena es un texto escrito directamente en el código, entre comillas dobles. Dos literales seguidos, separados solo por espacios o saltos de línea, se unen en uno solo durante la compilación, lo que permite partir un texto largo en varias líneas.

```c
#include <stdio.h>

int main(void)
{
    // una sola cadena: "Hola mundo"
    const char *mensaje = "Hola "
                          "mundo";

    printf("%s\n", mensaje);
    return 0;
}
```

El operador `+`, en cambio, no **concatena** (no pone una tras otra) dos cadenas: el compilador rechaza `"Ho" + "la"` (`invalid operands to binary +`), porque cada texto vale ahí la dirección de su primer carácter, y dos direcciones no se suman. Para unir cadenas durante la ejecución, `snprintf` las escribe una tras otra en un array: `snprintf(bufer, sizeof(bufer), "%s%s", inicio, fin);`.

### Buscar y comparar una cadena: `strcmp`, `strchr`, `strrchr`, `strstr`

```c
#include <string.h>

int strcmp(const char *s1, const char *s2);
char *strchr(const char *s, int c);
char *strrchr(const char *s, int c);
char *strstr(const char *haystack, const char *needle);
```

| Función | Rol | Devuelve |
|---|---|---|
| `strcmp(s1, s2)` | Compara dos cadenas carácter a carácter | `0` si son iguales; un valor negativo o positivo en caso contrario, según cuál preceda a la otra en el orden ASCII |
| `strchr(s, c)` | Busca la **primera** ocurrencia del carácter `c` en `s` | Un puntero a esa ocurrencia, o `NULL` si está ausente |
| `strrchr(s, c)` | Busca la **última** ocurrencia del carácter `c` en `s` | Un puntero a esa ocurrencia, o `NULL` si está ausente |
| `strstr(haystack, needle)` | Busca la primera ocurrencia de la **subcadena** `needle` en `haystack` | Un puntero al inicio de esa ocurrencia, o `NULL` si está ausente |

```c
if (strcmp(nombre, "admin") == 0) {
    printf("Bienvenido, administrador.\n");
}

char *arroba = strchr("user@example.com", '@');
if (arroba != NULL) {
    printf("Dominio: %s\n", arroba + 1);
}

char *barra = strrchr("/home/louis/photo.jpg", '/');
if (barra != NULL) {
    printf("Nombre de archivo: %s\n", barra + 1);
}

if (strstr("Hola mundo", "mundo") != NULL) {
    printf("Subcadena encontrada.\n");
}
```

> **Trampa:** `strcmp()` no devuelve un booleano. `if (strcmp(a, b))` es verdadero cuando las cadenas son **diferentes** (resultado distinto de cero) -- lo contrario de lo que sugiere intuitivamente un nombre que empieza por "str**cmp**are". Olvidar el `== 0` es una fuente clásica de lógica invertida.
>
> **Trampa:** confundir `strchr()` (primera ocurrencia) con `strrchr()` (última). Para extraer el nombre de un archivo a partir de una ruta completa, solo `strrchr(ruta, '/')` da el resultado correcto: `strchr()` se detendría en la primera `/` encontrada, demasiado pronto en una ruta de varios niveles.

### Convertir una cadena en número: `atof`, `atoi`

```c
#include <stdlib.h>

double atof(const char *s);
int atoi(const char *s);
```

| Función | Convierte a | Ejemplo |
|---|---|---|
| `atof(s)` | `double` | `atof("3.14")` -> `3.14` |
| `atoi(s)` | `int` | `atoi("42")` -> `42` |

> **Trampa:** ni `atof()` ni `atoi()` señalan una cadena inválida. `atoi("abc")` devuelve `0`, igual que `atoi("0")`: no hay forma de distinguir una conversión exitosa hacia cero de una conversión fallida. Para una entrada que debe validarse (dato de usuario, argumento de línea de comandos), preferir `strtol()`/`strtod()`: mismas conversiones, pero que indican dónde se detuvo la lectura, lo que permite detectar un fallo.

## Los punteros

Los punteros son una de las características más importantes del lenguaje C.

Permiten almacenar la dirección de memoria de una variable.

```c
int edad = 25;
int *ptr = &edad;
```

Aquí:

- `edad` contiene un valor.
- `ptr` contiene la dirección de memoria de `edad`.

Los punteros se utilizan para:

- Manipular directamente la memoria.
- Pasar datos a las funciones.
- Construir estructuras de datos complejas.

Esto es solo un vistazo: véase el capítulo dedicado [Los punteros](/?c=langages-de-programmation&s=c&p=pointeurs) para la aritmética de punteros, el paso por dirección, y las trampas asociadas (puntero no inicializado, `NULL` no comprobado...).

## Las estructuras (`struct`)

Las estructuras permiten agrupar varios datos en un mismo objeto.

```c
struct User
{
    int id;
    char name[50];
};
```

A menudo se utilizan para representar entidades complejas.

> **Trampa:** comparar dos estructuras con `==`. El C no lo permite para una `struct` (error de compilación), e incluso una comparación byte a byte (`memcmp`) puede equivocarse: el compilador suele insertar bytes de relleno invisibles entre los campos para respetar la alineación en memoria de cada tipo, y su contenido no está garantizado como idéntico entre dos instancias por lo demás iguales.
>
> **Buena práctica:** comparar una estructura campo por campo de forma explícita (`a.id == b.id && strcmp(a.name, b.name) == 0`), nunca por igualdad global ni por `memcmp` sobre la estructura entera.

## Las uniones (`union`)

Una `union` se escribe como una `struct`, pero sus campos (sus **miembros**) no se guardan uno a continuación de otro: comparten **la misma ubicación de memoria**. Como una única taquilla en la que se guarda o un libro, o un par de zapatos, nunca los dos.

```text
struct { int entero; float real; }        union { int entero; float real; }

| entero (4 bytes) | real (4 bytes) |     | entero O real (4 bytes) |
```

El esquema muestra la diferencia: dos ubicaciones para la estructura, una sola para la unión.

```c
#include <stdio.h>                       // para printf

union Valor {
    int entero;                          // 4 bytes
    float real;                          // 4 bytes
    char texto[8];                       // 8 bytes: el miembro más grande
};

int main(void)
{
    union Valor u;                       // una sola zona para los tres miembros

    printf("%zu\n", sizeof u);            // 8: el tamaño del mayor (%zu muestra un sizeof)
    u.real = 1.0f;                        // escribe 4 bytes con la codificación de un float
    printf("%08X\n", (unsigned)u.entero); // 3F800000: los mismos bytes leídos como int
    u.entero = 0x41424344;                // 0x: número escrito en hexadecimal (base 16)
    u.texto[0] = 'z';                     // tapa el primer byte de entero
    printf("%08X\n", (unsigned)u.entero); // 4142437A: 44 se ha convertido en 7A ('z')
    return 0;                             // éxito
}
```

`%08X` muestra un entero en [hexadecimal](/?c=langages&s=c&p=operateurs-binaires#el-hexadecimal-una-cifra-para-4-bits) con 8 cifras. La `'z'` ha sustituido la última cifra mostrada porque la máquina de prueba guarda [primero el byte menos significativo](/?c=donnees&s=representation-des-donnees&p=organisation-en-memoire#el-orden-de-los-bytes-endianness).

| Acción sobre una unión | Efecto |
|---|---|
| `sizeof` de la unión | Al menos el tamaño del miembro más grande |
| Escribir un miembro | Tapa bytes de los demás miembros |
| Leer un miembro distinto del último escrito | **Reinterpreta** los mismos bytes con otro tipo: ninguna conversión |

Una unión no recuerda qué miembro se ha escrito. Hace falta, por tanto, un campo a su lado, a menudo un **`enum`** (una lista de nombres que representan enteros), que diga cuál es válido.

```c
#include <stdio.h>                       // para printf

enum Tipo { ENTERO, REAL };              // dos nombres: ENTERO vale 0, REAL vale 1

struct Numero {
    enum Tipo tipo;                      // dice qué miembro de v es válido
    union {
        int entero;                      // válido si tipo vale ENTERO
        float real;                      // válido si tipo vale REAL
    } v;
};

static void mostrar(struct Numero n)     // static: función privada de este archivo
{
    if (n.tipo == ENTERO)                // se consulta la etiqueta antes de leer
        printf("entero %d\n", n.v.entero);
    else
        printf("real %.1f\n", n.v.real); // %.1f: una cifra tras la coma
}

int main(void)
{
    struct Numero a = { .tipo = ENTERO, .v.entero = 42 };  // campos designados por su nombre
    struct Numero b = { .tipo = REAL, .v.real = 2.5f };

    mostrar(a);                          // entero 42
    mostrar(b);                          // real 2.5
    return 0;                            // éxito
}
```

## El ámbito de un bloque y el ocultamiento

Un **bloque** es el código situado entre dos llaves `{ }`. El **ámbito** de una variable es la parte del código donde existe su nombre: desde su declaración hasta la llave de cierre de su bloque. Fuera de ahí, el compilador responde que el nombre no está declarado (`undeclared`).

Un bloque interior puede declarar una variable con el mismo nombre que una variable exterior. La nueva **oculta** la antigua hasta el final del bloque: es una segunda variable, no una modificación de la primera.

```c
#include <stdio.h>                       // para printf

int main(void)
{
    int total = 10;                      // variable exterior

    if (total > 0) {                     // comienzo de un bloque interior
        int total = 99;                  // variable nueva: oculta la primera
        printf("%d\n", total);           // 99
    }                                    // la segunda variable desaparece aquí
    printf("%d\n", total);               // 10: la primera nunca ha cambiado
    return 0;                            // éxito
}
```

`-Wall -Wextra` (las opciones que piden [avisos al compilador](/?c=langages&s=c&p=compilation)) no señalan este ocultamiento. La opción `-Wshadow` sí lo hace:

```bash
gcc -Wall -Wextra -Wshadow ambito.c
# warning: declaration of ‘total’ shadows a previous local
```

## Las trampas

| Trampa | Consecuencia | Qué hacer |
|---|---|---|
| Confundir `'A'` con `"A"` | Un carácter por un lado, una cadena de 2 bytes por el otro | Comillas simples para un carácter |
| Esperar de un `bool` el valor asignado | `bool b = 5;` contiene `1` | Limitarse a `true`/`false` |
| Comparar dos flotantes con `==` | Resultado falso sin mensaje | Comparar su diferencia |
| `sizeof` sobre un array recibido por una función | Tamaño de un puntero, no de la cadena | `strlen()` |
| Comparar dos `struct` con `==` o `memcmp` | Error de compilación, o bytes de relleno distintos | Campo por campo |
| Probar `strcmp()` como un booleano | Lógica invertida | Escribir `== 0` |
| Confundir `strchr()` con `strrchr()` | Primera ocurrencia en lugar de la última | Elegir según el sentido buscado |
| `atof()`/`atoi()` sobre una entrada inválida | `0` silencioso | `strtod()`/`strtol()` |
| Leer un miembro de `union` que no es el escrito | Los bytes se reinterpretan | Mantener un campo etiqueta |
| Volver a declarar un nombre en un bloque interior | La variable exterior no cambia | Compilar con `-Wshadow` |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| Elegir el tipo más estrecho que cubra los valores esperados | Mejor que un `int`/`double` sistemático |
| Comparar los flotantes por diferencia, las cadenas con `strcmp`, las estructuras campo por campo | La igualdad directa engaña o no compila |
| Preferir `strtol()`/`strtod()` para una entrada que validar | Señalan el fallo, no así `atoi()`/`atof()` |
| Acompañar una `union` de un `enum` | Se sabe qué miembro leer |
| Añadir `-Wshadow` a la compilación | El ocultamiento se hace visible |

## Lo que hay que recordar

Cada variable en C tiene un tipo fijo que determina su tamaño en memoria, los valores posibles y las operaciones permitidas.

| Tipo | Descripción |
|--------|-------------|
| `bool` | Valor lógico (C99, `stdbool.h`) |
| `char` | Carácter |
| `int` | Entero |
| `float` | Número decimal |
| `double` | Número decimal de alta precisión |
| `char[]` | Cadena de caracteres |
| `struct` | Conjunto de datos personalizados |
| `union` | Varios miembros en la misma ubicación |
| `pointer` | Dirección de memoria |

Las herramientas que hay que conocer se agrupan aquí.

| Necesidad | Herramienta |
|---|---|
| Verdadero tipo booleano | `stdbool.h` |
| Tamaño de un tipo, en tiempo de compilación | `sizeof` |
| Longitud de una cadena, en tiempo de ejecución | `strlen()` |
| Comparar o buscar en una cadena | `strcmp()`, `strchr()`, `strrchr()`, `strstr()` |
| Convertir una cadena en número | `atof()`, `atoi()` |

El dominio de estos tipos es indispensable antes de abordar conceptos más avanzados como las listas enlazadas, los árboles binarios, los hilos o la gestión de procesos (véanse los capítulos dedicados a cada uno de estos temas).
