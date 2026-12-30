---
order: 24
---

# La lectura formateada: `scanf` y `sscanf`

El capítulo sobre las [funciones variádicas](/?c=langages&s=c&p=fonctions-variadiques) cubre `printf`: convertir valores tipados en una cadena de caracteres formateada. `scanf` (y su variante `sscanf`) realiza la operación **inversa**: extraer valores tipados a partir de una cadena, siguiendo un formato dado.

## `sscanf`: extraer valores de una cadena

```c
#include <stdio.h>

int dia, mes, anio;
int leidos = sscanf("25/12/2026", "%d/%d/%d", &dia, &mes, &anio);

// leidos vale 3: dia=25, mes=12, anio=2026
```

`sscanf` lee la cadena fuente comparándola con el formato dado: cada `%d`/`%s`/`%f`... consume la parte correspondiente de la cadena y escribe el valor convertido en la dirección proporcionada (de ahí el `&` delante de cada variable, como para todo puntero de salida en C). Los caracteres del formato que **no** son un especificador (la `/` aquí) deben aparecer **tal cual** en la cadena fuente para que el parsing continúe.

| Especificador | Tipo esperado | Ejemplo de cadena fuente |
|---|---|---|
| `%d` | `int` | `"42"` |
| `%f` | `float` | `"3.14"` |
| `%c` | `char` (un solo carácter) | `"a"` |
| `%s` | Cadena de caracteres (`char*`), se detiene en el primer espacio | `"hola"` |

## El valor de retorno: el número de campos realmente leídos

`sscanf` devuelve el **número de conversiones exitosas**, no un simple éxito/fracaso binario: una información indispensable, porque el parsing puede detenerse en plena mitad del formato sin provocar un error visible:

```c
int dia, mes, anio;
int leidos = sscanf("25-12", "%d/%d/%d", &dia, &mes, &anio);

// leidos vale 1: se lee dia=25 y luego la "/" esperada no corresponde con el "-":
// la lectura se detiene, mes y anio quedan SIN INICIALIZAR
```

> **Trampa:** ignorar el valor de retorno de `sscanf` y usar directamente las variables que se suponía debían llenarse. Si el formato no corresponde completamente a la cadena fuente, algunas variables **nunca se escriben**: leerlas después lee un valor no inicializado, un comportamiento indefinido que puede funcionar "por casualidad" en pruebas y fallar silenciosamente en otro lugar.
>
> **Buena práctica:** siempre comparar el valor de retorno de `sscanf` con el número de campos esperados antes de usar las variables llenadas, exactamente como se comprobaría el código de retorno de cualquier llamada al sistema (ver [Las llamadas al sistema y los descriptores de archivo](/?c=langages&s=c&p=appels-systeme-et-descripteurs)).

## `fscanf`: leer un archivo según un formato

`fscanf` hace el mismo trabajo que `sscanf`, pero lee los caracteres de un **archivo** abierto. Su primer argumento es un `FILE *`, obtenido con `fopen` (véase [la lectura de archivos](/?c=langages&s=c&p=lecture-de-fichiers)). Tomemos este archivo `existencias.txt`, cuya tercera línea es errónea.

```text
manzana 3
pera 12
kiwi mucho
higo 5
```

El programa lee un nombre y luego una cantidad, mientras las **dos** conversiones tengan éxito.

```c
#include <stdio.h>                        // fopen, fscanf, printf, fclose

int main(void)
{
    FILE *f = fopen("existencias.txt", "r"); // "r" : apertura en lectura
    char nombre[16];                         // 15 caracteres como máximo, y el '\0'
    int cantidad;
    int leidos;                           // número de conversiones exitosas

    if (!f)                               // apertura imposible
        return 1;
    while ((leidos = fscanf(f, "%15s %d", nombre, &cantidad)) == 2)
        printf("%s : %d\n", nombre, cantidad);
    printf("parada: leidos=%d nombre=%s cantidad=%d\n", leidos, nombre, cantidad);
    leidos = fscanf(f, "%15s", nombre);   // la palabra rechazada sigue por leer
    printf("resto: %d %s\n", leidos, nombre);
    fclose(f);                            // cierra el archivo
    return 0;
}
```

