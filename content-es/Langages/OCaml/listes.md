---
order: 7
---

# Las listas

Una **lista** es una secuencia ordenada de valores del mismo tipo: las notas de un alumno, los nombres de un equipo, las líneas de un archivo. Es la forma de almacenamiento más habitual en OCaml. Los ejemplos se escriben en [`utop` o en un archivo `.ml`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative), dos maneras de probar código presentadas en el primer capítulo.

## Escribir una lista

Una lista se escribe entre corchetes, con los elementos separados por puntos y coma. Su [tipo](/?c=langages&s=ocaml&p=inference-de-types) (la familia de valores a la que pertenece) se lee al revés que en español: `int list` significa «lista de `int`», siendo `int` un número entero.

```ocaml
let notas = [10; 20; 30]        (* int list: enteros *)
let palabras = ["a"; "b"]       (* string list: string es el tipo de los textos *)
let vacia = []                  (* 'a list: lista vacía, el tipo de los elementos queda libre *)
let rejilla = [[1; 2]; [3]]     (* int list list: una lista de listas *)
```

El `'a` se lee «un tipo cualquiera»: una lista vacía puede convertirse en una lista de cualquier cosa.

| Escritura | Resultado | Por qué |
|---|---|---|
| `[10; 20; 30]` | `int list` de tres elementos | `;` separa los elementos |
| `[1, 2, 3]` | `(int * int * int) list` de **un solo** elemento | `,` fabrica una **tupla** (un paquete de valores pegados, aquí tres) |
| `[1; "dos"]` | Rechazado al comprobar los tipos | Todos los elementos tienen el mismo tipo |

La segunda línea es la trampa más frecuente cuando se viene de otro lenguaje: no aparece ningún error, pero la lista no contiene lo que se cree.

## Cómo está hecha una lista

Una lista es o bien vacía (`[]`), o bien una **celda** que guarda dos cosas: un elemento, llamado la **cabeza**, y el camino hacia el resto de la lista, llamado la **cola**.

```text
[10; 20; 30]

+----+---+      +----+---+      +----+---+
| 10 | o-+----> | 20 | o-+----> | 30 | o-+----> []
+----+---+      +----+---+      +----+---+
cabeza cola
```

El operador `::` (pronunciado «cons») fabrica una celda: pone un elemento delante de una lista. El operador `@` pega dos listas una detrás de otra. Ninguno de los dos modifica las listas de partida, porque los [valores no cambian](/?c=langages&s=ocaml&p=immuabilite-et-fonctions-pures).

```ocaml
let notas = 10 :: 20 :: 30 :: []   (* la misma lista que [10; 20; 30] *)
let mas = 5 :: notas               (* [5; 10; 20; 30]; notas sigue siendo [10; 20; 30] *)
let todo = notas @ [40; 50]        (* [10; 20; 30; 40; 50] *)
```

| Operación | Significado | Trabajo que requiere |
|---|---|---|
| `elemento :: lista` | Añade delante | Una sola celda creada, sea cual sea la longitud |
| `izquierda @ derecha` | Pega dos listas | Copia toda la lista de la izquierda |
| `lista :: elemento` | No existe | Rechazado: la derecha de `::` debe ser una lista |

Para construir una lista larga elemento a elemento, añadir delante con `::` cuesta, por tanto, mucho menos que repetir `lista @ [elemento]`, que lo copia todo cada vez. Esta cadena de celdas existe también en C, donde se fabrica a mano: las [listas enlazadas](/?c=langages&s=c&p=listes-chainees).

## Leer una lista

No se accede a un elemento por su número como en un **array** (una serie de casillas numeradas): `notas.(1)` y `notas[1]` se rechazan. Se parte del principio y se avanza de celda en celda. Las funciones del módulo `List` lo hacen por nosotros. `List` forma parte de la **biblioteca estándar** (el código que se entrega con OCaml), y la notación `List.length` se lee «la función `length` del [módulo](/?c=langages&s=ocaml&p=modules) `List`».

Los resultados de la tabla se refieren a `let notas = [10; 20; 30]`.

