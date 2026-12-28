---
order: 8
---

# Los módulos

Cuando un programa crece, los nombres se amontonan: dos `velocidad`, tres `mostrar`. Un **módulo** guarda definiciones bajo un nombre común, como una carpeta guarda archivos. Ya ha usado uno: en `List.length`, `List` es el módulo de las [listas](/?c=langages&s=ocaml&p=listes).

## Crear un módulo

`module Nombre = struct ... end` define un módulo. Entre `struct` y `end` se escriben [`let`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative) corrientes. El nombre del módulo empieza **obligatoriamente por mayúscula**.

```ocaml
module Reglas = struct                      (* inicio del módulo Reglas *)
  let velocidad = 3                         (* un entero guardado en el módulo *)
  let avanzar posicion = posicion + velocidad (* en el módulo, velocidad se escribe sola *)
end                                         (* fin del módulo *)
```

Escrito en modo interactivo (el comando `ocaml` solo, que responde a cada frase terminada en `;;`), este módulo recibe la respuesta siguiente.

```text
module Reglas : sig val velocidad : int val avanzar : int -> int end
```

`sig ... end` es la **signatura** del módulo: la lista de los nombres que contiene con su [tipo](/?c=langages&s=ocaml&p=inference-de-types). `val velocidad : int` se lee «un nombre `velocidad`, un entero»; `int -> int` designa una función que recibe un entero y devuelve otro.

```text
Reglas
 +-- velocidad : int
 +-- avanzar : int -> int
```

## Acceder al contenido: el punto

Fuera del módulo, un nombre se escribe con el módulo delante, seguido de un punto.

```ocaml
let paso = Reglas.velocidad       (* 3 *)
let llegada = Reglas.avanzar 10   (* 13 *)
let error = velocidad             (* rechazado: Error: Unbound value velocidad *)
```

`Unbound value velocidad` significa «ningún valor lleva el nombre `velocidad` aquí»: sin prefijo, el compilador (el programa que verifica y traduce el código) no mira dentro de `Reglas`.

| Lugar | Escritura | Resultado |
|---|---|---|
| Dentro del módulo | `velocidad` | Aceptado |
| Fuera del módulo | `Reglas.velocidad` | Aceptado |
| Fuera del módulo | `velocidad` | `Unbound value velocidad` |

## `open`: escribir los nombres sin prefijo

`open Reglas` permite usar todos los nombres del módulo sin prefijo, **a partir de esa línea**.

```ocaml
open Reglas                        (* abre el módulo *)

let llegada = avanzar velocidad    (* 6: avanzar 3 *)
```

### `open` puede ocultar un nombre sin avisar

Un nombre ya definido en el archivo queda **enmascarado** (oculto por una nueva definición del mismo nombre) cuando el módulo abierto contiene ese nombre. Con los ajustes por defecto no hay error ni advertencia.

```ocaml
module Reglas = struct
  let velocidad = 3
end

let velocidad = 1                                     (* el nombre del archivo *)
open Reglas                                           (* trae otra velocidad *)

let () = print_endline (string_of_int velocidad)      (* muestra 3, y no 1 *)
```

`let () = ...` ejecuta una acción en el primer nivel del archivo, como se explica con [`unit`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative). El principio es el de un segundo `let velocidad`: gana la última definición leída.

| Orden de las líneas | `velocidad` vale |
|---|---|
| `let velocidad = 1` y luego `open Reglas` | `3`: el módulo enmascara el nombre del archivo |
| `open Reglas` y luego `let velocidad = 1` | `1`: el `let` enmascara el nombre del módulo |

El enmascaramiento afecta también a los módulos que vienen con OCaml. `Float`, el módulo de los [números de coma flotante](/?c=donnees&s=representation-des-donnees&p=nombres-flottants), define su propio `abs` (valor absoluto: el número sin su signo).

```ocaml
open Float            (* trae el abs de los números de coma flotante *)

let n = abs (-5)      (* rechazado: abs espera ahora un float, no un int *)
```

Una **advertencia** es un mensaje del compilador que señala un código sospechoso sin rechazarlo. La de este enmascaramiento tiene el número 44 y está desactivada por defecto. La opción `-w +44` la activa con `ocamlc`, el comando que compila un archivo.

```bash
ocamlc -w +44 -o juego juego.ml   # -w +44: activa la advertencia; -o: nombre del programa
```

En el archivo del ejemplo `velocidad`, el mensaje empieza por `Warning 44 [open-shadow-identifier]` y termina con `this open statement shadows the value identifier velocidad (which is later used)`: «este `open` enmascara el valor `velocidad`, usado después». Los demás números se presentan con las [advertencias](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques).

### Limitar el alcance

El **alcance** de un nombre es la parte del código donde se puede usar. Varias escrituras evitan abrir todo el archivo.