La salida muestra lo que ocurre al detenerse.

```text
manzana : 3
pera : 12
parada: leidos=1 nombre=kiwi cantidad=12
resto: 1 mucho
```

En la línea errónea, `nombre` se rellena pero `cantidad` **no se toca**: conserva el `12` de la pera. La palabra `mucho`, no convertida, queda en el archivo para la lectura siguiente.

| Valor devuelto | Significado |
|---|---|
| `2` (aquí) | Las dos conversiones han tenido éxito |
| `1` | Solo la primera ha tenido éxito |
| `0` | Ninguna: el texto no corresponde al formato |
| `EOF` (constante negativa) | Fin del archivo (o error de lectura) antes de cualquier conversión |

`%s` y `%d` saltan los espacios **y los saltos de línea**: `fscanf` no ve las líneas. Para un archivo organizado por líneas, leer una línea con `fgets` y analizarla después con `sscanf` aísla los errores.

## `%s` sin límite: un riesgo de desbordamiento de búfer

A diferencia de `%d`/`%f`, que siempre escriben un tamaño fijo, `%s` copia una cadena de **longitud variable** en el búfer proporcionado, sin verificar nunca su tamaño:

```c
char nombre[16];
// si entrada_usuario tiene más de 15 caracteres: desbordamiento de búfer
sscanf(entrada_usuario, "%s", nombre);
```

> **Trampa:** la misma clase de vulnerabilidad ya encontrada con las cadenas de formato de `printf` (ver el capítulo sobre las [funciones variádicas](/?c=langages&s=c&p=fonctions-variadiques)): una entrada no controlada que supera el tamaño del búfer escribe fuera de la memoria que se le ha asignado.
>
> **Buena práctica:** siempre limitar `%s` con un ancho máximo explícito, `%15s` para un búfer de 16 bytes (15 caracteres + el `\0` final), nunca un `%s` desnudo sobre una entrada cuyo tamaño no está garantizado.

## Reimplementar `sscanf`: un ejercicio clásico

Escribir su propia versión simplificada de `sscanf` (a menudo llamada `ft_sscanf` en los ejercicios que lo piden) es un ejercicio habitual para entender este mecanismo desde dentro: la función debe ser ella misma [variádica](/?c=langages&s=c&p=fonctions-variadiques) (recibe un número variable de punteros de salida, guiada como `printf` por los `%` de la cadena de formato), y recorrer simultáneamente la cadena fuente y la cadena de formato carácter por carácter, avanzando en una sola de ellas cuando un especificador del formato le corresponde.

## Las trampas

| Trampa | Consecuencia | Qué hacer |
|---|---|---|
| Usar una variable sin comprobar que se ha rellenado | Valor no inicializado u obsoleto | Comprobar el valor de retorno |
| `%s` sin ancho sobre una entrada no controlada | Desbordamiento de búfer | Escribir `%15s` para 16 bytes |
| Iterar mientras `fscanf` sea distinto de `EOF` | Un texto no convertido sigue por leer: bucle sin fin con `%d` | Iterar mientras se alcance la cuenta esperada |
| Creer que `fscanf` respeta las líneas | Una línea incompleta toma palabras de la siguiente | `fgets` y luego `sscanf` |

## Buenas prácticas

| Práctica | Por qué |
|---|---|
| Comparar el valor de retorno con el número de campos esperados | Única prueba de que las variables están rellenadas |
| Limitar todo `%s` con un ancho máximo | El búfer no se desborda |

## Lo que hay que recordar

| Tema | Para saber |
|---|---|
| Principio | Extraer valores tipados según un formato, lo inverso de `printf` |
| `sscanf(source, format, ...)` | Lee de una cadena |
| `fscanf(f, format, ...)` | Lee de un archivo abierto |
| Valor de retorno | Número de campos realmente leídos, no un simple éxito o fracaso; `EOF` al final de la entrada |
| Cadena limitada | Un ancho explícito, `%15s` |
