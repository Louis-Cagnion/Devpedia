---
order: 26
---
# Verificar la integridad de un archivo descargado

Una descarga puede llegar dañada, o haber sido sustituida por alguien malintencionado. Verificar su **integridad** es comprobar que el archivo recibido es, byte a byte, el que publicó su autor.

## La huella de un archivo

Una **huella** (o **suma de comprobación**) es una corta serie de caracteres calculada a partir del contenido de un archivo mediante una [función hash](/?c=securite&s=fondamentaux&p=mots-de-passe-et-hachage). El mismo contenido da siempre la misma huella; un solo byte cambiado da otra totalmente distinta.

```bash
printf 'hola\n' > archivo.tar     # crea un archivo de prueba con la palabra "hola"
sha256sum archivo.tar             # calcula y muestra su huella SHA-256
printf 'x' >> archivo.tar         # añade un solo carácter al final
sha256sum archivo.tar             # la huella ya no tiene nada en común con la primera
```

El primer comando `sha256sum` muestra:

```text
133ee989293f92736301280c6f14c89d521200c17dcdcecca30cd20705332d44  archivo.tar
```

Cada **algoritmo** (método de cálculo) tiene su comando:

| Comando | Algoritmo | Longitud mostrada | Para protegerse de una falsificación |
|---|---|---|---|
| `md5sum` | MD5 | 32 caracteres | No |
| `sha1sum` | SHA-1 | 40 caracteres | No |
| `sha256sum` | SHA-256 | 64 caracteres | Sí, si la referencia es fiable |

