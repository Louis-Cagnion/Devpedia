---
order: 10
---

# Documentar el código

Seis meses después, ¿qué devuelve `distancia`: píxeles, metros? Un **comentario de documentación** lo dice justo encima de la función, y una herramienta lo transforma en páginas web. Este capítulo muestra cómo escribirlo y dónde colocarlo para que no se pierda.

## Dos tipos de comentarios

Un **comentario** es un texto que el compilador (el programa que verifica y traduce el código) ignora. En OCaml, un solo carácter los distingue.

| Escritura | Nombre | Aparece en la documentación | Sirve para |
|---|---|---|---|
| `(* ... *)` | Comentario corriente | No | Explicar un pasaje del código |
| `(** ... *)` | Comentario de documentación | Sí | Decir a quien la usa lo que hace una definición |

Una **definición** da un nombre a un valor o a una función con [`let`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative).

## Escribir un comentario de documentación

Cree un archivo `geo.ml`. La primera frase sirve de **resumen**: aparece sola en la lista de todos los valores.

```ocaml
(** Herramientas de geometría para el juego. *)

(** Distancia entre dos puntos. Los puntos son pares.
    @param a el primer punto, [(x, y)] en píxeles
    @param b el segundo punto, con la misma forma
    @return la distancia en píxeles *)
let distancia (xa, ya) (xb, yb) = hypot (xb -. xa) (yb -. ya)   (* hypot: la longitud *)

(** Radio de un personaje, en píxeles. *)
let radio = 25.                                                (* un número de coma flotante *)

(** Raíz cuadrada de un entero.
    @raise Invalid_argument si [n] es negativo *)
let raiz n =
  if n < 0 then invalid_arg "raiz"         (* señala un argumento sin sentido *)
  else sqrt (float n)                      (* sqrt: raíz cuadrada *)
```

El primer comentario, seguido de una línea vacía, describe el [módulo](/?c=langages&s=ocaml&p=modules) `Geo`, es decir, el archivo entero. `invalid_arg` lanza una [excepción](/?c=langages&s=ocaml&p=exceptions); los operadores con punto (`-.`) son los de los [números de coma flotante](/?c=langages&s=ocaml&p=inference-de-types).

Las palabras que empiezan por `@` son **etiquetas**: guardan una información concreta.

| Etiqueta o marca | Contenido |
|---|---|
| `@param nombre` | Lo que contiene un parámetro (un dato recibido): forma, unidad |
| `@return` | El valor devuelto |
| `@raise Nombre` | Una excepción que la función puede lanzar, y cuándo |
| `@since 1.0` | La versión del programa que trajo la definición |
| `@see <https://ocaml.org> el sitio` | Una remisión a una página |
| `[x + 1]` | Código, mostrado como tal |
| `{b importante}` | Texto en negrita |

## Dónde colocar el comentario

La regla: **justo encima** de la definición, sin línea vacía.

| Posición del `(** ... *)` | Lo que produce `ocamldoc` |
|---|---|
| Pegado encima de un `let` | La descripción de esa definición |
| Separado del `let` por una línea vacía | Un texto aislado en la página: la definición se queda sin descripción |
| Pegado a la primerísima definición del archivo | La descripción del módulo: la definición se queda sin descripción |
| Encima de `let () = ...` | Nada: esta línea no define ningún nombre |

`let () = ...` ejecuta una acción sin dar nombre al resultado: coméntela con `(* ... *)`.

El tercer caso es el que más sorprende. Esta es la solución: un comentario de encabezado y después una línea vacía.

```ocaml
(** Ajustes del juego. *)

(** Velocidad, en píxeles por paso. *)
let velocidad = 3                    (* sin el comentario de encabezado, su ficha quedaría vacía *)
```

## Generar las páginas: `ocamldoc`

[`ocamldoc`](https://ocaml.org/manual/ocamldoc.html) se instala con OCaml. Los comandos se escriben en una [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), en la carpeta de `geo.ml`.

```bash
mkdir doc                       # crea la carpeta que recibirá las páginas
ocamldoc -html -d doc geo.ml    # -html: páginas web; -d: la carpeta de salida
```

Abra después `doc/index.html` en un navegador (el programa que muestra las páginas web). La página del módulo `Geo` muestra para `distancia`:

```text
val distancia : float * float -> float * float -> float
    Distancia entre dos puntos. Los puntos son pares.
    Returns la distancia en píxeles
```

La primera línea es el [tipo](/?c=langages&s=ocaml&p=inference-de-types), que la herramienta deduce sola: no hace falta repetirlo en el comentario.

**Los `@param` de una función no aparecen** en esta página: `ocamldoc` los acepta sin mostrarlos. Por eso una información indispensable para el lector debe ir también en el texto principal.

| Situación | Comportamiento |
|---|---|
| El archivo contiene un error de tipo | Ninguna página: `ocamldoc` verifica antes el código |
| El archivo usa una biblioteca (código escrito por otros) | `Error: Unbound module` |
| El mismo archivo con `ocamlfind ocamldoc -package lwt ...` | Se generan las páginas (`lwt`: la biblioteca que hay que nombrar) |
| Opción `-man` en lugar de `-html` | Páginas legibles en una terminal |

`ocamlfind` encuentra las bibliotecas instaladas. El otro generador oficial, [`odoc`](https://ocaml.github.io/odoc/), lee los mismos comentarios `(** ... *)`.

## Localizar un comentario perdido

El compilador puede señalar un comentario de documentación que no sabe asociar a nada, con la **advertencia** 50 (un mensaje que no bloquea la compilación), desactivada por defecto.

```ocaml
let x = 1 (** uno *) + 2    (* comentario en medio de un cálculo *)
```

```bash
ocamlc -w +50 -c geo.ml    # -w +50: activa la advertencia; -c: sin crear programa
```

El mensaje es `Warning 50 [unexpected-docstring]: unattached documentation comment (ignored)`. No señala la línea vacía entre un comentario y su `let`: ese caso se ve en la página generada.

---

## Las trampas

| Trampa | Lo que pasa | Cómo evitarlo |
|---|---|---|
| `(*` en lugar de `(**` | Ausente de la documentación | Dos asteriscos al abrir |
| Línea vacía antes del `let` | La definición se queda sin descripción | Pegar el comentario |
| Sin comentario de encabezado | La ficha de la primera definición va al módulo | Describir el módulo y dejar una línea vacía |
| Decirlo todo en `@param` | `ocamldoc` no lo muestra | Poner lo esencial en el texto |
| Comentario sobre `let () = ...` | No aparece | `(* ... *)` |

## Buenas prácticas

- Una primera frase corta, legible por sí sola.
- Decir la unidad y la forma de los datos: píxeles, segundos, par `(x, y)`.
- Señalar cada excepción con `@raise`.
- Abrir la página generada para comprobar que cada definición tiene su descripción.

## Lo que hay que recordar

| Noción | Para recordar |
|---|---|
| `(** ... *)` | Comentario de documentación, pegado encima de la definición |
| Resumen | La primera frase |
| Etiquetas | `@param`, `@return`, `@raise` |
| `ocamldoc -html -d doc archivo.ml` | Genera las páginas web |
| `-w +50` | Señala algunos comentarios perdidos |
