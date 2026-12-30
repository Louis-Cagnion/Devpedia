---
order: 10
---

# Procesamiento de texto (grep, sed, awk...)

Gran parte de la potencia de la [terminal Unix](/?c=langages&s=bash&p=scripts-et-shebang) viene de un puñado de herramientas especializadas en el procesamiento de texto, diseñadas para combinarse entre sí vía [pipes](/?c=langages&s=bash&p=redirections-et-pipes). Este capítulo presenta las más usadas en el día a día.

## `grep`: buscar texto

```bash
# muestra las líneas que contienen "error"
grep "error" archivo.log
# insensible a mayúsculas/minúsculas (-i)
grep -i "error" archivo.log
# inverso: muestra las líneas que NO contienen "error"
grep -v "error" archivo.log
# búsqueda recursiva: la carpeta « . » (la actual) y todas sus subcarpetas
grep -r "TODO" .
# muestra también el número de línea
grep -n "error" archivo.log
# cuenta el número de líneas correspondientes, sin mostrarlas
grep -c "error" archivo.log
# -E activa las regex extendidas (véase más abajo)
grep -E "error|warning" archivo.log
# muestra solo los NOMBRES de los archivos que contienen el patrón
grep -l "TODO" *.md
# no muestra nada: sirve únicamente para probar la presencia (ver más abajo)
grep -q "TODO" *.md
```

Como muchos comandos Unix, estas banderas son iniciales de palabras en inglés más que letras arbitrarias: `-i` = *ignore case*, `-v` = *invert*, `-r` = *recursive*, `-n` = *line number*, `-c` = *count*, `-E` = *extended (regex)*, `-l` = *files with matches (list)*, `-q` = *quiet*. Una **regex** (*regular expression*, expresión regular) es un patrón que describe una familia de textos (véase [La regex](/?c=langages&s=domain-specific-languages-dsl&p=regex)). Una vez conocidas estas palabras, recordar la bandera se vuelve natural: este principio se repite en la mayoría de los comandos de este capítulo y del siguiente.

Las banderas se combinan, a veces con interacciones que conviene conocer: `grep -rln "patron" *.md` acumula recursivo + lista de archivos + número de línea, pero `-l` **prevalece sobre `-n`** (no se puede mostrar un número de línea cuando solo se muestran nombres de archivo). La bandera ignorada no provoca ningún aviso.

### Buscar varios patrones: `\|` o `-E`

