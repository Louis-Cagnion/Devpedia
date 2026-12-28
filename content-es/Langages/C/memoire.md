---
order: 9
---

# La gestión de la memoria

A diferencia de lenguajes como [PHP](/?c=langages-de-programmation&s=php&p=php) o [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript), que gestionan automáticamente la memoria mediante un recolector de basura (*garbage collector*), el lenguaje C deja en manos del desarrollador la responsabilidad total de asignar y liberar la memoria que necesita su programa. Esto es lo que permite un alto rendimiento y un control preciso de los recursos, a cambio de una vigilancia constante.

## Pila (stack) y montón (heap)

Un programa en C dispone de dos áreas principales de memoria para sus datos:

| | Pila | Montón |
|---|---|---|
| Gestión | Automática (variables locales) | Manual (`malloc`/`free`) |
| Duración | El tiempo del bloque o la función actual | Hasta el `free()` explícito |
| Tamaño | Limitado, fijado al iniciar el programa | Limitado por la RAM/espacio de intercambio disponible |
| Velocidad | Muy rápida (simple desplazamiento de un puntero) | Más lenta (búsqueda de una posición libre) |

```c
void ejemplo(void)
{
    // en la pila, liberado automáticamente al final de la función
    int x = 5;
    int *p = malloc(sizeof(int));  // en el montón, permanece asignado hasta free(p)
    *p = 5;
    free(p);
}
```

## Las zonas de un proceso

Un [proceso](/?c=langages&s=c&p=processus) es un programa en ejecución. Su memoria no se limita a la pila y al montón: está dividida en **zonas**, cada una con sus **permisos** (lo que el procesador acepta hacer en ella: leer, escribir, ejecutar los bytes como instrucciones).

| Zona | Qué se guarda en ella | Duración | Permisos |
|---|---|---|---|
| Código (`.text`) | Las instrucciones compiladas de las funciones | Todo el programa | Leer, ejecutar |
| Solo lectura (`.rodata`) | Los textos literales (`"gato"`), las globales `const` | Todo el programa | Leer |
| `data` | Las globales y `static` con un valor inicial distinto de cero | Todo el programa | Leer, escribir |
| `bss` | Las globales y `static` sin valor, o que valen 0: puestas a cero al arrancar | Todo el programa | Leer, escribir |
| Montón | Los bloques de `malloc` | De `malloc` a `free` | Leer, escribir |
| Pila | Las variables locales y los parámetros | Hasta el final del bloque o de la función | Leer, escribir |

