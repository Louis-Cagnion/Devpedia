---
order: 3
---

# Filtrado por patrones y tipos algebraicos

## Los tipos variantes (sum types)

Un **tipo variante** enumera todas las formas posibles de un valor, cada una pudiendo llevar sus propios datos:

```ocaml
type forma =
  | Circulo of float                   (* radio *)
  | Rectangulo of float * float        (* ancho, alto *)
  | Triangulo of float * float * float (* tres lados *)
```

Un valor de tipo `forma` es **exactamente una** de estas tres posibilidades, nunca una mezcla ni otra cosa, a diferencia de una clase base con herencia (cf. capítulo [Herencia y polimorfismo](/?c=langages-de-programmation&s=cpp&p=heritage-et-polymorphisme), sección [C++](/?c=langages-de-programmation&s=cpp&p=cpp)), donde el conjunto de subclases posibles permanece abierto: cualquiera puede añadir una nueva en otra parte del código.

## El filtrado por patrones (`match`)

`match` descompone un valor según su forma, y extrae directamente los datos que lleva:

```ocaml
let area forma =
  match forma with
  | Circulo radio -> Float.pi *. radio *. radio
  | Rectangulo (ancho, alto) -> ancho *. alto
  | Triangulo (a, b, c) ->
      let s = (a +. b +. c) /. 2.0 in
      sqrt (s *. (s -. a) *. (s -. b) *. (s -. c))
```

Comparado con un `switch` (cf. capítulo [Las condiciones](/?c=langages-de-programmation&s=c&p=conditions), sección [C](/?c=langages-de-programmation&s=c&p=c)), la diferencia no es solo estética: cada rama **extrae** directamente `radio`, o `ancho` y `alto`, sin acceso manual a campos (`forma.radio`) ni distinción de tipo previa.

## La exhaustividad verificada en la compilación

Si se olvida una rama, el compilador OCaml lo señala por sí mismo, sin necesidad de escribir el menor test para darse cuenta:

```ocaml
let area_incompleta forma =
  match forma with
  | Circulo radio -> Float.pi *. radio *. radio
  | Rectangulo (ancho, alto) -> ancho *. alto
  (* Warning 8: este filtrado no es exhaustivo -- el caso Triangulo no esta cubierto *)
```

Es solo una **advertencia** por defecto (el programa compila de todos modos), pero un proyecto serio suele activar la opción que convierte este tipo de advertencia en un error bloqueante, haciendo así de la exhaustividad una garantía, no una simple sugerencia. Es una diferencia estructural mayor con un `switch`/`if-elif` en [C](/?c=langages-de-programmation&s=c&p=c), [PHP](/?c=langages-de-programmation&s=php&p=php) o [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript): ahí un caso olvidado compila sin la menor advertencia, y falla solo en la **ejecución**, si y solo si ese caso preciso se presenta algún día en producción, uno de los fallos silenciosos más costosos de diagnosticar, ya que solo se manifiesta meses después de escribir el código, sobre una entrada que nadie había anticipado. En OCaml, añadir un nuevo caso a un tipo variante (`Rombo of float`) hace que inmediatamente salgan a la luz, desde la compilación, **todos** los `match` del programa entero que deberían actualizarse para gestionarlo.

## Las otras formas de patrones

Un **patrón** es la forma escrita a la izquierda de `->`, con la que se compara el valor. El patrón `_` acepta cualquier cosa sin darle nombre.

```ocaml
type forma =
  | Circulo of float                     (* un número: el radio *)
  | Rectangulo of float * float          (* dos números: ancho y alto *)

let ancho f =
  match f with
  | Rectangulo (a, _) -> a               (* _ ignora el alto *)
  | Circulo r -> 2.0 *. r                (* el diámetro; *. multiplica flotantes *)

type interruptor = Apagado | Encendido

let balance a b =
  match a, b with                        (* dos valores filtrados a la vez *)
  | Encendido, Encendido -> "los dos"    (* un caso por par de valores *)
  | Apagado, Apagado -> "ninguno"
  | _ -> "solo uno"                      (* todos los demás pares *)

type punto = Punto of float * float

let suma p =
  let Punto (x, y) = p in                (* un patrón también se escribe en un let *)
  x +. y                                 (* +. suma flotantes *)
```

