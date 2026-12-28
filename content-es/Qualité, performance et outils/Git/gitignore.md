---
order: 3
---

# El archivo .gitignore

`.gitignore` enumera los archivos y carpetas que Git debe **ignorar**: nunca proponerlos para añadir, nunca seguirlos, ni siquiera con un `git add .`. Imprescindible para no contaminar el historial con archivos generados, dependencias o secretos.

## Sintaxis básica

```text
# Comentario
# ignora todos los archivos que terminan en .log, esten donde esten
*.log
# ignora esta carpeta entera, en la raiz o en cualquier otro lugar
node_modules/
# el '/' como prefijo restringe a la raiz del repositorio unicamente
/build
# ignora este archivo preciso
.env
# excepcion: NO ignorar este archivo preciso, a pesar de la regla *.log de arriba
!important.log
```

| Patrón | Significado |
|---|---|
| `*.ext` | Cualquier archivo con esta extensión, en cualquier nivel |
| `carpeta/` | Esta carpeta y todo su contenido |
| `/ruta` | Únicamente en la raíz del repositorio (no en una subcarpeta con el mismo nombre) |
| `!patrón` | Excepción a una regla anterior (ver también [la lista blanca](#la-lista-blanca-ignorarlo-todo-y-luego-volver-a-autorizar)) |

## Lo que normalmente hay que ignorar

- Las dependencias instaladas (`node_modules/`, `vendor/`), reconstruibles a partir de un archivo de dependencias (`package.json`, `composer.json`...).
- Los archivos de configuración que contienen secretos (`.env`, claves de API...).
- Los archivos generados por la compilación o el build (`*.o`, `dist/`, `build/`).
- Los archivos propios de un editor o un sistema operativo (`.DS_Store`, `.vscode/`, `*.swp`).

## `.gitignore` solo actúa sobre archivos **nunca seguidos**

```bash
git rm --cached archivo_ya_seguido.txt
```

> **Nota:** añadir un archivo a `.gitignore` no tiene **ningún efecto** si ya está siendo seguido por Git (ya commiteado al menos una vez): Git sigue rastreando sus modificaciones como antes. Primero hay que retirarlo explícitamente del seguimiento con `git rm --cached` (lo cual lo deja intacto en el disco, pero deja de seguirlo), antes de que la regla `.gitignore` surta efecto.

## Alcance del `.gitignore`

Un repositorio puede contener varios archivos `.gitignore`, cada uno aplicándose a la carpeta donde se encuentra y a sus subcarpetas, útil para reglas específicas de un subproyecto, además de las reglas globales en la raíz.

## La lista blanca: ignorarlo todo y luego volver a autorizar

Las reglas vistas hasta aquí forman una **lista negra**: se sigue todo, salvo lo que se nombra. Una **lista blanca** hace lo contrario: la primera regla, `*` (cualquier nombre), lo ignora todo, y luego unas reglas `!` vuelven a autorizar uno a uno los archivos deseados. Así, un archivo nuevo (un secreto, una captura, un borrador) permanece ignorado mientras nadie lo haya autorizado.

Este es un pequeño proyecto y su `.gitignore` en lista blanca.

```text
.gitignore
README.md
notas.txt           borrador personal
pyproject.toml      descripción de un proyecto Python
requirements.txt    lista de los paquetes Python necesarios
src/main.c
src/calc.c
src/test.c          prueba que no se debe publicar
```

```text
# ignorarlo todo
*
# volver a autorizar el propio archivo .gitignore
!.gitignore
!README.md
!requirements.txt
!pyproject.toml
# volver a autorizar la carpeta src y luego los archivos .c que contiene
!src/
!src/*.c
# excluir las pruebas, estén donde estén: esta regla debe seguir siendo la última
test.*
```

[`git status`](/?c=qualite-performance-et-outils&s=git&p=concepts-de-base) con `-uall` (listar cada archivo no seguido, y no solo su carpeta) muestra lo que Git retiene:

```bash
git status --short -uall      # --short: una línea por archivo; ?? significa «no seguido»
```

```text
?? .gitignore
?? README.md
?? pyproject.toml
?? requirements.txt
?? src/calc.c
?? src/main.c
```

`notas.txt` y `src/test.c` no aparecen: están ignorados.

### Tres reglas que conviene conocer

| Regla | Qué pasa si se olvida |
|---|---|
| Cuando varias reglas corresponden a un archivo, **gana la última** | Con `test.*` colocada **antes** de `!src/*.c`, `src/test.c` vuelve a seguirse |
| Un archivo no puede volver a autorizarse si **su carpeta** está ignorada | Con `*` y luego `!src/main.c` sin `!src/`, `src/main.c` sigue ignorado: `*` ignora también la carpeta `src` |
| `*` ignora también el archivo `.gitignore` | Sin `!.gitignore`, no se sigue: las demás personas que clonan el repositorio no reciben las reglas |

> **Trampa:** en lista blanca, `requirements.txt` y `pyproject.toml` (ver [los paquetes Python](/?c=langages&s=python&p=modules-et-environnements)) se ignoran como lo demás mientras ninguna regla `!` los vuelva a autorizar. El proyecto se envía entonces sin la lista de sus paquetes, sin ningún mensaje de error.

### Saber qué regla se aplica: `git check-ignore`

`git check-ignore` responde a la pregunta «¿por qué se ignora este archivo?». La opción `-v` (*verbose*, detallada) muestra el archivo de reglas, el número de línea y el patrón.

```bash
git check-ignore -v notas.txt src/test.c src/main.c
```

```text
.gitignore:2:*	notas.txt
.gitignore:12:test.*	src/test.c
.gitignore:10:!src/*.c	src/main.c
```

| Línea mostrada | Lectura |
|---|---|
| `.gitignore:2:*` | `notas.txt` se ignora por la regla `*`, línea 2 |
| `.gitignore:12:test.*` | `src/test.c` se ignora por `test.*`, línea 12 |
| `.gitignore:10:!src/*.c` | La regla ganadora empieza por `!`: `src/main.c` **no** está ignorado |

> **Trampa:** con `-v`, que se muestre una línea no quiere decir «ignorado»: hay que mirar si el patrón empieza por `!`. Sin `-v`, el comando solo muestra los archivos ignorados, y su [código de retorno](/?c=langages&s=c&p=exit-et-codes-de-retour) vale 1 si no hay ninguno.

### `.gitignore` solo concierne a Git

Un archivo ignorado permanece en el disco, y las demás herramientas lo siguen viendo. Un [Makefile](/?c=langages&s=c&p=makefiles) que compila `$(wildcard src/*.c)` (todos los archivos `.c` de `src`) compila también `src/test.c`, aunque Git lo ignore. Para excluirlo de la compilación, hay que decírselo al Makefile, o guardar la prueba fuera de `src`.

## Reglas personales, fuera del repositorio: `~/.gitignore_global`

Un `.gitignore` clásico (visto arriba) es un archivo del proyecto como cualquier otro: es él mismo seguido y commiteado, por lo tanto compartido con todos los colaboradores. Esto plantea un problema para archivos que solo dependen de **tu propia máquina** (los archivos temporales de un editor que solo tú usas, por ejemplo): añadirlos al `.gitignore` del proyecto impondría esta regla a colegas que quizás no usan el mismo editor.

La solución es un segundo archivo, ubicado fuera de cualquier repositorio, en tu carpeta personal:

```bash
# 1. Crear el archivo, donde quieras (ej. la carpeta personal)
echo ".idea/" > ~/.gitignore_global
echo "*.swp" >> ~/.gitignore_global

# 2. Decirle a Git, de una vez por todas, donde encontrarlo
git config --global core.excludesfile ~/.gitignore_global
```

`git config --global` (véase también [Los repositorios remotos](/?c=git&p=remotes) para otras configuraciones `--global`) escribe esta configuración en `~/.gitconfig`, un archivo de configuración propio de tu cuenta de usuario en esta máquina, fuera de cualquier repositorio Git: `core.excludesfile` le indica ahí a Git la ubicación de un `.gitignore` adicional a aplicar a **todos tus repositorios locales**, además del `.gitignore` propio de cada uno.

| | `.gitignore` (en el repositorio) | `~/.gitignore_global` |
|---|---|---|
| Seguido por Git, commiteado | Sí | No: nunca se coloca dentro de un repositorio |
| Visible para los demás colaboradores | Sí, en cuanto clonan el proyecto | No: la configuración vive en `~/.gitconfig`, propia de tu máquina |
| Alcance | Un solo proyecto (y sus subcarpetas) | Todos los repositorios Git de tu máquina |
| Contenido típico | Dependencias, secretos, archivos de build del proyecto | Archivos propios de tu editor/SO (`.idea/`, `.DS_Store`, `*.swp`) |

Es esta diferencia (archivo seguido y compartido vs configuración local a la máquina) la que explica por qué una regla puesta en `~/.gitignore_global` nunca aparece para los demás colaboradores, incluso después de un `git push`: nunca fue commiteada, ya que no vive en el repositorio.

---

## 📋 Resumen

| | |
|---|---|
| **Para recordar** | `.gitignore` excluye archivos del seguimiento de Git: nunca se proponen para añadir, ni siquiera con `git add .`. Las reglas se aplican por carpeta, con `!patrón` para crear excepciones; cuando varias corresponden, gana la última. |
| **Herramientas utilizables** | Patrones `*.ext`, `carpeta/`, `/ruta`, `!patrón`; `git rm --cached` para retirar del seguimiento un archivo ya seguido; `git check-ignore -v` para encontrar la regla que se aplica. |
| **Trampas a evitar** | Añadir un archivo a `.gitignore` no tiene **ningún efecto** si ya está siendo seguido (ya commiteado): primero hay que hacer `git rm --cached` antes de que la regla surta efecto. En lista blanca: olvidar `!.gitignore`, `!carpeta/` o un archivo de dependencias. Creer que un archivo ignorado lo ignora también la compilación. |
| **Buenas prácticas** | Excluir dependencias, secretos y archivos generados desde la creación del repositorio, antes del primer commit. |