Una **colisión** son dos contenidos distintos con la misma huella. Se sabe fabricarlas a propósito para MD5 ([RFC 6151](https://www.rfc-editor.org/rfc/rfc6151), siendo una **RFC** un documento técnico de referencia de Internet) y para SHA-1: el autor de un archivo puede así preparar un segundo con la misma huella. Fabricar un archivo que imite la huella de un archivo **ya publicado por otra persona** es un ataque distinto, mucho más difícil. En la duda, elegir SHA-256.

## Comparar con la referencia

La **referencia** es la huella publicada por el autor del archivo. A menudo se facilita en un **archivo de sumas** (llamado con frecuencia `SHA256SUMS`), una línea por archivo:

| Parte de una línea | Contenido |
|---|---|
| Inicio | La huella esperada |
| Separador | Dos espacios |
| Final | El nombre del archivo |

La opción `-c` (*check*, comprobar) lee estas líneas, vuelve a calcular cada huella y la compara. Colocar el archivo y el archivo de sumas en la misma carpeta y luego:

```bash
sha256sum -c SHA256SUMS                   # comprueba todos los archivos listados
sha256sum -c --ignore-missing SHA256SUMS  # omite los archivos no descargados
```

Cuando la página de descarga solo muestra la huella, uno mismo compone la línea, en lugar de comparar 64 caracteres a ojo:

```bash
# la huella copiada de la página, DOS espacios y el nombre del archivo;
# el guion final hace leer esta línea por la entrada del comando (aquí el pipe "|")
echo "133ee989293f92736301280c6f14c89d521200c17dcdcecca30cd20705332d44  archivo.tar" \
  | sha256sum -c -
```

| Mensaje (sistema en español) | En inglés | Significado |
|---|---|---|
| `archivo.tar: La suma coincide` | `OK` | Huellas idénticas |
| `archivo.tar: La suma no coincide` | `FAILED` | Contenido distinto: no usar el archivo |
| `No se pudo abrir o leer` | `FAILED open or read` | Archivo listado pero ausente o ilegible |

El comando señala además el resultado con su [código de salida](/?c=langages&s=bash&p=scripts-et-shebang#codigos-de-salida-exit): `0` si todo coincide, otro número si no. Así un script puede detenerse antes de usar un archivo dudoso:

```bash
# "&&" solo lanza la extracción (tar -xf) si la verificación ha tenido éxito
sha256sum -c SHA256SUMS && tar -xf archivo.tar
```

Para ir más lejos: el mismo comando con MD5 en [los comandos básicos](/?c=langages&s=bash&p=commandes-de-base), la [trampa del pipe con una suma de comprobación](/?c=langages&s=bash&p=redirections-et-pipes), y la verificación durante la [construcción de una imagen Docker](/?c=infrastructure-devops&s=docker&p=dockerfile#descargar-un-archivo-y-verificarlo).

## ¿De dónde viene la referencia?

Si un atacante controla el servidor, sustituye el archivo **y** la huella mostrada al lado: la verificación tiene éxito con un archivo falso.

```text
Misma fuente:      servidor pirateado ──> archivo falso + huella falsa ──> "coincide"

Fuentes separadas: servidor pirateado ──> archivo falso ────────┐
                                                                ├──> "no coincide"
                   otra fuente        ──> huella verdadera ─────┘
```

| Origen de la referencia | Detecta un archivo dañado | Detecta un archivo sustituido |
|---|---|---|
| Mismo servidor que el archivo | Sí | No |
| Otra fuente (sitio oficial distinto del servidor de descarga, documentación) | Sí | Sí, si esa fuente tampoco está comprometida |
| Archivo de sumas firmado por el autor | Sí | Sí, si la clave pública es auténtica |

Una conexión **HTTPS** (web cifrada, con control de la identidad del servidor) protege el trayecto entre el servidor y uno mismo, pero no frente a un servidor cuyos archivos hayan sido sustituidos. Ver también [desactivar la verificación TLS](/?c=securite&s=cybersecurite&p=desactiver-la-verification-tls).

## La firma del archivo de sumas

Una [firma digital](/?c=securite&s=cybersecurite&p=cryptographie-appliquee) se calcula con la **clave privada** del autor, que este guarda en secreto, y se verifica con su **clave pública**, que él difunde. Un atacante que sustituya el archivo de sumas no puede rehacer la firma. La herramienta `gpg` (GnuPG) hace esta verificación.

```bash
gpg --import autor.asc                  # guarda la clave pública del autor
gpg --fingerprint                       # muestra el identificador largo de cada clave
gpg --verify SHA256SUMS.asc SHA256SUMS  # ¿corresponde la firma al archivo?
sha256sum -c SHA256SUMS                 # después: ¿corresponde el archivo a las sumas?
```

| Mensaje de `gpg --verify` | Significado |
|---|---|
| `Firma correcta de ...` | El archivo de sumas se firmó con esa clave y no ha cambiado |
| `Firma INCORRECTA de ...` | Archivo modificado o firma de otro archivo: rechazarlo todo |
| Advertencia: clave no certificada | Nada demuestra todavía que la clave pertenezca al autor |

El identificador que muestra `--fingerprint` (la **huella de la clave**) se compara con el que el autor publica en otro sitio. Sin este control, un atacante puede facilitar su propia clave con su propia firma.

## Las trampas

| Trampa | Consecuencia |
|---|---|
| Tomar la huella en el mismo sitio que el archivo | Se detecta una corrupción, no una sustitución |
| Fiarse de MD5 o SHA-1 frente a un atacante | Se pueden fabricar colisiones |
| Comparar solo los primeros y últimos caracteres | Una diferencia en el medio pasa inadvertida |
| Renombrar el archivo descargado | No se encuentra el nombre listado en el archivo de sumas |
| Usar el archivo antes de verificarlo | Un programa malicioso ya ha podido ejecutarse |
| `--ignore-missing` con un archivo mal nombrado | Leer la salida: el archivo deseado debe aparecer con `La suma coincide` |

## Buenas prácticas

| Buena práctica | Efecto |
|---|---|
| Verificar antes de extraer, instalar o ejecutar | Un archivo dudoso no se usa nunca |
| Preferir SHA-256 cuando se publican varias huellas | Algoritmo sin colisión conocida |
| Buscar la referencia en una fuente distinta, o firmada | Un servidor pirateado ya no basta para engañar |
| En un script, encadenar con `&&` o comprobar el código de salida | El fallo bloquea lo que sigue |
| Para las bibliotecas de un proyecto, conservar el archivo que fija sus versiones | Ver [seguridad de las dependencias](/?c=securite&s=cybersecurite&p=securite-des-dependances) |

## Lo que hay que recordar

| Pregunta | Respuesta |
|---|---|
| ¿Para qué sirve una huella? | Para saber si un contenido ha cambiado |
| ¿Qué comando? | `sha256sum -c` con un archivo de sumas |
| ¿Qué demuestra que coincida? | Que el archivo corresponde a la referencia, y nada más |
| ¿De dónde sacar la referencia? | De una fuente distinta, o de un archivo firmado cuya clave se ha comprobado |