| Función | Devuelve | Ejemplo | Resultado |
|---|---|---|---|
| `List.length` | El número de elementos | `List.length notas` | `3` |
| `List.hd` | La cabeza | `List.hd notas` | `10` |
| `List.tl` | La cola | `List.tl notas` | `[20; 30]` |
| `List.nth` | El elemento de una posición, contando desde 0 | `List.nth notas 1` | `20` |
| `List.mem` | Verdadero si el valor está presente | `List.mem 20 notas` | `true` |
| `List.rev` | La lista al revés | `List.rev notas` | `[30; 20; 10]` |

`List.nth` no salta directamente a la posición pedida: recorre las celdas una a una. `List.length` recorre toda la lista.

Algunas peticiones no tienen respuesta. La función lanza entonces una **excepción**: una señal de error que detiene el programa si nada la intercepta.

```ocaml
let a = List.hd []               (* Exception: Failure "hd". : no hay cabeza que devolver *)
let b = List.nth [10; 20; 30] 5  (* Exception: Failure "nth". : la posición 5 no existe *)
```

La manera segura es mirar la forma de la lista con [`match`](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques), que compara un valor con formas posibles. `cabeza :: resto` designa una lista no vacía y da nombre a sus dos partes. El tipo [`option`](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques) (`Some valor` o `None`) permite responder «nada».

```ocaml
let primero lista =
  match lista with
  | [] -> None                          (* lista vacía: nada que devolver *)
  | cabeza :: _ -> Some cabeza          (* _: la cola no se usa aquí *)

let rec suma lista =                    (* rec: la función se llama a sí misma *)
  match lista with
  | [] -> 0                             (* ya no queda nada que sumar *)
  | cabeza :: resto -> cabeza + suma resto (* la cabeza más la suma de la cola *)

let () = print_endline (string_of_int (suma [10; 20; 30]))  (* muestra 60 *)
```

`string_of_int` convierte un entero en texto, que `print_endline` muestra. Una función que se llama a sí misma es [recursiva](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur).

## Las funciones sin nombre

Muchas funciones de `List` reciben otra función como argumento. Para una pequeña acción que solo se usa una vez, se escribe allí mismo, sin nombre, con `fun`.

```ocaml
let duplicar = fun n -> n * 2    (* n es el parámetro; después de ->: lo que hace la función *)
let constante = fun _ -> "hola"  (* _: el parámetro recibido se ignora *)
```

| Escritura | Se lee |
|---|---|
| `fun n -> n * 2` | La función que recibe `n` y devuelve `n * 2` |
| `fun _ -> "hola"` | La función que recibe un valor, lo ignora y devuelve `"hola"` |
| `let duplicar n = n * 2` | La misma que la primera, con nombre |

## `List.iter` o `List.map`

Las dos aplican una función a cada elemento, en orden. La diferencia está en lo que conservan. `List.iter` sirve para los **efectos** (lo que hace una función además de devolver un resultado, como mostrar) y solo devuelve [`()`, de tipo `unit`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative). `List.map` reúne los resultados en una lista nueva.

Estas son las dos llamadas en modo interactivo (el comando `ocaml` solo), donde `;;` termina la frase y la respuesta va a continuación.

```ocaml
List.iter (fun n -> print_endline (string_of_int n)) [10; 20; 30];;  (* una línea por nota *)
(* 10
   20
   30
   - : unit = () *)

List.map (fun n -> n * 2) [10; 20; 30];;   (* cada nota duplicada, guardada en una lista *)
(* - : int list = [20; 40; 60] *)
```

La respuesta `- : unit = ()` significa «un valor sin nombre, de tipo `unit`, que vale `()`».

| | `List.iter` | `List.map` |
|---|---|---|
| Tipo | `('a -> unit) -> 'a list -> unit` | `('a -> 'b) -> 'a list -> 'b list` |
| La función dada debe devolver | `()` | Cualquier valor |
| Resultado | `()` | Una lista de la misma longitud |
| Uso | Mostrar, escribir | Transformar |

En un tipo, `->` separa lo que una función recibe de lo que devuelve, y `'b` es un segundo tipo cualquiera. Dar a `List.iter` una función que calcula, como `fun n -> n * 2`, se rechaza (`This expression has type int but an expression was expected of type unit`). Para conservar una parte de los elementos (`List.filter`) o reducirlos a un solo valor (`List.fold_left`), véanse las [funciones de orden superior](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur).