Los operadores con punto se explican con los [enteros y los flotantes](/?c=langages&s=ocaml&p=inference-de-types). Un `_` final tiene un coste: si se añade un tercer constructor a `interruptor`, lo absorbe y la advertencia 8 deja de aparecer. Escribir cada par es más seguro.

### Un caso olvidado falla en la ejecución

```ocaml
type color = Rojo | Verde | Naranja

let codigo =
  match Naranja with    (* advertencia 8 al compilar: Naranja no está tratado *)
  | Rojo -> 1
  | Verde -> 2          (* en la ejecución: Match_failure, que detiene el programa *)
```

### Cada constructor tiene su número de valores

Un **constructor** es uno de los nombres de un tipo variante (`Circulo`, `Rectangulo`). Su **aridad**, el número de valores que lleva, es fija: `Rectangulo 2.0` se rechaza (`The constructor Rectangulo expects 2 argument(s), but is applied here to 1 argument(s)`), y `Circulo` solo también.

Dar a cada constructor sus propios valores evita pasar a una función argumentos que algunos casos no usan.

```ocaml
type orden =
  | Anadir of string                   (* un nombre *)
  | Intercambiar of string * string    (* dos nombres *)
  | Quitar of string                   (* un nombre *)
```

### Nombrar el tipo de un elemento de página

