---
order: 8
---

# Expansión y comodines (globbing)

Antes de ejecutar un comando, Bash sustituye ciertos patrones que contiene por su valor real: [variables](/?c=langages&s=bash&p=variables) (`$nombre`), pero también patrones de archivos (*globbing*) y expansiones de llaves. Entender este paso (invisible pero sistemático) explica por qué algunos comandos se comportan de forma diferente según las comillas usadas.

## El globbing: `*`, `?`, `[]`

```bash
ls *.txt             # todos los archivos que terminan en .txt
ls archivo?.txt      # archivo1.txt, archivoA.txt... ('?' = exactamente 1 carácter, cualquiera)
ls archivo[123].txt  # solo archivo1.txt, archivo2.txt o archivo3.txt
ls archivo[a-z].txt  # una sola letra minúscula en esa posición
```

| Patrón | Significa |
|---|---|
| `*` | Cualquier secuencia de caracteres (incluida la vacía) |
| `?` | Exactamente un carácter, cualquiera |
| `[abc]` | Un solo carácter entre `a`, `b` o `c` |
| `[a-z]` | Un solo carácter en ese rango |
| `[^abc]` | Un solo carácter que no sea ni `a`, `b`, ni `c` |

> **Nota:** esto **no** es una [regex](/?c=domain-specific-languages-dsl&p=regex): el globbing es más simple, propio de la interpretación de los nombres de archivo por el propio shell, incluso antes de que el comando se lance.

## Los archivos ocultos: `*` los deja fuera

Un [archivo oculto](/?c=langages&s=bash&p=commandes-de-base) tiene un nombre que empieza por un punto. El comodín `*` **nunca** coincide con un nombre así: hay que escribir el punto en el patrón.

```bash
mkdir d                      # crea una carpeta de prueba
touch d/.gitconfig d/notas   # crea en ella un archivo oculto y uno visible
echo d/*                     # d/notas : falta el archivo oculto
echo d/.*                    # d/.gitconfig : el punto está escrito en el patrón
```

Por tanto, un comando que recibe `carpeta/*` (copia, borrado, envío) olvida los archivos ocultos, sin error ni aviso.