## Comparar: `=` y `==`

OCaml tiene dos igualdades. `=` compara el **contenido** de los valores. `==` pregunta si los dos nombres designan **el mismo objeto en memoria**, la zona donde el programa guarda sus valores.

```ocaml
let a = [1]                  (* una primera lista *)
let b = [1]                  (* una segunda lista, con el mismo contenido *)
let c = a                    (* otro nombre para la primera, sin copia *)

let mismo_contenido = a = b  (* true *)
let mismo_objeto = a == b    (* false: dos listas fabricadas por separado *)
let mismo_nombre = a == c    (* true: c designa el objeto de a *)
```

| Igualdad | Contrario | Pregunta que hace |
|---|---|---|
| `=` | `<>` | ¿Son iguales los contenidos? |
| `==` | `!=` | ¿Es el mismo objeto? |

`==` sirve para descartar un elemento concreto entre elementos que se parecen. El ejemplo usa un [registro](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques), un valor hecho de campos con nombre: aquí dos bolas colocadas en el mismo sitio.

```ocaml
type bola = { x : int; y : int }       (* una bola: dos coordenadas *)

let primera = { x = 0; y = 0 }
let gemela = { x = 0; y = 0 }          (* mismo contenido, otro objeto *)
let bolas = [primera; gemela]

(* List.filter conserva los elementos para los que la función responde verdadero *)
let sin_contenido = List.filter (fun b -> b <> primera) bolas
let sin_objeto = List.filter (fun b -> b != primera) bolas

let () = print_endline (string_of_int (List.length sin_contenido))  (* muestra 0 *)
let () = print_endline (string_of_int (List.length sin_objeto))     (* muestra 1 *)
```

Con `<>`, desaparecen las dos bolas, porque tienen el mismo contenido. Con `!=`, solo se va `primera`.

`==` no sirve para los números: `1 == 1` responde `true` porque un entero pequeño no es un objeto separado en memoria, lo que no dice nada de los demás valores. `=` también tiene su límite: comparar dos funciones lanza `Invalid_argument "compare: functional value"`.

---

## Las trampas

| Trampa | Lo que pasa | Cómo evitarlo |
|---|---|---|
| Escribir `[1, 2, 3]` | Una lista de un solo trío, sin error | Separar con `;` |
| Llamar a `List.hd` o `List.nth` sin comprobar | Excepción `Failure` en una lista demasiado corta | Usar `match` |
| Repetir `lista @ [elemento]` | La lista se copia en cada añadido | Añadir delante con `::` y después `List.rev` una vez |
| Esperar que `::` modifique la lista | La lista antigua queda como estaba | Dar nombre a la lista nueva |
| Usar `==` para comparar contenidos | `false` entre dos listas idénticas | Usar `=` |
| Mezclar `!=` y `<>` | `!=` responde `true` para dos contenidos iguales pero distintos | Reservar `!=` para el caso «otro objeto» |

## Buenas prácticas

- Tratar primero la lista vacía en un `match`: es el caso que se olvida.
- Elegir `List.map` para obtener valores, `List.iter` para actuar.
- Usar `=` por defecto, `==` solo cuando importa la identidad del objeto, y anotarlo en un comentario.
- Elegir un [array](https://ocaml.org/manual/api/Array.html) cuando el programa lee a menudo por número.
- Consultar la [documentación del módulo `List`](https://ocaml.org/manual/api/List.html) antes de escribir la propia recursión.

## Lo que hay que recordar

| Noción | Para recordar |
|---|---|
| Lista | Secuencia ordenada de valores del mismo tipo: `[10; 20; 30]` es una `int list` |
| Estructura | Vacía, o una cabeza seguida de una cola; `::` añade delante, `@` pega |
| Lectura | Desde el principio, con `match` o las funciones de `List` |
| `fun n -> ...` | Una función sin nombre; `fun _ -> ...` ignora su parámetro |
| `iter` y `map` | `iter` actúa y devuelve `()`; `map` devuelve una lista nueva |
| `=` y `==` | Contenido frente a objeto |
