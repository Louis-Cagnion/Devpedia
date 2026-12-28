---
order: 1
---

# Programación funcional vs imperativa

## Ejecutar un archivo OCaml

Un programa OCaml se prueba de dos maneras, desde un [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal). Un **archivo** (nombre terminado en `.ml`) se ejecuta con el comando `ocaml`. [`utop`](https://github.com/ocaml-community/utop) es un **modo interactivo**: se escribe una frase y responde de inmediato.

| | `ocaml archivo.ml` | `utop` |
|---|---|---|
| Mostrar un valor | Ninguno sin pedirlo, por ejemplo con `print_endline` (mostrar un texto y pasar a la línea) | Automático: `- : int = 2` |
| `;;` | Innecesario aquí | Termina la frase y hace que se evalúe |

```ocaml
let total = 6 * 7                            (* calcula 42, no muestra nada *)
let () = print_endline (string_of_int total) (* convierte en texto y muestra 42 *)
```

Una respuesta como `val total : int = 42` («el nombre `total` designa el entero 42») la escribe `utop`, no forma parte del lenguaje: copiada en un archivo, provoca `Error: Syntax error`.

Un `;` solo no es un `;;`: anuncia que sigue otra expresión. Colocado tras `print_endline "a"` y seguido de un nuevo `let` al principio de una línea, da `Error: Syntax error`.

## Instrucciones contra expresiones

En C, [Python](/?c=langages-de-programmation&s=python&p=python) o [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript), un `if` es una **instrucción**: no produce ningún valor, solo dispara la ejecución de un bloque u otro.

```python
# Python: if es una instrucción, cada rama debe asignar explícitamente
if edad >= 18:
    mensaje = "mayor de edad"
else:
    mensaje = "menor de edad"
```

En OCaml, como en la gran mayoría de los lenguajes funcionales, `if` es una **expresión**: produce directamente un valor, como lo haría un operador ternario.

```ocaml
let mensaje = if edad >= 18 then "mayor de edad" else "menor de edad"
```

Esta idea se generaliza a todo el lenguaje: un bloque entero (delimitado por `let ... in`) es él mismo una expresión, cuyo valor es el de su última línea.

```ocaml
let resultado =
  let a = 2 in
  let b = 3 in
  a + b            (* resultado = 5: es el valor de todo el bloque *)
```

No existe por tanto, estructuralmente, ninguna distinción entre "lo que produce un valor" y "lo que ejecuta una acción": todo produce un valor, incluido `()` (*unit*, el equivalente de `void`) para una expresión ejecutada únicamente por su efecto.

## `unit`: el valor «nada útil que devolver»

`()` es el único valor del tipo `unit`. Una función a la que se llama por su **efecto** (lo que cambia fuera de su resultado: mostrar, escribir un archivo) lo devuelve. `print_endline` muestra el texto y devuelve `()`, no el número de caracteres escritos.

```ocaml
let resultado = print_endline "hola"      (* muestra hola; resultado vale () *)
let () = print_endline "fin"              (* exige que la parte derecha sea de tipo unit *)
let saludar () = print_endline "buenas"   (* tipo: unit -> unit *)
let () = saludar ()                       (* () como argumento: es la llamada la que muestra *)
```

`let () = e` sirve para ejecutar `e` comprobando que no quede ningún resultado olvidado: `let () = 5` se rechaza (`This expression has type int but an expression was expected of type unit`). El tipo `-> unit` dice que una función no devuelve nada útil, pero nada sobre el propio efecto.

| | `()` en OCaml | `void` en [C](/?c=langages&s=c&p=c) |
|---|---|---|
| Naturaleza | Un valor de verdad, de tipo `unit` | La ausencia de valor |
| Ligarlo a un nombre | Posible: `let x = ()` | Imposible |

## El `;` y el alcance de un `if`

`a; b` evalúa `a`, luego `b`, y vale `b`: el `;` encadena efectos. En `if c then a else b; d`, el `;` termina el `if`: solo `b` pertenece al `else`, y `d` se ejecuta en todos los casos.

```ocaml
let f c =                        (* c: un booleano, verdadero (true) o falso (false) *)
  if c then print_string "a"     (* print_string muestra sin pasar a la línea *)
  else print_string "b";         (* el ; cierra el if *)
  print_string "d"               (* siempre se ejecuta: f true muestra ad, f false bd *)

let g c =
  if c then print_string "a"
  else (print_string "b";        (* los paréntesis mantienen ambos dentro del else *)
        print_string "d")        (* g true muestra solo a *)

let h c =
  if c then print_string "a"
  else
    let x = "b" in               (* let ... in abarca todo lo que le sigue, ; incluido *)
    print_string x;
    print_string "d"             (* dentro del else: h true muestra solo a *)
```

| Forma en la rama | ¿Hacen falta paréntesis? |
|---|---|
| Una sola expresión | No |
| Varias expresiones separadas por `;` | Sí; de lo contrario lo que sigue se sale del `if` (en un `then`, el `else` posterior da `Syntax error`) |
| `else let x = ... in a; b` | No |

Un `if` sin `else` se comporta como `else ()`: su rama `then` debe ser por tanto de tipo `unit` (`if c then 5` se rechaza).

## Enlace contra mutación

`let x = 5` en OCaml no reserva un lugar de memoria reasignable: es un **enlace** (*binding*), que asocia el nombre `x` al valor `5` para el ámbito donde es visible. Reutilizar `let x = ...` no modifica nada, crea un nuevo nombre que oculta el anterior.

```ocaml
let x = 5 in
let x = x + 1 in  (* nuevo enlace, NO modifica el x anterior *)
print_int x       (* 6 *)
```

```python
# Python: x se reasigna, la misma variable cambia de valor
x = 5
x = x + 1
print(x)   # 6
```

El resultado mostrado es idéntico, pero el mecanismo difiere: en Python, una sola casilla de memoria cambió de contenido; en OCaml, un nuevo enlace simplemente tomó el relevo del anterior en el ámbito actual. OCaml propone una salida explícita cuando se necesita una casilla realmente mutable, la referencia (`ref`), profundizada en el capítulo sobre la inmutabilidad y las funciones puras.

## Varios parámetros y aplicación parcial

Una función de dos parámetros es en realidad una función de **un** parámetro que devuelve otra función. Proporcionar solo los primeros argumentos se llama **aplicación parcial**: se obtiene una función que espera los siguientes.

```ocaml
let por x y = x * y              (* tipo: int -> int -> int *)
let triplicar = por 3            (* x queda fijado en 3; tipo: int -> int *)
let doce = triplicar 4           (* y vale 4: doce = 12 *)

let dividir a b = a / b          (* división entera de a entre b *)
let dividir_diez = dividir 10    (* fija a, el número dividido, y no el divisor *)
let cinco = dividir_diez 2       (* 10 / 2 = 5 *)
```

Solo los **primeros** argumentos pueden fijarse así, en orden. Un argumento olvidado no provoca un error en el sitio: se obtiene una función en lugar de un número, que se rechaza más adelante.

```ocaml
let dividir a b = a / b
let total = dividir 10 + 1   (* rechazado: dividir 10 es una función, no un int *)
```

En [Python](/?c=langages&s=python&p=fonctions), una llamada incompleta es un error, y el equivalente de `por 3` se pide con [`functools.partial`](https://docs.python.org/3/library/functools.html#functools.partial):

```python
from functools import partial    # herramienta de la biblioteca estándar

def por(x, y):                   # función de dos parámetros
    return x * y

triplicar = partial(por, 3)      # fija x en 3
print(triplicar(4))              # 12
"a" + 8080                       # TypeError, solo cuando se ejecuta la línea
```

## Bucles contra recursión

Sin variable mutable por defecto, un bucle clásico (que se basa en un contador reasignado en cada vuelta) no tiene su lugar natural en estilo funcional. El reemplazo es la **recursión**: una función que se llama a sí misma, cada llamada llevando el equivalente de una vuelta de bucle.

```ocaml
(* Estilo imperativo: contador mutable, bucle for sobre un array *)
let suma_imperativa array =
  let total = ref 0 in
  for i = 0 to Array.length array - 1 do
    total := !total + array.(i)
  done;
  !total

(* Estilo funcional: recursion, ninguna variable mutable *)
let rec suma_funcional = function
  | [] -> 0
  | cabeza :: resto -> cabeza + suma_funcional resto
```

Ambos estilos coexisten en OCaml: `ref`, `for` y `while` existen realmente en el lenguaje, no es una simulación. El capítulo sobre la recursión y las funciones de orden superior detalla por qué la versión recursiva sigue siendo practicable incluso en listas grandes.

## Síntesis

| | Imperativo (C, Python, JS...) | Funcional (OCaml) |
|---|---|---|
| Unidad básica | Instrucción (ningún valor) | Expresión (siempre produce un valor) |
| Variables | Reasignables por defecto | Enlaces inmutables por defecto, mutación explícita vía `ref` |
| Repetición | Bucles (`for`, `while`) con contador mutable | Recursión, funciones de orden superior (`map`, `fold`) |
| Modelo mental | "Qué hacer, en qué orden" | "Qué valor, a partir de qué otros valores" |

Ningún estilo es estrictamente superior: el estilo imperativo a menudo encaja más naturalmente con un recurso que cambia realmente en el tiempo (el estado de una interfaz, una conexión de red), mientras que el estilo funcional destaca en transformaciones de datos puras. El resto de este tema detalla las razones concretas de esta ventaja en lugar de darla por sentada.

## Las trampas

| Trampa | Qué ocurre | Cómo evitarla |
|---|---|---|
| Tomar `let x = x + 1` por una reasignación | El `x` anterior no se modifica, solo se oculta en el ámbito siguiente | Usar `ref` si hace falta una casilla modificable |
| Esperar una salida de `ocaml archivo.ml` | Ningún valor se muestra solo | Llamar a `print_endline` |
| Escribir `d` tras `else b;` creyendo que está en el `else` | `d` se ejecuta siempre | Rodear `b; d` con paréntesis |
| Olvidar un argumento | Se obtiene una función y el error aparece más adelante | Leer el tipo anunciado en el error: una flecha `->` señala un argumento que falta |
| Creer que se fija el segundo argumento por aplicación parcial | Solo se fijan los primeros | Escribir una función: `let mitad a = dividir a 2` |

## Buenas prácticas

- Elegir el estilo según el problema: imperativo para un estado que cambia realmente en el tiempo, funcional para una transformación de datos pura.
- Empezar por `let () =` un efecto ejecutado en el primer nivel de un archivo: el compilador comprueba que no se olvide ningún resultado.
- Poner paréntesis en cuanto una rama de `if` contenga un `;`.

## Lo que hay que recordar

| Noción | Para recordar |
|---|---|
| Expresión | `if` y todo bloque `let ... in` producen un valor |
| Enlace | `let` crea un enlace inmutable, no una variable reasignable |
| Repetición | La recursión (`let rec`) reemplaza al bucle con contador modificable |
| `unit` | `()` es el valor de una expresión ejecutada por su efecto |
| `;` | Encadena dos expresiones y cierra un `if ... else` |
| Aplicación parcial | `por 3` es una función que espera el segundo argumento |
| Ejecutar un archivo | `ocaml archivo.ml` solo muestra lo que el código pide |