`.` designa la propia carpeta y `..` su carpeta padre. `shopt` es el comando de Bash que activa (`-s`) o desactiva (`-u`) una opción de su comportamiento ([The Shopt Builtin](https://www.gnu.org/software/bash/manual/html_node/The-Shopt-Builtin.html)).

| Opción `shopt` | Efecto |
|---|---|
| `dotglob` | `*` también toma los archivos ocultos (nunca `.` ni `..`) |
| `globskipdots` activada (ajuste inicial) | `.*` nunca designa `.` ni `..` |
| `globskipdots` desactivada, o ausente (Bash más antiguo) | `.*` designa también `.` y `..` |

En este último caso, un comando que baja a las subcarpetas y recibe `.*` (`chmod -R`, que cambia los permisos de todo un contenido) actúa también sobre la carpeta padre.

## Atención: ¿qué pasa si ningún archivo coincide?

```bash
echo *.xyz
# si no existe ningún archivo .xyz, Bash muestra literalmente "*.xyz" (el patrón no se
# sustituye)
```

Es una fuente clásica de bugs: un script que supone que `*.xyz` siempre designa una lista de archivos reales puede recibir el texto plano `*.xyz` como único "nombre de archivo" si la carpeta no contiene nada de eso.

## La expansión de llaves (*brace expansion*)

Genera varias cadenas a partir de un único patrón, **antes** de cualquier búsqueda de archivos reales en el disco:

```bash
echo archivo{1,2,3}.txt
# archivo1.txt archivo2.txt archivo3.txt

mkdir -p proyecto/{src,tests,docs}
# crea las tres carpetas en un solo comando

echo {1..5}
# 1 2 3 4 5

echo {a..e}
# a b c d e
```

El texto pegado delante de las llaves se repite delante de cada elemento, y un elemento puede estar vacío. Así, un principio de ruta largo solo se escribe una vez.

```bash
LFS=/mnt/lfs                    # variable que contiene un principio de ruta
echo "$LFS"{,/boot,/usr/src}    # /mnt/lfs /mnt/lfs/boot /mnt/lfs/usr/src
```

El primer elemento, antes de la primera coma, está vacío: da `/mnt/lfs` solo. Las comillas rodean la variable, no las llaves: entre comillas, estas ya no se expanden.

> **Nota:** a diferencia del globbing, la expansión de llaves no depende de ningún archivo existente: `archivo{1,2,3}.txt` siempre genera estas tres cadenas, existan o no los archivos correspondientes.

## La expansión de la tilde (`~`)

La tilde designa la **carpeta personal** del usuario, la que contiene sus archivos. Su ruta está guardada también en la variable `HOME`.

```bash
cd ~            # equivalente a cd $HOME
cd ~/proyectos  # equivalente a cd $HOME/proyectos
```

## Impedir la expansión: las comillas

```bash
echo *.txt    # sustituido por la lista real de archivos .txt
echo "*.txt"  # muestra literalmente *.txt -> las comillas dobles desactivan el globbing
# mismo resultado, comillas simples aún más estrictas (también desactivan $variable)
echo '*.txt'
```

Ver también [Las variables](/?c=langages&s=bash&p=variables) para la distinción comillas simples/dobles respecto a la interpretación de `$variable`.

## La barra invertida `\`: un carácter de escape

Fuera de las comillas, la barra invertida `\` quita su significado especial al carácter que la sigue: `\*` designa un asterisco de verdad, `\ ` un espacio de verdad en un nombre de archivo. Bash consume entonces la propia barra invertida, que desaparece del comando ([Escape Character](https://www.gnu.org/software/bash/manual/html_node/Escape-Character.html)).

Es una trampa habitual con **Git Bash**, el Bash instalado en Windows con [Git for Windows](https://gitforwindows.org/): las rutas de Windows usan precisamente `\` como separador de carpetas.

```bash
# abre en VS Code una carpeta inexistente: Bash recibió C:Usersjuanproyecto
code C:\Users\juan\proyecto
# comillas dobles: las barras invertidas delante de una letra se conservan
code "C:\Users\juan\proyecto"
# comillas simples: todo se conserva tal cual
code 'C:\Users\juan\proyecto'
# barras normales: aceptadas por la mayoría de los programas de Windows
code C:/Users/juan/proyecto
```

El comando `code` abre el editor VS Code desde el terminal (ver [el editor de código](/?c=fondamentaux&s=bases-de-l-informatique&p=editeur-de-code-et-ide)).

| Escritura | Lo que recibe el programa |
|---|---|
| `C:\Users\juan\proyecto` (sin comillas) | `C:Usersjuanproyecto` |
| `"C:\Users\juan\proyecto"` | `C:\Users\juan\proyecto` |
| `'C:\Users\juan\proyecto'` | `C:\Users\juan\proyecto` |
| `"\\servidor\compartido"` (recurso de red) | `\servidor\compartido`: una barra invertida perdida |
| `'\\servidor\compartido'` | `\\servidor\compartido` |

Entre comillas dobles, la barra invertida conserva un significado especial delante de `\`, `$`, `` ` `` y `"` ([Double Quotes](https://www.gnu.org/software/bash/manual/html_node/Double-Quotes.html)): por eso la doble barra invertida de un recurso de red de Windows (`\\servidor`) pierde allí uno de sus dos caracteres.

> **Trampa:** pegar en Git Bash sin comillas una ruta copiada del explorador de Windows: el error no menciona las barras invertidas que faltan, solo una carpeta que no se encuentra o, peor, otra carpeta distinta de la prevista.
>
> **Buena práctica:** rodear una ruta de Windows con comillas simples, o sustituir sus `\` por `/`.

## `$HOME` sin comillas: un argumento de más

Un **argumento** es cada una de las palabras que recibe un comando. Bash divide por los espacios el valor de una variable escrita sin [comillas](/?c=langages&s=bash&p=variables): si `HOME` vale `/tmp/mi carpeta`, `$HOME` se convierte en dos argumentos.

El comando [`env`](/?c=langages&s=bash&p=environnement-propre-d-un-shell) lanza un programa con variables adicionales: lee los `NOMBRE=valor` y luego toma la primera palabra restante como el programa a lanzar.

```bash
# printenv muestra el valor de una variable transmitida a un programa
env HOME=$HOME printenv HOME     # error: env busca un programa llamado « carpeta »
env HOME="$HOME" printenv HOME   # /tmp/mi carpeta
```

Para probar un script en este caso sin tocar tu `HOME` real, coloca la asignación delante del comando: vale solo para ese lanzamiento.

```bash
mkdir "/tmp/mi carpeta"            # carpeta de prueba cuyo nombre contiene un espacio
HOME="/tmp/mi carpeta" ./script    # ./script (tu script) ve ese HOME, no el real
echo "$HOME"                       # el HOME del terminal no ha cambiado
```

Cuando el valor viene del exterior, esta división permite añadir al comando argumentos, incluso **opciones** (las palabras que empiezan por `-` y cambian su comportamiento). Este fallo se llama **inyección de argumentos**, referenciada como [CWE-88](https://cwe.mitre.org/data/definitions/88.html) en el catálogo público de tipos de debilidades del software. Es prima de las [inyecciones de comandos](/?c=securite&s=cybersecurite&p=injections-au-dela-du-sql).

```bash
printf 'y\n' > z    # crea un archivo z que contiene la línea « y »
dato="z -n"         # valor recibido del exterior
cat $dato           # cat recibe z y la opción -n: la línea sale numerada
cat "$dato"         # un solo argumento: error, ningún archivo se llama « z -n »
```

Las comillas no bastan si el valor entero empieza por `-`: el programa lo lee como una opción. La palabra `--`, reconocida por la mayoría de los comandos, anuncia el final de las opciones.

```bash
printf 'x\n' > ./-n   # crea un archivo llamado -n, que contiene « x »
archivo=-n
cat "$archivo"        # -n se lee como una opción: el archivo no se muestra
cat -- "$archivo"     # x
```

## Las trampas

`sudo` lanza un comando con los permisos de administrador ([documentación de `sudo`](https://www.sudo.ws/docs/man/sudo.man/)). En `sudo A || B`, solo actúa sobre `A`: Bash corta la línea en el [`||`](/?c=langages&s=bash&p=redirections-et-pipes) antes de lanzar nada. `B` solo se ejecuta si `A` falla (o si `sudo` mismo falla, por ejemplo por una contraseña rechazada), y sin los permisos de administrador.

La prueba siguiente sustituye `sudo` por `env`, que se divide de la misma forma y se puede usar sin contraseña.

```bash
# false falla siempre; QUIEN solo existe para lo que lanza env
env QUIEN=admin false || printenv QUIEN           # no muestra nada: el respaldo no tiene QUIEN
env QUIEN=admin sh -c 'false || printenv QUIEN'   # admin: toda la lista está bajo env
```

`sh -c '...'` lanza un segundo [shell](/?c=langages&s=bash&p=architecture-dun-shell) que ejecuta el texto entre comillas: `sudo sh -c 'A || B'` da los permisos a los dos comandos.

| Trampa | Consecuencia |
|---|---|
| Un patrón que no coincide con ningún archivo | Se transmite tal cual al comando, sin error ni aviso |
| `carpeta/*` para copiar, borrar o enviar | Los archivos ocultos quedan fuera, sin mensaje |
| `.*` con un Bash sin `globskipdots` | También se designan `.` y `..` |
| `{1..$n}` para contar hasta `n` | Las llaves se procesan antes que las variables: Bash produce `{1..3}` si `n` vale 3 |
| Una ruta de Windows sin comillas | Desaparecen todos sus `\` |
| `$HOME` u otra variable sin comillas | Un valor con espacio se convierte en varios argumentos (CWE-88 si viene del exterior) |
| `sudo A \|\| B` | `B` se ejecuta sin los permisos de administrador |

## Buenas prácticas

| Buena práctica | Por qué |
|---|---|
| Rodear de comillas dobles toda variable que pueda contener un espacio o un carácter especial | Desactiva la división en palabras y el globbing no deseados |
| Colocar `--` antes de un argumento recibido del exterior | Ya no puede leerse como una opción |
| Pensar en los archivos ocultos antes de escribir `carpeta/*` | `*` solo no los toma |
| Rodear una ruta de Windows con comillas simples, o usar `/` | Se conservan los separadores |

## Lo que hay que recordar

| Noción | Para recordar |
|---|---|
| Expansión | Antes de ejecutar un comando, Bash sustituye variables, patrones de archivos (globbing) y llaves: un paso invisible pero sistemático |
| `*`, `?`, `[abc]` | Globbing: depende de los archivos realmente presentes; `*` ignora los nombres que empiezan por un punto |
| `{1,2,3}`, `{1..5}` | Llaves: no dependen de ningún archivo |
| `~` | Carpeta personal |
| Comillas y `\` | Impiden la expansión |