`grep` usa por defecto las regex **básicas** (BRE, *Basic Regular Expressions*), en las que la alternancia (el «o» entre dos patrones) debe escaparse, es decir, ir precedida de un `\`. Con `-E`, que activa las regex **extendidas** (ERE, *Extended Regular Expressions*), se escribe sin `\`:

```bash
grep "error\|warning" archivo.log    # BRE: la alternancia se escribe \|
grep -E "error|warning" archivo.log  # ERE: más legible, preferible
```

Un `|` sin escapar sin `-E` se busca **literalmente**: `grep "a|b"` busca la cadena `a|b`, y por tanto no encuentra nada la mayoría de las veces, sin error ni aviso. Es una trampa clásica.

### El código de retorno de `grep`

`grep` no sirve solo para mostrar texto: su **código de salida** responde a la pregunta «¿encontraste algo?».

| Código | Significado |
|---|---|
| `0` | al menos una coincidencia encontrada |
| `1` | ninguna coincidencia (esto **no** es un error) |
| `2` | un error real (archivo ilegible, patrón inválido) |

Un script puede, por tanto, decidir lo que sigue según este resultado.

Este código permite también encadenar `grep` con `&&` o `||` (ver [Redirecciones y pipes](/?c=langages&s=bash&p=redirections-et-pipes)):

```bash
grep -rl "patron" *.md || echo "ausente"  # mensaje de repliegue si no se encuentra nada
grep -q "patron" f.txt && procesar f.txt  # solo procesa el archivo si contiene el patrón
```

Con `-q`, `grep` se detiene en la primera coincidencia y no muestra nada: es la forma a priorizar cuando solo importa el resultado de la prueba, en particular en archivos grandes.

> Este código de retorno `1` explica un comportamiento desconcertante bajo `set -e` (ajuste que detiene un script en el primer comando que falla): un `grep` que no encuentra nada hace fallar todo un script. El remedio habitual es `grep patron archivo || true`.

> **`grep` vs `pgrep`**: a pesar del nombre parecido, son dos comandos independientes que no buscan en lo mismo. `grep` busca un patrón en **texto** (archivo, salida de un comando...). `pgrep` (*process grep*, ver [La gestión de procesos](/?c=langages&s=bash&p=gestion-des-processus)) busca un patrón en la **lista de procesos en curso** y devuelve PID (números que identifican los procesos), no líneas de texto: `ps aux | grep patron` y `pgrep patron` responden por lo demás casi a la misma pregunta, pasando por dos caminos diferentes.

## `sed`: buscar y reemplazar

`sed` (*stream editor*, editor de flujo) lee el texto **una línea a la vez** y aplica a cada una uno o varios comandos de edición, sin cargar todo el archivo en memoria. Por defecto, no modifica nada en disco: muestra el resultado en la [salida estándar](/?c=langages&s=bash&p=redirections-et-pipes) (la pantalla, salvo redirección), línea por línea.

Un comando `sed` se descompone en dos partes: una **dirección** opcional (qué líneas afectar) y un **comando** a aplicarles.

```bash
# sin dirección -> el comando se aplica a TODAS las líneas
sed 's/antiguo/nuevo/' archivo.txt
# dirección "3" -> solo la línea 3
sed '3s/antiguo/nuevo/' archivo.txt
# dirección "2,4" -> únicamente las líneas 2 a 4
sed '2,4s/antiguo/nuevo/' archivo.txt
```

### Elegir las líneas con un patrón

Una dirección también puede ser un patrón entre barras: el comando se aplica a cada línea que lo contiene. Los ejemplos siguientes usan este archivo de prueba.

```bash
# printf escribe el texto (\n: salto de línea), y > lo guarda en config.txt
printf 'port=80\n# ajustes\nreport=si\nhost=web # servidor\nPort=9\n' > config.txt
```

El comando `p` (*print*) muestra una línea y `d` (*delete*) la quita de la salida; `-n` suprime la visualización automática (detalles más abajo).

```bash
sed -n '/port/p' config.txt    # port=80 y report=si: «port» está en «report»
sed '/#/d' config.txt          # quita « # ajustes » y también « host=web # servidor »
sed '/^#/d' config.txt         # ^ = principio de línea: quita solo « # ajustes »
sed -n '/ausente/p' config.txt # ninguna salida, ningún error, código de retorno 0
```

| Dirección | Líneas afectadas |
|---|---|
| (ninguna) | todas |
| `3` | la línea 3 |
| `2,4` | las líneas 2 a 4 |
| `$` | la última línea |
| `/port/` | las que contienen `port`, en cualquier parte de la línea |
| `/^#/` | las que empiezan por `#` |