[Tyxml](https://ocsigen.org/tyxml/) construye páginas web en OCaml con tipos verificados; [Eliom](https://ocsigen.org/eliom/) es un framework (una base de aplicación ya hecha) web que lo usa. En una declaración de tipo, un elemento `div` (un bloque de una página) se escribe sin `[> ... ]`:

```ocaml
open Eliom.Content                      (* hace disponible el nombre corto Html *)

type zona = {                           (* un registro: valores con nombre *)
  caja : Html_types.div Html.elt;       (* aceptado *)
}
```

| Escritura o mezcla | Resultado |
|---|---|
| `[> Html_types.div ] Html.elt` en un `type` | `Error: A type variable is unbound in this type declaration`: esta forma, mostrada para una expresión, contiene un tipo dejado abierto |
| Un `Tyxml.Html.elt` donde se espera un `Eliom.Content.Html.elt` | Rechazado: son dos tipos distintos para el compilador |

## El tipo `option`, una alternativa estructural a `null`

`option` es él mismo un tipo variante, ya definido en la biblioteca estándar:

```ocaml
type 'a option = None | Some of 'a
```

```ocaml
let encontrar_usuario id =
  if id = 42 then Some "Alicia" else None

match encontrar_usuario 42 with
| Some nombre -> print_endline nombre
| None -> print_endline "Usuario no encontrado"
```

La diferencia con `None` en [Python](/?c=langages-de-programmation&s=python&p=python) (cf. capítulo [Las variables](/?c=langages-de-programmation&s=python&p=variables) para `is None`) es que el compilador **obliga** a tratar el caso `None`: el tipo de una función que puede no encontrar nada es explícitamente `string option`, nunca simplemente `string`. Es por tanto imposible olvidar verificar la ausencia de valor sin que el compilador lo señale, mientras que un [`NullPointerException`](https://docs.oracle.com/en/java/) o un `TypeError: 'NoneType' object is not subscriptable` en Python solo aparece en la ejecución, en el camino de código preciso que lo olvidó.

### Conservar el mejor candidato de una serie

Para retener el mejor valor visto hasta ahora, se guarda un `option` en una [referencia](/?c=langages&s=ocaml&p=immuabilite-et-fonctions-pures) (`ref`, una casilla modificable). `None` significa «todavía no hay valor».

```ocaml
let mejor = ref None                       (* no hace falta ninguna anotación *)

let proponer nombre puntos =
  match !mejor with                        (* ! lee el contenido de la casilla *)
  | None -> mejor := Some (nombre, puntos) (* primer candidato: se toma sin comparar *)
  | Some (_, anterior) ->
      if puntos > anterior then mejor := Some (nombre, puntos)  (* mejor: se sustituye *)

let () = proponer "Ana" 5                  (* Some ("Ana", 5) *)
let () = proponer "Bob" 8                  (* Some ("Bob", 8) *)
let () = proponer "Cid" 3                  (* sin cambios *)
```

El primer `proponer` fija el tipo de la casilla: `(string * int) option ref`. Con una serie vacía, se queda en `None`.

| Punto | Explicación |
|---|---|
| Un `int option` nunca sustituye a un `int` | `Some 8 + 1` se rechaza, aunque el valor esté presente: hace falta un `match` que trate `None` |
| `option` solo protege lo que envuelve | Un valor ligado a la puntuación (aquí el nombre) se guarda en el mismo `Some`; si no, hay que acordarse de actualizarlo a la vez |
| Variante: partir de una referencia muy grande o muy pequeña (`min_int`, el `int` más pequeño) | Funciona, pero el caso «no se ha encontrado nada» no se ve en el tipo |

## Las advertencias del compilador

Una **advertencia** señala un código sospechoso sin bloquear la compilación. Cada una tiene un número. Algunas están desactivadas al principio, y entonces el problema permanece invisible.

| Número | Señala | Solo con `ocamlc` |
|---|---|---|
| 8 | Un `match` no exhaustivo | Activada |
| 26 | Una variable local sin usar | Activada |
| 27 | Un parámetro o un patrón sin usar | Desactivada |
| 32 | Un valor nunca usado y no exportado por el archivo | Desactivada |
| 33 | Un `open` sin usar (`open` permite escribir los nombres de un módulo, un grupo de nombres, sin prefijo) | Desactivada |

La [variable de entorno](/?c=langages&s=bash&p=variables-denvironnement) (un ajuste que se transmite a los programas lanzados) [`OCAMLPARAM`](https://ocaml.org/manual/comp.html) añade opciones a cada llamada al compilador, incluidas las lanzadas por [`make`](/?c=langages&s=c&p=makefiles), una herramienta que encadena los comandos de construcción de un proyecto:

```bash
# _: valor vacío antes de los ajustes; w=+26+...: activa estas advertencias
OCAMLPARAM="_,w=+26+27+32+33" make
```

Un proyecto puede activar ajustes distintos de los de la tabla. Para ignorar voluntariamente un valor, llamarlo `_` o empezar su nombre con un guion bajo (`_alto`).

---

## Las trampas

| Trampa | Qué ocurre | Solución |
|---|---|---|
| Dejar un `match` no exhaustivo como simple advertencia | `Match_failure` en la ejecución cuando llega el caso olvidado | Convertir la advertencia 8 en error (opción `-w @8`) |
| Terminar con `_` por comodidad | Un constructor nuevo se absorbe sin advertencia | Enumerar los casos |
| Fiarse de la ausencia de advertencias | La 27 y la 33 están desactivadas solo con `ocamlc` | Activarlas |
| Actualizar un `option` sin el valor que lo acompaña | Ambos se contradicen | Guardarlos en el mismo `Some` |

## Buenas prácticas

- Activar la opción que convierte un `match` no exhaustivo en error de compilación.
- Usar `option` en lugar de un valor que podría estar ausente sin que el tipo lo señale.
- Dar a cada constructor solo los valores que su caso necesita.
- Anteponer `_` a un valor ignorado voluntariamente.

## Lo que hay que recordar

| Noción | Qué recordar |
|---|---|
| Tipo variante | Enumera todas las formas posibles de un valor: `type ... = \| ...` |
| `match ... with` | Descompone un valor y extrae sus datos |
| Exhaustividad | Un caso olvidado se señala antes de la ejecución |
| `option` | `Some` o `None`: sustituye a `null` y obliga a tratar la ausencia |
| Patrones | `_`, pares (`match a, b with`) y `let` también aceptan patrones |