```ocaml
let a = Reglas.(avanzar velocidad)             (* nombres abiertos entre los paréntesis: 6 *)
let b = let open Reglas in avanzar velocidad   (* abiertos en toda la expresión: 6 *)

module R = Reglas                              (* R: un nombre corto para el mismo módulo *)
let c = R.avanzar 0                            (* 3 *)
```

| Escritura | Alcance de los nombres abiertos | Cuándo usarla |
|---|---|---|
| `Reglas.velocidad` | Ninguna apertura | Por defecto |
| `Reglas.( ... )` | Entre los paréntesis | Una fórmula que repite el prefijo |
| `let open Reglas in ...` | La expresión que sigue a `in` | El cuerpo de una función |
| `module R = Reglas` | Ninguna apertura: prefijo corto | Un nombre de módulo largo |
| `open Reglas` | Todo el resto del archivo | Un módulo pensado para abrirse |

## Un archivo es un módulo

Cada archivo `.ml` forma por sí solo un módulo, que lleva su nombre con mayúscula: el contenido de `reglas.ml` se alcanza con `Reglas`. No hace falta ningún `struct ... end`.

El archivo `reglas.ml` contiene las definiciones.

```ocaml
let velocidad = 3                             (* se leerá como Reglas.velocidad *)
let avanzar posicion = posicion + velocidad   (* se leerá como Reglas.avanzar *)
```

El archivo `juego.ml`, en la misma carpeta, las usa.

```ocaml
let () = print_endline (string_of_int (Reglas.avanzar 10))   (* muestra 13 *)
```

Se compilan juntos desde una [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal). El archivo del que se depende se coloca **primero**.

```bash
ocamlc -o juego reglas.ml juego.ml   # compila los dos archivos en el programa juego
./juego                              # lanza el programa: muestra 13
```

| Comando | Resultado |
|---|---|
| `ocamlc -o juego reglas.ml juego.ml` | Se produce el programa `juego` |
| `ocamlc -o juego juego.ml reglas.ml` | `Error: Unbound module Reglas`: aún no está compilado cuando se lee `juego.ml` |
| `ocaml juego.ml` | `Error: Unbound module Reglas`: este comando no va a buscar `reglas.ml` |

La compilación escribe además archivos intermedios junto a las fuentes (`.cmi` y `.cmo`), que se pueden borrar: se volverán a crear.

## Módulo, `struct` de C, `import` de Python

La palabra `struct` existe también en C, con otro sentido. Una [`struct` de C](/?c=langages&s=c&p=variables#las-estructuras-struct) describe la forma de un dato; un módulo OCaml guarda definiciones.

| | Módulo OCaml | `struct` de C |
|---|---|---|
| Contiene | Valores, funciones, tipos, otros módulos | Campos (las casillas de un dato) |
| Acceso | `Reglas.velocidad` | `reglas.velocidad`, sobre una variable de ese tipo |
| Escritura sin prefijo | `open` | Ningún equivalente |

Lo que en OCaml se parece a la `struct` de C es el [registro](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques), un tipo con campos con nombre. En Python, `open` se acerca a [`from module import *`](/?c=langages&s=python&p=modules-et-environnements), que también puede sustituir nombres sin decirlo.

---

## Las trampas

| Trampa | Lo que pasa | Cómo evitarlo |
|---|---|---|
| Escribir un nombre del módulo sin prefijo | `Unbound value` | Escribir `Reglas.velocidad` |
| Nombrar un módulo en minúscula | `Error: Syntax error` | Empezar por mayúscula |
| `open` después de un `let` con el mismo nombre | El nombre del archivo queda enmascarado en silencio | Usar el prefijo, o activar la advertencia 44 |
| `open Float` para una sola función | `abs` cambia de tipo | `Float.nombre`, o una apertura local |
| Compilar los archivos en desorden | `Unbound module` | Colocar primero el archivo que usan los demás |

## Buenas prácticas

- Escribir el prefijo por defecto: el lector ve de dónde viene cada nombre.
- Preferir `Reglas.( ... )` o `let open` a un `open` de todo el archivo.
- Guardar juntas las definiciones de un mismo tema, en un módulo con el nombre de ese tema.
- Leer la [documentación oficial sobre los módulos](https://ocaml.org/manual/moduleexamples.html) para ir más allá: signaturas escritas a mano y módulos parametrizados.

## Lo que hay que recordar

| Noción | Para recordar |
|---|---|
| Módulo | Definiciones guardadas bajo un nombre con mayúscula: `module Reglas = struct ... end` |
| Acceso | `Reglas.velocidad`; `velocidad` sola es desconocida fuera del módulo |
| `open` | Nombres sin prefijo, pero con posible enmascaramiento silencioso |
| Apertura local | `Reglas.( ... )` y `let open Reglas in` |
| Archivo | `reglas.ml` es el módulo `Reglas` |
| Signatura | `sig ... end` lista los nombres y sus tipos |
