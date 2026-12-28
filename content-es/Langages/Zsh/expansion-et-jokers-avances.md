---
order: 3
---

# Expansión y comodines avanzados

El [globbing](/?c=langages&s=bash&p=expansion-et-jokers) es la sustitución por parte del shell de un patrón como `*.txt` por los nombres de archivo que le corresponden. Los patrones básicos (`*`, `?`, `[abc]`) se escriben en zsh como en [Bash](/?c=langages&s=bash&p=bash). Zsh va más lejos, con patrones que filtran por tipo, fecha o tamaño.

## Activar el globbing extendido

```bash
setopt EXTENDED_GLOB   # activa los operadores de patrón adicionales, entre ellos ^
```

Una **opción** es un ajuste del shell que `setopt` activa (ver [El sistema de opciones](/?c=langages&s=zsh&p=options-du-shell)). Esta no es necesaria para todo este capítulo:

| Patrón | ¿Requiere `EXTENDED_GLOB`? |
|---|---|
| `**/` (subcarpetas) | No |
| Calificadores entre paréntesis, `*(.)` | No |
| Negación `^` | Sí |

Sin la opción, `^` es un carácter ordinario: `ls ^*.txt` busca nombres que contengan un `^` de verdad.

## `**/`: búsqueda recursiva en subcarpetas

Una búsqueda **recursiva** baja a las subcarpetas, luego a sus subcarpetas, y así sucesivamente.

```bash
ls **/*.txt
# todos los archivos .txt, en la carpeta actual y a cualquier profundidad
```

En [Bash](/?c=langages&s=bash&p=bash), primero hay que activar la opción con `shopt -s globstar`; sin ella, `**` se comporta allí como `*`.

## Negación: excluir un patrón

```bash
setopt EXTENDED_GLOB
ls ^*.txt   # todo lo que no termina en .txt
ls *.^txt   # los nombres con un punto cuyo final no es txt
```

| Nombre presente | `^*.txt` | `*.^txt` |
|---|---|---|
| `notas.md` | incluido | incluido |
| `Makefile` (sin punto) | incluido | ignorado |
| `a.txt` | ignorado | ignorado |

En [Bash](/?c=langages&s=bash&p=bash), el equivalente de `^*.txt` es `!(*.txt)`, después de `shopt -s extglob`.

## Los calificadores de glob: filtrar por tipo o metadato

Entre paréntesis después de un patrón, un **calificador** filtra los resultados sin pasar por un comando separado como [`find`](/?c=langages&s=bash&p=permissions-et-fichiers). Un **archivo regular** es un archivo ordinario (ni carpeta ni enlace); un **enlace simbólico** es un acceso directo que apunta a otra ruta.

```bash
ls *(.)           # solo los archivos regulares
ls -d *(/)        # solo las carpetas (-d: su nombre, no su contenido)
ls *(*)           # solo los archivos regulares ejecutables (programas)
ls *(.om[1])      # el archivo regular modificado más recientemente
ls *.log(.m+7)    # archivos .log modificados hace más de 7 días
ls *.log(.Lk+100) # archivos .log de más de 100 kilobytes
```

| Calificador | Filtra por... |
|---|---|
| `.` | Solo archivos regulares |
| `/` | Solo carpetas |
| `*` | Archivos regulares ejecutables |
| `@` | Enlaces simbólicos |
| `m-N` / `m+N` | Modificado hace menos de / más de N días |
| `L-N` / `L+N` | Tamaño inferior / superior a N bytes (`Lk`: en kilobytes) |
| `om[N]` | Ordena del más reciente al más antiguo, toma el N-ésimo |
| `D` | Incluye los archivos ocultos |
| `N` | Sin resultados: el patrón desaparece, sin error |

Estos calificadores sustituyen a `find` en los casos simples: `find . -type f -mtime -7` se escribe `**/*(.m-7)`. Diferencia: `find` recorre también los archivos ocultos, el patrón requiere además `D`, `**/*(.Dm-7)`. Ver la [documentación oficial de los patrones](https://zsh.sourceforge.io/Doc/Release/Expansion.html).

## Los archivos ocultos: `*` los deja de lado

Como en [Bash](/?c=langages&s=bash&p=expansion-et-jokers), `*` nunca corresponde a un nombre que empieza por un punto (archivo oculto).

| Escritura, para una carpeta `d` que contiene `.gitconfig` y `notas` | Nombres obtenidos |
|---|---|
| `d/*` | `d/notas` |
| `d/.*` | `d/.gitconfig` |
| `d/*(D)` | `d/.gitconfig` y `d/notas` |
| `d/*` después de `setopt GLOB_DOTS` (opción válida para todos los patrones) | `d/.gitconfig` y `d/notas` |

Ningún patrón de zsh designa `.` (la propia carpeta) ni `..` (la carpeta padre).

## Cuando ningún archivo corresponde

Zsh señala un error en lugar de transmitir el patrón tal cual, como hace [Bash](/?c=langages&s=bash&p=bash).

```bash
echo *.zzz      # zsh: no matches found: *.zzz (echo no se lanza)
echo *.zzz(N)   # muestra una línea vacía: el patrón ha desaparecido
```

En un [script](/?c=langages&s=bash&p=scripts-et-shebang) zsh, el error puede detener toda la ejecución: es lo que ocurre con `echo` o un bucle `for` sobre ese patrón. Con un programa separado como `ls`, solo falla esa línea y el script continúa.

## Combinar globbing extendido y comillas

Como en [Bash](/?c=langages&s=bash&p=bash), rodear un patrón con comillas desactiva su interpretación (ver [Las variables](/?c=langages&s=bash&p=variables) para la lógica de comillas simples/dobles):

```bash
echo *(.)    # lista real de los archivos regulares
echo "*(.)"  # muestra literalmente *(.)
```

## Las trampas

| Trampa | Consecuencia |
|---|---|
| Usar `^` sin `setopt EXTENDED_GLOB` | Se lee como un carácter ordinario: el patrón no encuentra lo que se espera |
| Confundir `m` (fecha) y `L` (tamaño) | `*.log(.Lm-7)` filtra los archivos de menos de 7 megabytes, no de menos de 7 días |
| Contar con `*` para los archivos ocultos | Quedan de lado, sin mensaje |
| Un patrón sin ningún resultado en un script | Error: el comando no se lanza, y el script puede detenerse |

## Buenas prácticas

| Buena práctica | Por qué |
|---|---|
| Usar un calificador (`*(.m-7)`) en lugar de un `find` para un filtro simple | No hay que lanzar ningún comando externo |
| Escribir `setopt EXTENDED_GLOB` antes de todo patrón con `^` | El patrón ya no depende del ajuste del usuario |
| Añadir `N` cuando «ningún archivo» es un caso normal | El script continúa; prever entonces una lista vacía |

## Lo que hay que recordar

| Noción | Para recordar |
|---|---|
| Globbing básico | Mismos patrones que en [Bash](/?c=langages&s=bash&p=bash), pero un patrón sin resultado es un error |
| `**/*.ext` | Búsqueda recursiva, sin opción que activar |
| `^patrón` | Negación, con `EXTENDED_GLOB` |
| `(.)`, `(/)`, `(*)`, `(m-N)` | Calificadores: filtrar por tipo, permiso de ejecución, fecha |
| `*` y los archivos ocultos | Ignorados, salvo con `(D)` o `GLOB_DOTS` |