Una variable **global** se declara fuera de cualquier función. Una local [`static`](/?c=langages&s=c&p=headers#static-en-una-variable-local-duracion-de-almacenamiento-estatica) conserva su valor de una llamada a otra. El programa siguiente coloca un elemento en cada zona.

```c
#include <stdio.h>                         // para printf
#include <stdlib.h>                        // para malloc y free

int contador = 5;                          // global con valor: data
int total;                                 // global sin valor: bss
const int maximo = 7;                      // global constante: solo lectura

int main(void)                             // las instrucciones de main: código
{
    static int llamadas;                   // static sin valor: bss
    static int inicial = 9;                // static con valor: data
    int local = 3;                         // pila
    const char *texto = "gato";            // el puntero: pila; "gato": solo lectura
    char copia[] = "gato";                 // pila: los 5 bytes se copian ahí
    int *bloque = malloc(sizeof *bloque);  // el puntero: pila; el int apuntado: montón

    if (!bloque)                           // malloc ha fallado
        return 1;
    *bloque = contador + total + maximo + llamadas + inicial + local;
    printf("%s %s %d\n", texto, copia, *bloque);  // gato gato 24
    free(bloque);                          // fin de vida del bloque del montón
    return 0;                              // éxito
}
```

Qué contiene ya el archivo compilado, y qué se fabrica solo en la ejecución, se detalla en [cuándo existe un valor](/?c=langages&s=c&p=api-abi-et-lecture-d-un-binaire#cuando-existe-un-valor).

### Modificar un texto literal provoca un fallo

`char copia[] = "gato"` crea un array suyo, en la pila. `char *s = "gato"` no copia nada: `s` designa el texto guardado en la zona de solo lectura.

```c
#include <stdio.h>                         // para printf y fflush

int main(void)
{
    char *literal = "gato";                // dirección del texto en solo lectura
    char copia[] = "gato";                 // copia modificable en la pila

    copia[0] = 'r';                        // permitido
    printf("%s\n", copia);                 // rato
    fflush(stdout);                        // muestra de inmediato, antes del fallo
    literal[0] = 'r';                      // escritura prohibida: el programa se detiene
    printf("%s\n", literal);               // nunca se alcanza
    return 0;                              // nunca se alcanza
}
```

`gcc -Wall -Wextra` no dice nada, y la ejecución se detiene con un error `Segmentation fault` (acceso a memoria denegado). Declarar `const char *literal` convierte este fallo en un error de compilación.

## Los arrays de tamaño variable (VLA)

Un VLA (*Variable-Length Array*, array de tamaño variable, [C99](https://en.wikipedia.org/wiki/C99)) es un array declarado como una variable local normal (`int tab[n];`), pero cuyo tamaño `n` es una expresión conocida solo en tiempo de ejecución, no una constante fijada en la compilación. A diferencia de `malloc()` (véase más abajo), permanece en la pila: no hay que hacer `free()`, su memoria se libera automáticamente al final del bloque que lo contiene.

```c
void ejemplo(int n)
{
    int tab[n]; // tamaño decidido en el momento de la llamada, no en la compilación

    for (int i = 0; i < n; i++)
        tab[i] = i;
} // tab desaparece aquí, como cualquier variable local -- no hace falta free()
```

### Trampa n.º 1: el orden de los parámetros

Cuando un VLA es un parámetro de función, su tamaño (`n`) debe declararse **antes** que él en la lista de parámetros:

```c
void construir(int n, int tab[n]); // correcto: n ya existe cuando se declara tab
void construir(int tab[n], int n); // error de compilación: n desconocido en este punto
```

El compilador lee los parámetros de izquierda a derecha: en el momento en que debe calcular el tamaño de `tab`, `n` ya debe haber sido visto.

### Trampa n.º 2: `T (*)[n]` no es `T **`

Un VLA de dos dimensiones pasado como parámetro, como `uint16_t mask[n][n]`, **no** se convierte en un simple puntero a puntero (`uint16_t **`). Se convierte en un puntero a un array de `n` elementos: `uint16_t (*)[n]`.

| | `T (*)[n]` (VLA como parámetro) | `T **` (array de punteros) |
|---|---|---|
| Memoria | Un único bloque contiguo de `n * n` elementos | `n` bloques separados, cada uno asignado de forma independiente |
| Declaración | `void f(int n, T tab[n][n])` | `void f(T **tab)` |
| Acceso `tab[i][j]` | Cálculo de desplazamiento dentro del bloque único | Desreferenciar `tab[i]`, luego acceder dentro de su propio bloque |

Confundir ambos tipos produce un error de compilación explícito (`conflicting types`, o `makes pointer from integer without a cast`): el compilador rechaza pasar un `T **` donde se espera un `T (*)[n]`, y viceversa.

### Otros límites que conocer

| Límite | Detalle |
|---|---|
| Sin comprobación de fallo | A diferencia de `malloc()` (véase más abajo), un VLA demasiado grande no devuelve `NULL`: provoca un desbordamiento de pila, comportamiento indefinido, sin aviso |
| Tamaño fijo tras la declaración | A diferencia de `realloc()` (véase más abajo), un VLA no puede agrandarse una vez declarado |
| Disponibilidad | Convertida en opcional por [C11](https://en.wikipedia.org/wiki/C11_(C_standard_revision)): un compilador estrictamente conforme puede negarse a soportarlos (comprobar la macro `__STDC_NO_VLA__`) |

Véase también [Los punteros](/?c=langages-de-programmation&s=c&p=pointeurs), cuya comprensión es un requisito previo para este capítulo.

## Asignación dinámica de memoria

`malloc()` reserva un bloque de memoria en bruto en el montón, cuyo tamaño se expresa en bytes:

```c
int *array = malloc(5 * sizeof(int)); // reserva espacio para 5 enteros

if (array == NULL) {
    // malloc falló (memoria insuficiente) -> array vale NULL, hay que comprobarlo siempre
    return;
}

for (int i = 0; i < 5; i++) {
    array[i] = i * 10;
}
```

> **Nota:** `malloc()` **no reinicia** la memoria asignada: puede contener cualquier valor residual ("basura"). `calloc(numero, tamano)` hace lo mismo que `malloc(numero * tamano)`, pero además pone todos los bytes a cero.

```c
int *array = calloc(5, sizeof(int)); // 5 enteros, todos inicializados a 0
```

## Cambiar el tamaño de un bloque: `realloc()`

```c
int *array = malloc(3 * sizeof(int));
// ... necesitamos más espacio ...
int *nuevoArray = realloc(array, 6 * sizeof(int));

if (nuevoArray == NULL) {
    // realloc falló: el bloque antiguo "array" sigue siendo válido, no hay que perderlo
    free(array);
    return;
}
array = nuevoArray; // el bloque pudo haberse trasladado a otro lugar de la memoria
```

`realloc()` conserva el contenido existente (truncado si el nuevo tamaño es menor), pero puede desplazar el bloque en memoria si es necesario: por eso nunca se reasigna `array` directamente antes de haber comprobado que `realloc()` no ha devuelto `NULL`.

## Leer una cantidad de datos desconocida: el búfer con duplicación

Un **búfer** (*buffer*) es una zona de memoria que recibe datos mientras se procesan. Para leer un archivo cuyo tamaño se ignora, hay que agrandarlo a medida que avanza la lectura. Dos estrategias se enfrentan, y la diferencia de tiempo es enorme (véase el capítulo sobre [la complejidad y la notación Big-O](/?c=fondamentaux&s=algorithmes&p=complexite-et-notation-big-o) para la notación `O(n)`, `O(n²)` usada a continuación):

| | Agrandar en cada línea leída | Duplicar cuando el búfer está lleno |
|---|---|---|
| Principio | `realloc()` de una línea más en cada vuelta | `realloc()` del **doble** de la capacidad, solo cuando se alcanza |
| Bytes copiados en total (n = tamaño del archivo) | 1 + 2 + 3 + … + n, es decir, unos n²/2: **cuadrático**, `O(n²)` | 1 + 2 + 4 + … + n, es decir, menos de 2n: **lineal**, `O(n)` |
| Medido en un archivo de 2,8 MB | 51 s | 0,06 s |

Se dice que la duplicación es **O(n) amortizado**: un agrandamiento aislado es caro, pero es poco frecuente, y su coste repartido entre todos los bytes leídos se mantiene constante por byte.

```c
#include <stdint.h>                          // SIZE_MAX: el mayor valor de un size_t
#include <stdio.h>
#include <stdlib.h>

// Lee todo el flujo f; devuelve un texto terminado en '\0' (a liberar con free), NULL si falla
char *leer_todo(FILE *f)
{
    size_t capacidad = 4096;                 // bytes reservados
    size_t tamano = 0;                       // bytes ya leídos
    char *bufer = malloc(capacidad);
    if (!bufer)
        return NULL;
    for (;;) {
        if (tamano + 1 == capacidad) {       // lleno (1 byte reservado para el '\0'): duplicar
            if (capacidad > SIZE_MAX / 2) {  // capacidad * 2 desbordaría un size_t
                free(bufer);
                return NULL;
            }
            char *nuevo = realloc(bufer, capacidad * 2);
            if (!nuevo) {                    // fallo: el bloque antiguo queda por liberar
                free(bufer);
                return NULL;
            }
            bufer = nuevo;
            capacidad *= 2;
        }
        // fread lee hasta N bytes del flujo y devuelve cuántos ha leído realmente
        size_t leidos = fread(bufer + tamano, 1, capacidad - tamano - 1, f);
        if (leidos == 0)
            break;                           // fin del archivo o error de lectura
        tamano += leidos;
    }
    if (ferror(f)) {                         // ferror: verdadero si la lectura ha fallado
        free(bufer);
        return NULL;
    }
    bufer[tamano] = '\0';
    return bufer;
}
```

Para leer línea a línea en lugar de por bloques, véase la [lectura de archivos](/?c=langages-de-programmation&s=c&p=lecture-de-fichiers).

### Tres trampas de rendimiento y de lectura de memoria

| Trampa | Por qué | Corrección |
|---|---|---|
| `realloc()` no pone a cero la zona nueva | Los bytes añadidos contienen restos del uso anterior de esa memoria, no ceros (como `malloc()`) | `memset(nuevo + tamano_antiguo, 0, añadido)` justo después de un `realloc()` correcto, o no leer nunca esos bytes antes de haberlos escrito |
| `strlen()` en la condición de un bucle | `strlen()` cuenta los caracteres recorriendo el texto hasta el `'\0'`: llamada en cada vuelta, hace n vueltas de n comparaciones, un `O(n²)` oculto | Calcular la longitud **una sola vez** antes del bucle |
| Copiar «como máximo n caracteres» recorriendo todo el texto | Un `strndup` que empieza por `strlen(s)` lee 2 MB para copiar solo 10; repetido en cada línea, vuelve a ser cuadrático | `strnlen(s, n)` (POSIX, la norma de los sistemas tipo Unix) se detiene tras `n` bytes |

```c
// Trampa: strlen() relee todo el texto en cada vuelta
for (size_t i = 0; i < strlen(s); i++)
    procesar(s[i]);

// Correcto: longitud calculada una sola vez
size_t longitud = strlen(s);
for (size_t i = 0; i < longitud; i++)
    procesar(s[i]);

// Copia de como máximo n caracteres, sin leer el resto del texto
char *dup_acotada(const char *s, size_t n)
{
    size_t len = strnlen(s, n);              // se detiene tras n bytes, incluso sin '\0'
    char *copia = malloc(len + 1);
    if (!copia)
        return NULL;
    memcpy(copia, s, len);
    copia[len] = '\0';
    return copia;
}
```

> **Medir en lugar de adivinar:** para saber si un código es cuadrático, duplique el tamaño de la entrada. Si el tiempo se multiplica por 2, es lineal; si se multiplica por 4, es cuadrático. Haga esta medición con la versión compilada normalmente con las optimizaciones del compilador (la opción `-O2`), nunca con un ejecutable instrumentado por una herramienta de detección de errores de memoria, que modifica los tiempos.

## Liberar memoria: `free()`

Cada `malloc()`/`calloc()`/`realloc()` que se ejecute correctamente debe corresponder exactamente a un `free()`, cuando el bloque ya no sea útil:

```c
int *p = malloc(sizeof(int));
*p = 42;
free(p);
// p sigue conteniendo la antigua dirección (puntero colgante): ya no debe utilizarse
p = NULL; // buena práctica: evita un uso accidental tras la liberación
```

## Un arreglo de cadenas: terminarlo antes de rellenarlo

Un arreglo de cadenas (`char **`) es un arreglo de punteros, cada uno apuntando a una cadena asignada con `malloc`. Por convención, termina con un puntero `NULL`, como el arreglo `argv` de [`main`](/?c=langages&s=c&p=argc-et-argv): una función `free_array` lo libera recorriendo las celdas **hasta el primer `NULL`**. El ejemplo siguiente divide un texto en palabras (como la función `split` de un ejercicio clásico):

```c
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

void	set_fail_at(long k);

/* Libera un arreglo de cadenas terminado en NULL: cada cadena, luego el arreglo. */
static void	free_array(char **tab)
{
	if (!tab)
		return ;
	for (size_t i = 0; tab[i]; i++)
		free(tab[i]);
	free(tab);
}

/* Número de palabras (secuencias de caracteres distintos del espacio) de s. */
static size_t	count_words(const char *s)
{
	size_t	n = 0;

	while (*s)
	{
		while (*s == ' ')
			s++;
		if (*s)
			n++;
		while (*s && *s != ' ')
			s++;
	}
	return (n);
}

/* Copia la siguiente palabra de *s en un bloque nuevo y avanza *s tras ella. */
static char	*copy_word(const char **s)
{
	size_t	len;
	char	*word;

	while (**s == ' ')
		(*s)++;
	len = strcspn(*s, " ");
	word = malloc(len + 1);
	if (!word)
		return (NULL);
	memcpy(word, *s, len);
	word[len] = '\0';
	*s += len;
	return (word);
}

char	**split_words(const char *s)
{
	size_t	n = count_words(s);
#ifdef FIXED
	char	**tab = calloc(n + 1, sizeof *tab);     /* todas las celdas a NULL */
#else
	char	**tab = malloc((n + 1) * sizeof *tab);  /* celdas sin inicializar */
#endif

	if (!tab)
		return (NULL);
	for (size_t i = 0; i < n; i++)
	{
		char	*word = copy_word(&s);

		if (!word)
		{
			free_array(tab);                        /* recorre hasta el primer NULL */
			return (NULL);
		}
		tab[i] = word;                              /* la celda i solo se escribe aquí */
	}
#ifndef FIXED
	tab[n] = NULL;                                  /* terminador puesto solo al final */
#endif
	return (tab);
}

int	main(void)
{
	char	**tab;
	long	k;

	setvbuf(stdout, NULL, _IONBF, 0);
	for (k = 1; k <= 10; k++)
	{
		set_fail_at(k);
		tab = split_words("uno dos tres");
		if (tab)
			break ;
		printf("k=%ld: fallo gestionado\n", k);
	}
	set_fail_at(-1);
	printf("k=%ld: %s %s %s\n", k, tab[0], tab[1], tab[2]);
	free_array(tab);
	return (0);
}
```

El defecto está en `split_words`. `malloc` no pone nada a cero: las celdas del arreglo contienen lo que contenía la memoria antes. Cuando falla la copia de una palabra, la celda `tab[i]` aún no se ha escrito (`tab[i] = word` viene después de la comprobación), y `free_array`, que se detiene en el primer `NULL`, **lee esta celda sin inicializar**: si no vale `NULL` por casualidad, `free` recibe una dirección al azar.

Para ejecutar este camino de fallo, se hace fallar la asignación número k con `--wrap` (véase [Sanitizers y pruebas de asignación](/?c=qualite-performance-et-outils&s=qualite-et-architecture-du-code&p=sanitizers-et-tests-d-allocation#inyectar-fallos-de-asignacion)). Aquí también se redirige `calloc`, porque la corrección lo usa:

```c
#include <stdlib.h>

void	*__real_malloc(size_t size);
void	*__real_calloc(size_t n, size_t size);

static long	g_calls;                            /* llamadas a malloc/calloc desde el inicio */
static long	g_fail_at = -1;                     /* llamada que debe fallar (-1: ninguna) */

void	set_fail_at(long k)
{
	g_calls = 0;
	g_fail_at = k;
}

void	*__wrap_malloc(size_t size)
{
	if (++g_calls == g_fail_at)
		return (NULL);
	return (__real_malloc(size));
}

void	*__wrap_calloc(size_t n, size_t size)
{
	if (++g_calls == g_fail_at)
		return (NULL);
	return (__real_calloc(n, size));
}
```

```bash
W="-Wl,--wrap=malloc -Wl,--wrap=calloc"   # variable: las dos opciones de redirección
# versión defectuosa, con y sin ASan
gcc -g -fsanitize=address $W split.c wrap.c -o split_asan
gcc -g $W split.c wrap.c -o split_plain
# versión corregida
gcc -g -fsanitize=address $W -DFIXED split.c wrap.c -o fixed_asan
valgrind -q ./split_plain
```

Medido (`gcc` 12.4):

| Ejecución | Versión defectuosa | Versión corregida (`-DFIXED`) |
|---|---|---|
| Sin herramienta | **ningún síntoma**: de `k=1` a `k=4: fallo gestionado`, luego `k=5: uno dos tres`, código 0 | idéntico |
| ASan | `k=1: fallo gestionado`, luego `ERROR: AddressSanitizer: SEGV on unknown address`: `free_array` (línea 13), llamada por `split_words` (línea 69), lee una dirección alta | de `k=1` a `k=4: fallo gestionado`, `k=5: uno dos tres`, código 0 |
| valgrind | `Conditional jump or move depends on uninitialised value(s)` en `free_array` (línea 12) | ningún informe |

Sin herramienta, la versión defectuosa parece correcta: el montón es nuevo, y por tanto vale cero aquí, y la lectura sin inicializar cae en `NULL` por suerte. En un montón donde ya se ha usado memoria, la celda contiene una dirección antigua. ASan rellena la memoria nueva con un patrón distinto de cero, lo que convierte la suerte en un fallo reproducible.

Dos correcciones, ninguna relacionada con la cantidad de memoria:

| Corrección | Principio | Medido |
|---|---|---|
| `calloc((n + 1), sizeof *tab)` en lugar de `malloc` | Todas las celdas valen `NULL` al principio: `free_array` se detiene en la primera celda sin rellenar | Código 0 bajo ASan, ningún informe bajo valgrind |
| Escribir la celda antes de comprobarla: `tab[i] = copy_word(&s); if (!tab[i]) ...` | La celda del fallo vale `NULL` (el resultado de `malloc`), las anteriores son cadenas válidas | Mismo banco: ningún informe bajo ASan, valgrind y sin herramienta |

El principio general: **en todo momento, toda celda que la limpieza pueda leer debe ser o una cadena válida o `NULL`**. Otra forma de lograrlo es no usar centinela y pasar a la limpieza el número de celdas ya rellenas (`free_n(tab, i)`), al precio de un parámetro más.

> **Trampa:** poner el terminador `tab[n] = NULL` solo **después** del bucle de relleno: protege el recorrido de un arreglo completo, no el de uno interrumpido.
>
> **Trampa:** olvidar el `+ 1` de la celda del `NULL` final (`malloc(n * sizeof *tab)`): el terminador se escribe una celda después del final del bloque, un [desbordamiento de búfer](/?c=langages&s=c&p=memoire#los-cuatro-errores-de-memoria-clasicos).
>
> **Buena práctica:** asignar un arreglo de punteros con `calloc`, para que un arreglo interrumpido pueda liberarse sin caso particular.

## Muchos objetos pequeños: la asignación en arena

Llamar a `malloc()` para cada uno de millones de objetos pequeños sale caro: cada llamada lleva tiempo, y los objetos acaban dispersos en memoria. Una **arena** guarda todos esos objetos **seguidos en un único array grande**, que crece duplicándose con `realloc()`, y cada objeto se designa por su **posición** en ese array.

```c
#include <stdlib.h>
#include <string.h>

typedef struct {
    int    *datos;                           // un único array grande para todo
    size_t  tamano;                          // casillas usadas
    size_t  capacidad;                       // casillas reservadas
} t_arena;

// Guarda n enteros seguidos en la arena; devuelve su posición, o (size_t)-1 si falla
size_t arena_agregar(t_arena *a, const int *valores, size_t n)
{
    size_t capacidad = a->capacidad ? a->capacidad : 1024;
    while (a->tamano + n > capacidad)
        capacidad *= 2;                      // duplicar: pocos realloc en total
    if (capacidad != a->capacidad) {
        int *nuevo = realloc(a->datos, capacidad * sizeof(int));
        if (!nuevo)
            return (size_t)-1;               // fallo: la arena queda intacta
        a->datos = nuevo;
        a->capacidad = capacidad;
    }
    memcpy(a->datos + a->tamano, valores, n * sizeof(int));
    a->tamano += n;
    return a->tamano - n;                    // una posición, no un puntero
}
```

La función [`memcpy()`](#copiar-y-rellenar-bytes-memcpy-y-memset) copia los `n` enteros de un solo bloque en la arena.

| | Un `malloc()` por objeto | Arena |
|---|---|---|
| Número de asignaciones | Una por objeto | Un puñado (el array duplica su tamaño) |
| Ubicación en memoria | Dispersa | Contigua: el procesador lee los objetos vecinos de una vez |
| Liberación | Un `free()` por objeto | Un solo `free()` para todo |
| Eliminar un objeto | `free()` | Deja un hueco: hay que **compactar** uno mismo (desplazarlo todo) |

> **Trampa:** se guarda una **posición** y no un puntero, porque `realloc()` puede mover todo el array a otro lugar de la memoria: un puntero hacia la ubicación antigua dejaría de ser válido (ver [Cambiar el tamaño de un bloque](#cambiar-el-tamano-de-un-bloque-realloc)), mientras que una posición sigue siendo correcta.

## Los cuatro errores de memoria clásicos

| Error | Causa | Consecuencia |
|---|---|---|
| **Fuga de memoria** (*memory leak*) | Un bloque reservado con `malloc` nunca se libera con `free()` | La memoria utilizada por el programa aumenta sin volver a bajar nunca |
| **Use-after-free** | El programa desreferencia un puntero después de su `free()` | Comportamiento indefinido: datos corruptos, fallo del sistema o, peor aún, que "funcione" silenciosamente |
| **Double free** | `free()` se llama dos veces sobre el mismo puntero | Corrupción del gestor de memoria, fallo a menudo diferido y difícil de rastrear |
| **Desbordamiento de búfer** (*buffer overflow*) | Escritura más allá del tamaño realmente asignado de un búfer | Corrupción de memoria adyacente, y una puerta abierta a la ejecución de código arbitrario (véase más abajo) |

```c
int *p = malloc(sizeof(int));
free(p);
free(p); // double free: comportamiento indefinido
```

> **Nota:** estos errores no siempre provocan un fallo inmediato y visible: es justamente lo que los hace difíciles de detectar. Una herramienta como [**Valgrind**](https://valgrind.org) (`valgrind ./mi_programa`) ejecuta el programa e informa con precisión de las fugas de memoria y los accesos no válidos, indicando la línea de código responsable. Los sanitizers de compilación (`-fsanitize=address`) hacen lo mismo: véase [Sanitizers y pruebas de asignación](/?c=qualite-performance-et-outils&s=qualite-et-architecture-du-code&p=sanitizers-et-tests-d-allocation).

## El desbordamiento de búfer (*buffer overflow*), un error con consecuencias de seguridad

A diferencia de los tres errores anteriores (que corrompen la memoria del propio programa, sin intención externa), un desbordamiento de búfer suele ser **el resultado de una entrada controlada por un atacante**: lo que históricamente lo convierte en una de las vulnerabilidades de seguridad más explotadas en C/[C++](/?c=langages-de-programmation&s=cpp&p=cpp).

```c
char buffer[16];
strcpy(buffer, entrada_usuario); // NINGUNA comprobación del tamaño de entrada_usuario
```

Si `entrada_usuario` supera los 16 bytes, `strcpy()` sigue escribiendo más allá de los límites de `buffer`, en la memoria que sigue inmediatamente en la pila, que puede contener otras variables locales, o la **dirección de retorno** de la función actual (el lugar donde el programa debe reanudar su ejecución después del `return`). Un atacante que controle con precisión el contenido escrito puede, en el peor de los casos, reemplazar esa dirección de retorno por la dirección de su elección, desviando el flujo de ejecución del programa hacia código bajo su control (*stack smashing*).

> **Nota:** es el mismo principio que una [inyección SQL](/?c=langages-de-programmation&s=php&p=securite) o una [inyección de comandos Bash](/?c=shells&s=bash&p=variables): una entrada no controlada que modifica la **estructura** de lo que se va a ejecutar, en lugar de seguir siendo un dato pasivo.

### Protegerse

```c
strcpy(buffer, entrada);                      // peligroso: sin límite alguno
strncpy(buffer, entrada, sizeof(buffer) - 1); // acotado al tamaño real del búfer
// strncpy no garantiza la terminación si la fuente es demasiado larga
buffer[sizeof(buffer) - 1] = '\0';

// lectura acotada desde la propia entrada, en vez de corregir después
fgets(buffer, sizeof(buffer), stdin);
```

| Función arriesgada | Alternativa acotada |
|---|---|
| `strcpy()` | `strncpy()` (cuidado con la terminación, véase más arriba) |
| `strcat()` | `strncat()` |
| `sprintf()` | `snprintf()` (trunca en lugar de desbordar) |
| `gets()` | `fgets()` (`gets()` fue además eliminada del estándar C desde [C11](https://en.wikipedia.org/wiki/C11_(C_standard_revision)), precisamente por esta razón) |

> **Nota:** acotar el tamaño solo resuelve la mitad del problema: también hay que comprobar que el dato truncado siga siendo coherente para el resto del programa (un nombre de archivo cortado a mitad de camino por `strncpy` sigue siendo un nombre de archivo sintácticamente válido, solo que incorrecto). El buen reflejo sigue siendo conocer siempre, en cada escritura, el tamaño real del búfer de destino; nunca suponer que una entrada respetará un tamaño esperado sin comprobarlo.

### La familia BSD `strlcpy`/`strlcat`

De origen BSD (no es estándar C, pero está disponible en macOS/\*BSD, y es fácil de reimplementar uno mismo, como hace la biblioteca `libft` con `ft_strlcpy`/`ft_strlcat`), estas funciones corrigen el punto débil de `strncpy`/`strcat`: detectar un truncamiento.

```c
// SIEMPRE termina en '\0', a diferencia de strncpy
size_t necesario = strlcpy(buffer, entrada, sizeof(buffer));

if (necesario >= sizeof(buffer))
{
    // entrada fue truncada: necesario es el tamaño que habría tenido la copia completa
}
```

`strlcpy()`/`strlcat()` siempre devuelven el tamaño que tendría la cadena fuente (o concatenada) si el búfer hubiera sido lo bastante grande, nunca el número de bytes realmente escritos: comparar ese valor con `sizeof(buffer)` detecta un truncamiento, algo que `strncpy()`/`strcat()` no permiten hacer directamente.

## `sizeof`

`sizeof` no es una función, sino un operador evaluado en tiempo de compilación: devuelve el tamaño en bytes de un tipo o de una variable, indispensable para calcular correctamente el tamaño que hay que asignar:

```c
sizeof(int);       // generalmente 4
sizeof(char);      // siempre 1, por definición del estándar C
sizeof(int) * 10;  // tamaño necesario para 10 enteros -> se pasa a malloc()
```

Véase también [Los punteros](/?c=langages-de-programmation&s=c&p=pointeurs), cuya comprensión es un requisito previo para este capítulo.

## Copiar y rellenar bytes: `memcpy()` y `memset()`

Estas dos funciones de `<string.h>` trabajan sobre **bytes en bruto**, sin conocer el tipo de los datos:

```c
#include <stdint.h>
#include <stdio.h>
#include <string.h>

int main(void)
{
    int tab[5];
    memset(tab, 0, sizeof tab);              // pone los 20 bytes a 0: 5 enteros a 0
    int copia[5];
    memcpy(copia, tab, sizeof tab);          // copia los 20 bytes de tab en copia
    memset(tab, 1, sizeof tab);              // trampa: cada BYTE vale 1
    printf("%d\n", tab[0]);                  // 16843009 (0x01010101), no 1

    float f = 1.0f;
    uint32_t bits;
    memcpy(&bits, &f, sizeof bits);          // lee los 4 bytes del float tal cual
    printf("%08X\n", bits);                  // 3F800000: la codificación de 1.0 en memoria
    return 0;
}
```

| Función | Papel | Trampa |
|---|---|---|
| `memset(p, v, n)` | Pone cada uno de los n bytes al valor `v` | `v` rellena **bytes**, no enteros: solo 0 (y -1) dan el mismo valor en un `int` |
| `memcpy(dst, src, n)` | Copia n bytes de `src` a `dst` | Zonas que se solapan: comportamiento indefinido, usar `memmove()` |

El último uso, leer los bits de un `float` como un entero (*type punning*), tiene una versión tentadora pero **prohibida**: `*(uint32_t *)&f`. Acceder a un objeto mediante un puntero de otro tipo viola la regla de **aliasing estricto** de C (comportamiento indefinido, que el optimizador puede aprovechar). `memcpy()` es la forma segura, y el compilador la sustituye por un simple movimiento de 4 bytes.

## Las trampas

| Trampa | Consecuencia | Qué hacer |
|---|---|---|
| Fuga de memoria (nunca se llama a `free`) | La memoria ocupada no hace más que subir | Un `free` por asignación |
| *Use-after-free*, doble `free` | Comportamiento indefinido | Poner el puntero a `NULL` después de `free` |
| Desbordamiento de búfer | Memoria vecina sobrescrita, fallo de seguridad | Funciones acotadas |
| VLA demasiado grande | Desbordamiento de pila, sin ningún fallo detectable (a diferencia de `malloc`) | `malloc` para un tamaño grande |
| Confundir `T (*)[n]` (VLA como parámetro) con `T **` | Error de compilación | Mantener el mismo tipo en ambos lados |
| Agrandar un búfer de un elemento en un elemento | Tiempo cuadrático | Duplicar la capacidad |
| `strlen()` en la condición de un bucle | Tiempo cuadrático | Calcularla antes |
| Leer bytes de `realloc()` nunca escritos | Valores residuales | `memset` sobre la zona nueva |
| Limpiar un arreglo de cadenas interrumpido con celdas sin inicializar | `free` de una dirección al azar | `calloc` |
| Escribir en un texto literal (`s[0] = 'x'`) | `Segmentation fault` | `const char *`, o un array |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| Comprobar siempre que `malloc`/`realloc` no ha devuelto `NULL` | Pueden fallar |
| Poner un puntero a `NULL` justo después de su `free()` | Impide una reutilización accidental |
| Preferir `fgets`/`strncpy`/`snprintf` a `gets`/`strcpy`/`sprintf` | Las primeras están acotadas |
| Usar `strlcpy`/`strlcat` | Su valor de retorno revela un truncamiento |
| Asignar un arreglo de punteros con `calloc` | Si se interrumpe, sigue pudiendo liberarse |

## Lo que hay que recordar

| Tema | Qué saber |
|---|---|
| Responsabilidad | El desarrollador gestiona solo la memoria dinámica (montón) |
| Asignar y liberar | `malloc`/`calloc`/`realloc`, luego `free`; `sizeof` para el tamaño |
| Pila | Variables locales, VLA incluidos: gestionada automáticamente |
| VLA (`int tab[n]`) | Tamaño elegido en la ejecución, sin `free()` |
| Zonas | Código, solo lectura, `data`, `bss`, montón, pila, cada una con sus permisos |
| Copiar y rellenar | `memcpy` y `memset`, sobre bytes |
| Muchos objetos pequeños | Una arena |
| Detectar los errores | Valgrind, `-fsanitize=address` |
