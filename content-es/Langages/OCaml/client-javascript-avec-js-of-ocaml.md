---
order: 12
---

# El cliente compilado a JavaScript (27/12/2026)

El navegador no ejecuta OCaml. La herramienta [`js_of_ocaml`](https://ocsigen.org/js_of_ocaml/) lo traduce a [JavaScript](/?c=langages&s=javascript&p=javascript). Este capítulo compara esta opción con el JavaScript escrito a mano y después muestra cómo usar una clase CSS como memoria.

## Cliente, compilación

El **cliente** es la parte de un programa que se ejecuta en el navegador, en la máquina del usuario. **Compilar** es traducir un código fuente antes de ejecutarlo.

```text
page.ml  --ocamlfind ocamlc-->  page.byte  --js_of_ocaml-->  page.js  --> navegador
(OCaml)                         (intermedio)                 (JavaScript)
```

La instalación se describe con las [tareas Lwt](/?c=langages&s=ocaml&p=lwt-et-evenements).

## ¿OCaml compilado o JavaScript a mano?

Este es el mismo error en los dos lenguajes: dar un texto a una función que espera un número.

```ocaml
let duplicar (n : int) = n * 2     (* n debe ser un entero *)
let resultado = duplicar "3"       (* rechazado antes de cualquier ejecución *)
```

El compilador responde `This expression has type string but an expression was expected of type int`, y no se produce ningún archivo.

```javascript
function duplicar(n) { return n * 2; }  // ningún tipo declarado
console.log(duplicar("3"));             // muestra 6: el texto se convierte en silencio
console.log(duplicar("a"));             // muestra NaN: "no es un número", sin error
console.log((5).x);                     // muestra undefined: propiedad ausente, sin error
```

`console.log` escribe en la consola, el panel de mensajes del navegador. En JavaScript, estos errores solo aparecen cuando se ejecuta la línea, en la máquina del usuario, o no aparecen nunca.

| | JavaScript a mano | OCaml con `js_of_ocaml` |
|---|---|---|
| Etapa de compilación | Ninguna | Obligatoria en cada modificación |
| Comprobación de tipos antes de ejecutar | Ninguna | Completa |
| Archivo entregado | El que usted ha escrito | Generado, más grande |
| Nombres de sus variables | Conservados | En general perdidos |
| Llamar a una función del navegador | Directamente | Con una escritura especial |

### El tamaño

Medida del 27/12/2026 en un programa de una línea, `let () = print_endline "hola"`:

| Archivo | Tamaño en bytes (un byte: aproximadamente una letra) |
|---|---|
| `console.log(1)` escrito a mano | 15 |
| JavaScript generado | 28 670 |
| Generado con `--pretty` (formato legible) | 63 077 |

El archivo generado lleva consigo el **motor de ejecución**: el código que todo programa OCaml necesita para funcionar. Por tanto, el coste es sobre todo fijo, y después el archivo crece con las bibliotecas usadas.

## Hablar con el navegador

La página está hecha de **elementos** (un texto, un botón, una imagen), escritos en [HTML](/?c=langages&s=html&p=html). `js_of_ocaml` los hace accesibles con una escritura aparte, que aporta `js_of_ocaml-ppx` (una extensión del compilador).

| Escritura OCaml | Equivalente JavaScript | Significado |
|---|---|---|
| `caja##.offsetWidth` | `caja.offsetWidth` | Leer una propiedad (un valor del elemento) |
| `caja##.classList##add c` | `caja.classList.add(c)` | Llamar a un método (una acción del elemento) |
| `Js.string "infectado"` | `"infectado"` | Convertir un texto OCaml en texto JavaScript |
| `Js.to_bool v` | `v` | Convertir un booleano (verdadero o falso) de JavaScript en `bool` |

Los dos lenguajes no tienen los mismos textos ni los mismos booleanos, de ahí estas conversiones.

## Una clase CSS como memoria de estado

Una **clase** es una etiqueta puesta en un elemento, que el [CSS](/?c=langages&s=css&p=css) (el lenguaje de formato de las páginas) usa para elegir su aspecto. Permanece en el elemento de una vuelta del bucle a otra: puede, por tanto, retener un **estado**, por ejemplo «este personaje ya está infectado».

La página `index.html`:

```html
<style>.infectado { color: green }</style>      <!-- aspecto de la clase -->
<div id="caja"><span>a</span></div>             <!-- un elemento caja, con un hijo -->
<script src="page.js"></script>                 <!-- el programa, después del elemento -->
```

El programa `page.ml`:

```ocaml
open Js_of_ocaml                                   (* da acceso a Js y Dom_html *)

let caja = Dom_html.getElementById "caja"          (* el elemento de la página *)
let clase = Js.string "infectado"                  (* el nombre de la clase *)

let infectar () =
  if Js.to_bool (caja##.classList##contains clase) then   (* ¿ya marcado? *)
    print_endline "ya infectado"
  else (
    caja##.classList##add clase;                   (* pone la memoria y el color *)
    print_endline "infectado")

let () =
  infectar ();                                     (* primer contacto *)
  infectar ();                                     (* segundo contacto *)
  caja##.classList##remove clase;                  (* curación *)
  infectar ()                                      (* de nuevo posible *)
```

Se compila en una [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal).

```bash
# ocamlfind encuentra las bibliotecas y la extensión ppx
ocamlfind ocamlc -package js_of_ocaml,js_of_ocaml-ppx -linkpkg -o page.byte page.ml
js_of_ocaml page.byte -o page.js                   # traduce a JavaScript
```

La consola muestra `infectado`, `ya infectado` y después `infectado`. Una clase se lee, se pone y se quita: no hay que mantener ninguna variable junto al elemento.

| | Variable OCaml | Clase CSS |
|---|---|---|
| Vínculo con el elemento | Hay que mantenerlo uno mismo | Lo lleva el elemento |
| Efecto visible | Ninguno | El aspecto cambia enseguida |
| Desaparece al recargar la página | Sí | Sí |

La [lista de hijos](/?c=langages&s=javascript&p=html-elements) de un elemento y sus [medidas](/?c=langages&s=javascript&p=html-elements) (`offsetLeft`, `offsetTop`: su posición en la página) se leen del mismo modo.

## La versión Eliom: `Html.Manip`

[Eliom](https://ocsigen.org/eliom/) es un framework (una base ya hecha de aplicación web) que escribe en OCaml el servidor (el programa que envía las páginas) y el cliente. Sus funciones toman directamente texto OCaml, sin conversión.

```ocaml
open%client Eliom.Content                      (* %client: para el navegador *)

let%client infectar (personaje : Html_types.div Html.elt) =   (* un elemento div *)
  if not (Html.Manip.Class.contain personaje "infectado") then  (* contain da un bool *)
    Html.Manip.Class.add personaje "infectado"

let%client curar (personaje : Html_types.div Html.elt) =
  Html.Manip.Class.remove personaje "infectado"  (* quita la marca *)

let%client contar (zona : Html_types.div Html.elt) =
  let hijos : Html_types.div Html.elt list =
    Html.Manip.children zona in                 (* los elementos contenidos en la zona *)
  List.length                                   (* cuántos están infectados *)
    (List.filter (fun e -> Html.Manip.Class.contain e "infectado") hijos)
```

Este código se coloca en un archivo `.eliom`. Un `div` es un bloque de la página. La escritura de los tipos se detalla con los [tipos de elementos](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques); `List.filter`, con las [funciones de orden superior](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur).

| Función | Efecto |
|---|---|
| `Html.Manip.Class.contain e c` | `true` si el elemento lleva la clase |
| `Html.Manip.Class.add e c` | Pone la clase, sin duplicados |
| `Html.Manip.Class.remove e c` | La quita, sin error si está ausente |
| `Html.Manip.children e` | La lista de elementos hijos |

`Html.Manip` actúa sobre un elemento concreto de la página, creado con `Html.D`. Con `Html.F` (un elemento descrito sin identidad propia), falla en la ejecución con el mensaje `Cannot call ... on an element with functional semantics`.

---

## Las trampas

| Trampa | Lo que pasa | Cómo evitarlo |
|---|---|---|
| Creer que el JavaScript está comprobado | Un error espera a la ejecución | Probar cada camino, o tipar con OCaml |
| Olvidar recompilar | La página ejecuta el código antiguo | Recompilar después de cada modificación |
| Texto OCaml pasado a un método JavaScript | Error de tipo | `Js.string` |
| Olvidar `js_of_ocaml-ppx` | La compilación rechaza `##.` | Añadirlo a `-package` |
| `Html.Manip` en un elemento `Html.F` | Error en la ejecución | Crear el elemento con `Html.D` |

## Buenas prácticas

- Escribir en OCaml un programa cuyos errores de tipo saldrían caros; un pequeño script de unas líneas sigue siendo más sencillo en JavaScript.
- No modificar el archivo `.js` generado: se reescribe en la siguiente compilación.
- Guardar en una clase un estado propio de un elemento cuando también cambia su aspecto.
- Definir el nombre de una clase una sola vez, en un valor.

## Lo que hay que recordar

| Noción | Para recordar |
|---|---|
| `js_of_ocaml` | Traduce OCaml a JavaScript |
| Ventaja | Los tipos se comprueban antes de ejecutar |
| Precio | Una compilación, un archivo más grande, nombres ilegibles |
| `##.` y `##` | Propiedad y método de un objeto JavaScript |
| Clase CSS | Memoria de estado que lleva el elemento |