El patrón es una [regex](/?c=langages&s=domain-specific-languages-dsl&p=regex) y `^` un [ancla](/?c=langages&s=domain-specific-languages-dsl&p=regex#las-anclas) (marcador de posición, aquí el principio de línea). Las mayúsculas cuentan: `/port/` no toma `Port=9`. Un patrón sin coincidencia no provoca ni mensaje ni fallo: `sed` devuelve el [código de retorno](/?c=langages&s=bash&p=traitement-de-texte#el-codigo-de-retorno-de-grep) `0`.

### Reemplazar: el comando `s`

El comando más usado es `s/patron/reemplazo/` (`s` de *substitute*): busca `patron` y lo sustituye por `reemplazo`. Por defecto, solo cambia la **primera** aparición de cada línea; la bandera `g` (*global*) trata también las siguientes.

```bash
# reemplaza la 1ª aparición por línea, muestra el resultado
sed 's/antiguo/nuevo/' archivo.txt
# 'g' (global): reemplaza TODAS las apariciones de cada línea
sed 's/antiguo/nuevo/g' archivo.txt
# -i: modifica el archivo directamente (in place), sin mostrar nada
sed -i 's/antiguo/nuevo/g' archivo.txt
```

`-i` sobrescribe el archivo sin vuelta atrás. Pegado a un sufijo, como `-i.bak`, guarda primero una copia del original con el nombre del archivo seguido de ese sufijo (`.bak` de *backup*, copia de seguridad).

```bash
printf 'port=80\n' > servidor.conf     # archivo de prueba de una línea
sed -i.bak 's/80/8080/' servidor.conf  # servidor.conf se modifica
cat servidor.conf                      # port=8080
cat servidor.conf.bak                  # port=80: el original
```

| Escritura | Efecto |
|---|---|
| `sed 's/a/b/' f` | muestra el resultado, `f` queda intacto |
| `sed -i 's/a/b/' f` | modifica `f`, sin copia |
| `sed -i.bak 's/a/b/' f` | copia `f` en `f.bak` y luego modifica `f` |
| `sed -i .bak 's/a/b/' f` (con un espacio) | error con GNU `sed` (el `sed` habitual en Linux): `.bak` se lee como el comando |

Una segunda ejecución con `-i.bak` sustituye la copia: `servidor.conf.bak` contiene entonces la versión ya modificada, y el original se pierde.

### Otro separador cuando el texto contiene `/`

El carácter colocado tras `s` sirve de separador: `#` evita escapar cada `/` de una ruta con un `\` (barra invertida, que quita al carácter siguiente su función especial).

```bash
# con /, cada barra de la ruta debe escaparse
echo /usr/bin/env | sed 's/\/usr\/bin/\/bin/'   # /bin/env
# con #, la ruta se escribe tal cual
echo /usr/bin/env | sed 's#/usr/bin#/bin#'      # /bin/env
# en una dirección, el primer separador se anuncia con \
echo /usr/bin/env | sed -n '\#/usr/#p'          # /usr/bin/env
```

El separador elegido debe estar ausente del texto, o escaparse: para un texto que contenga `#`, usa por ejemplo `,`.

### Mostrar o borrar: `p` y `d`

`-n` y `p` funcionan en pareja para mostrar solo ciertas líneas. `d` hace lo contrario: quita líneas de la salida (el archivo queda intacto sin `-i`).

```bash
printf 'uno\ndos\ntres\n' > lineas.txt   # archivo de prueba de tres líneas
sed -n '2p' lineas.txt                   # dos
sed '2d' lineas.txt                      # uno, tres
sed '2p' lineas.txt                      # uno, dos, dos, tres
sed -n '2d' lineas.txt                   # nada
```

| Comando | Sin `-n` | Con `-n` |
|---|---|---|
| `2p` | la línea 2 sale dos veces | solo la línea 2 |
| `2d` | todo salvo la línea 2 | nada |

> **Nota:** `sed '2,4p'` (sin `-n`) muestra cada línea una vez (comportamiento por defecto), y las líneas 2 a 4 una segunda vez a causa del `p`.

### Añadir, insertar, sustituir una línea: `a`, `i`, `c`

| Comando | Efecto sobre la línea afectada |
|---|---|
| `a` (*append*) | añade el texto **después** de ella |
| `i` (*insert*) | inserta el texto **antes** de ella |
| `c` (*change*) | la **sustituye** por el texto |

```bash
sed '2a texto' lineas.txt  # uno, dos, texto, tres
sed '2i texto' lineas.txt  # uno, texto, dos, tres
sed '2c texto' lineas.txt  # uno, texto, tres
sed '1a texto' lineas.txt  # uno, texto, dos, tres: la misma salida que 2i
```

`1a` y `2i` dan aquí el mismo resultado, pero `a` no puede colocar nada antes de la primera línea, ni `i` nada después de la última. En un rango, `c` sustituye el conjunto por un solo texto: `sed '1,2c texto'` muestra `texto` y luego `tres`.

La escritura en una sola línea es propia de GNU `sed`. La norma [POSIX](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/sed.html), común a los sistemas de tipo Unix, exige `a\`, un salto de línea y luego el texto (igual para `i` y `c`).

```bash
# a\ y luego el texto en la línea siguiente, dentro de las mismas comillas
sed '2a\
texto' lineas.txt
```

### Reutilizar el texto encontrado y los grupos

En el reemplazo, `&` designa todo el texto encontrado por el patrón; `\&` escribe el carácter `&` en sí.

```bash
sed 's/port/[&]/' config.txt   # port=80 pasa a ser [port]=80
sed 's/port/[\&]/' config.txt  # port=80 pasa a ser [&]=80
```

Un [grupo](/?c=langages&s=domain-specific-languages-dsl&p=regex#los-grupos) es una parte del patrón entre paréntesis, que el reemplazo recupera por su número: `\1` para la primera, `\2` para la segunda.

```bash
# archivo de prueba: un nombre de fruta, dos puntos, una cantidad
printf 'manzanas:3 peras:5\nmanzanas:12\n' > frutas.txt
# [0-9]* : una secuencia de cifras; -E : los paréntesis forman grupos
sed -E 's/(manzanas):([0-9]*)/\2 \1/' frutas.txt
# 3 manzanas peras:5
# 12 manzanas
```

El `:` forma parte del patrón pero no del reemplazo: desaparece. Sin `g`, `peras:5` no cambia, y este patrón solo apunta a `manzanas`.

| Escritura | Resultado |
|---|---|
| `sed -E 's/(manzanas):([0-9]*)/\2 \1/'` | grupos escritos `( )` |
| `sed 's/\(manzanas\):\([0-9]*\)/\2 \1/'` | sin `-E`, grupos escritos `\( \)`: mismo resultado |
| `sed 's/(manzanas):([0-9]*)/\2 \1/'` | `(` es un carácter corriente, ningún grupo: error `invalid reference \2`, código 1 |
| `sed -E 's/(manzanas)/\U\1/'` | `\U` (GNU `sed`) pone en mayúsculas lo que sigue: `MANZANAS:3 peras:5` |

### Proteger el patrón frente al shell

El [shell](/?c=langages&s=bash&p=architecture-dun-shell) (el programa que lee la línea de comandos) la procesa antes de lanzar `sed`. Sin comillas, un `*` puede tomarse como un [comodín](/?c=langages&s=bash&p=expansion-et-jokers) de nombres de archivo: [Zsh](/?c=langages&s=zsh&p=zsh), otro shell, rechaza entonces `sed s/a*b/x/ archivo.txt` con `no matches found`.

Las comillas **simples** convienen para un patrón fijo. Las comillas **dobles** permiten insertar en él una [variable](/?c=langages&s=bash&p=variables), cuyo valor se lee entonces como un fragmento del comando `sed`.

```bash
x=port                     # variable que contiene el patrón buscado
sed -n "/$x/p" config.txt  # comillas dobles: busca port
sed -n '/$x/p' config.txt  # comillas simples: busca los dos caracteres $x
```

En una regex básica, `$` solo es el ancla de fin de línea al final del patrón: colocado al principio, como en `$x`, es un carácter corriente.

| Valor de `x` | Comando | Resultado |
|---|---|---|
| vacío | `sed "s/$x/N/"` | error `no previous regular expression` |
| `/tmp` | `sed "s/$x/N/"` | error ``unknown option to `s'``: las `/` rompen el comando |
| `1.5` | `sed -n "/$x/p"` | encuentra también `105`: `.` vale por cualquier carácter |

Cambiar de separador resuelve el caso de las `/` (`s#$x#N#`), no el de los demás caracteres especiales. Un valor fijo se protege escapándolo (`1\.5`).

### ¿`sed` o `grep`?

`sed -n '/patron/p'` muestra las mismas líneas que `grep 'patron'`, pero más largo.

| Necesidad | Herramienta |
|---|---|
| Encontrar las líneas que contienen un patrón | `grep` |
| Saber por el código de retorno si un patrón está presente | `grep -q` (`sed` devuelve 0 incluso sin coincidencia) |
| Designar una línea por su número | `sed` |
| Transformar el texto | `sed` |

## `awk`: procesar texto en columnas

`awk` divide automáticamente cada línea en campos (`$1`, `$2`...), separados por defecto por espacios o tabulaciones (el carácter de la tecla Tab):

```bash
echo "Juan Perez 25" | awk '{ print $1 }'      # Juan -> primer campo
echo "Juan Perez 25" | awk '{ print $3, $1 }'  # 25 Juan

# -F ',' : separa los campos por comas (CSV: una tabla escrita en texto)
awk -F ',' '{ print $2 }' datos.csv
```

`$0` designa la línea entera, `$NF` el **último** campo de la línea (`NF` = *Number of Fields*):

```bash
awk '{ print $NF }' archivo.txt   # muestra la última palabra de cada línea
```

## `cut`: extraer columnas de forma sencilla

Más limitado que `awk`, pero suficiente para casos simples:

```bash
cut -d ',' -f 2 datos.csv    # -d: separador, -f: número del campo a extraer
cut -c 1-5 archivo.txt       # extrae los caracteres 1 a 5 de cada línea
```

## `sort` y `uniq`: ordenar y eliminar duplicados

```bash
sort archivo.txt            # orden alfabético
# orden numérico (indispensable para números, si no orden por cadena)
sort -n numeros.txt
sort -r archivo.txt         # orden descendente
sort archivo.txt | uniq     # elimina las líneas duplicadas CONSECUTIVAS solamente
sort archivo.txt | uniq -c  # cuenta las apariciones de cada línea
```

> **Nota:** `uniq` solo detecta duplicados **adyacentes**: por eso casi siempre se combina con `sort` antes, que agrupa las líneas idénticas.

## `wc`: contar

```bash
wc -l archivo.txt  # número de líneas
wc -w archivo.txt  # número de palabras
wc -c archivo.txt  # número de bytes
```

## Números decimales y locale: la trampa de la coma

El **locale** (configuración regional) es el ajuste de idioma y región de la sesión: la variable `LC_ALL` lo fija para todo, `LC_NUMERIC` solo para los números (`LC_ALL`, si está definida, prevalece sobre `LC_NUMERIC`). Con un locale francés (`fr_FR.UTF-8`), el separador decimal es la **coma**. Las herramientas que respetan el locale escriben entonces `3,14` y ya no aceptan `3.14`; el mismo script da un resultado distinto según la máquina.

| Comando | `LC_ALL=C` | `LC_ALL=fr_FR.UTF-8` |
|---|---|---|
| `printf '%.2f\n' 3.14159` (`printf` de Bash) | `3.14` | error `invalid number`, luego muestra `3,00` |
| `printf '%.2f\n' 3,14159` | error `invalid number`, luego `3.00` | `3,14` |
| `awk --use-lc-numeric 'BEGIN{printf "%.2f\n", 3.14159}'` (`gawk`) | `3.14` | `3,14` |
| `awk --use-lc-numeric '{print $2 + 1}' <<< 'a 3.5'` | `4.5` | `4` (lee `3`, ignora `.5`, sin error) |

Medido con Bash 5 y `gawk` 5.4. `gawk` (el `awk` del proyecto GNU) ignora el locale por defecto (escribe `3.14` incluso en `fr_FR`): la opción `--use-lc-numeric` le hace respetarlo. Otras versiones de `awk` lo respetan sin opción: compruébalo en la tuya.

Consecuencia: un valor escrito con coma en un archivo (`0,500`) es rechazado o truncado por cualquier lector que espere un punto (JSON, un formato de texto para intercambiar datos; CSV anglosajón; `strtod`, la función de C que lee un número, en el locale `C`, el locale neutro por defecto), y un cálculo sobre un número con punto puede detenerse en el punto sin ningún mensaje.

```bash
# fija el locale solo para este comando: números escritos y leídos con punto
LC_ALL=C awk '{ s += $2 } END { printf "%.2f\n", s }' mediciones.txt
```

> **Trampa:** exportar `LC_NUMERIC=C` no sirve de nada si `LC_ALL` está definida más arriba (medido: `LC_NUMERIC=C LC_ALL=fr_FR.UTF-8 printf '%.2f\n' 3.14159` sigue fallando). **Buena práctica:** en todo script que produzca o lea números para otro programa, poner `LC_ALL=C` delante del comando afectado en lugar de depender del locale de la máquina.

## Combinar estas herramientas

`access.log` es aquí el registro de un servidor web: una línea por petición recibida, que empieza con la dirección IP (el número de la máquina que pide); `404` señala una página no encontrada.

```bash
grep "404" access.log | awk '{ print $1 }' | sort | uniq -c | sort -rn
# 1) conserva las líneas de error 404
# 2) extrae la dirección IP (1er campo)
# 3) ordena para agrupar las IP idénticas
# 4) cuenta las apariciones de cada IP
# 5) ordena por número de apariciones descendente -> las IP más frecuentes primero
```

## Las trampas

| Trampa | Consecuencia |
|---|---|
| Un `\|` sin barra invertida ni `-E` en `grep` | Se busca literalmente, sin error ni aviso |
| `uniq` sin `sort` previo | Solo se detectan los duplicados adyacentes |
| `grep -rln` | `-l` prevalece sobre `-n`, sin aviso |
| `grep` sin resultado bajo `set -e` | Código 1: el script se detiene |
| Un número decimal con un locale francés | Valor rechazado o truncado (`awk`, `printf`) |
| `/port/` en `sed` | También toma `report` |
| `sed -i` con un comando erróneo | El archivo se sobrescribe; `sed -ni '2p' f` solo deja en él la línea 2 |
| `-i.bak` ejecutado dos veces | Se sustituye la copia del original |
| Una variable en un patrón de `sed` | Vacía o con `/`: error; con `.`: se toman otras líneas |
| Un patrón de `sed` sin comillas | El shell puede interpretarlo antes que `sed` |

## Buenas prácticas

| Buena práctica | Por qué |
|---|---|
| Combinar `sort` antes de `uniq` | Las líneas idénticas quedan adyacentes |
| Usar `grep -q` cuando solo importa el resultado de la prueba (encontrado o no) | Nada que mostrar, parada en la primera coincidencia |
| Lanzar `sed` primero sin `-i` y luego con `-i.bak` | Se revisa el resultado y se conserva el original |
| Rodear el patrón con comillas simples | El shell no lo modifica |
| Fijar `LC_ALL=C` para números destinados a un programa | El resultado ya no depende de la máquina |

## Lo que hay que recordar

| Herramienta | Para recordar |
|---|---|
| Conjunto | `grep` busca, `sed` reemplaza, `awk` procesa por columnas: diseñados para combinarse vía pipes en lugar de usarse aislados |
| `grep` | `-i`, `-v`, `-r`, `-E`; su código de retorno dice si ha encontrado |
| `sed` | Una dirección (número o `/patron/`) y luego un comando: `s/.../.../`, `p`, `d`, `a`, `i`, `c` |
| `awk` | `awk '{ print $1 }'`: un campo por `$1`, `$2`... |
| `cut` | Extrae campos o caracteres |
| `sort`, `uniq` | Ordenan y eliminan duplicados |
| `wc` | Cuenta líneas, palabras y bytes |
