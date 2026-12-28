---
order: 5
---

# La inferencia de tipos

## Estático, pero sin anotaciones

OCaml es de **tipado estático**: cada expresión tiene un tipo fijado de una vez por todas, verificado incluso antes de la ejecución, como en [C](/?c=langages-de-programmation&s=c&p=c) (cf. capítulo [Las variables y tipos de datos](/?c=langages-de-programmation&s=c&p=variables)). A diferencia de C, este tipo casi nunca necesita escribirse explícitamente:

```ocaml
let suma x y = x + y
(* el compilador deduce solo: suma : int -> int -> int *)
```

El uso de `+` (reservado a los enteros en OCaml; `+.` es la suma flotante) basta al compilador para deducir que `x` e `y` son `int`, y por tanto que `suma` también devuelve uno. No se escribió ninguna anotación, y sin embargo el tipado es tan estricto como en C: llamar a `suma 1 "dos"` es un error detectado en la compilación, nunca en la ejecución.

## Cómo procede la inferencia

El mecanismo (el [algoritmo de Hindley-Milner](https://en.wikipedia.org/wiki/Hindley%E2%80%93Milner_type_system)) parte de cada expresión y plantea restricciones sobre los tipos de sus subexpresiones, luego resuelve el conjunto del sistema de restricciones para todo el programa:

```ocaml
let doble x = x + x
(* '+' impone: x es int, y el resultado es int *)
(* -> doble : int -> int *)

let aplicar_dos_veces f x = f (f x)
(* f debe aceptar el tipo que devuelve -- ninguna restriccion fija CUAL *)
(* -> aplicar_dos_veces : ('a -> 'a) -> 'a -> 'a *)
```

El segundo ejemplo ilustra el **polimorfismo paramétrico**: `'a` significa "un tipo cualquiera, a determinar según la llamada", la misma idea que un template [C++](/?c=langages-de-programmation&s=cpp&p=cpp) (cf. capítulo [Las plantillas](/?c=langages-de-programmation&s=cpp&p=templates)), pero resuelta automáticamente por inferencia en lugar de declarada explícitamente en cada uso (`template<typename T>`).

## Enteros y flotantes: ninguna conversión automática

Un **entero** (`int`) no tiene parte decimal; un [**flotante**](/?c=donnees&s=representation-des-donnees&p=nombres-flottants) (`float`) es un número con decimales, escrito con un punto (`3.0` o `3.`). OCaml nunca pasa de uno a otro por sí solo, y cada tipo tiene sus operadores: los de los flotantes llevan un punto.

| Operación | Enteros | Flotantes |
|---|---|---|
| Suma, resta | `+`, `-` | `+.`, `-.` |
| Multiplicación, división | `*`, `/` | `*.`, `/.` |
| Valor absoluto (el número sin su signo) | `abs` | `abs_float` |

`0.2 /. 0.85` se acepta; `0.2 / 0.85` se rechaza (`This expression has type float but an expression was expected of type int`), igual que `1 + 2.0`.

```ocaml
let a = float_of_int 3         (* de entero a flotante: 3. *)
let b = float 3                (* la misma función, nombre más corto: 3. *)
let c = int_of_float 3.7       (* de flotante a entero, sin la parte decimal: 3 *)
let d = sqrt 9.0               (* raíz cuadrada: 3., porque 3. por 3. da 9. *)
let e = 3.0 ** 2.0             (* potencia, aquí 3 al cuadrado: 9. *)
let f = hypot 3.0 4.0          (* hipotenusa de un triángulo rectángulo de catetos 3 y 4: 5. *)
let g = abs (-5)               (* 5; los paréntesis son obligatorios *)
let h = abs_float (-2.5)       (* 2.5 *)
```

Sin los paréntesis, `abs -5` se lee «`abs` menos 5», una resta entre una función y un entero, y el compilador la rechaza.

## Comparado con el tipado dinámico y el tipado gradual

| | [C](/?c=langages-de-programmation&s=c&p=c) | [Python](/?c=langages-de-programmation&s=python&p=python) (anotaciones) | OCaml |
|---|---|---|---|
| Verificación | En la compilación | A elección: nunca, o vía un [verificador externo](/?c=langages-de-programmation&s=python&p=typage-avec-annotations) (`mypy`) | En la compilación, sistemáticamente |
| Anotación requerida | Siempre (`int x`) | Opcional | Nunca (deducida) |

Python (cf. capítulo [El tipado con anotaciones](/?c=langages-de-programmation&s=python&p=typage-avec-annotations)) permite añadir indicaciones de tipo a posteriori, verificadas por una herramienta separada que sigue siendo facultativa: el programa se ejecuta incluso si esas anotaciones son falsas o están ausentes. En OCaml, no existe un modo "sin verificación": un programa cuyos tipos no concuerdan simplemente no compila, y por tanto nunca puede llegar a la ejecución con una incoherencia de tipo.

## Una red de seguridad, no una restricción de verbosidad

La idea preconcebida sobre los lenguajes de tipado estático es que obligan a escribir más: es cierto en [C](/?c=langages-de-programmation&s=c&p=c), donde cada variable lleva su tipo. La inferencia disocia ambas cosas: el rigor del tipado estático (errores de tipo detectados antes de la ejecución, incluso en código nunca ejecutado durante los tests) sin el coste de tecleo que habitualmente se le asocia.

## Cuándo escribir un tipo uno mismo

Se puede **anotar** un parámetro, es decir, escribir su tipo después de `:`. Esto no añade ninguna verificación cuando el cuerpo de la función ya impone ese tipo. La anotación resulta útil cuando nada lo impone.

```ocaml
let area (a : int) (h : int) = a * h   (* anotaciones sin efecto: * ya impone int *)
let area_corta a h = a * h             (* mismo tipo: int -> int -> int *)

let primero a b = a                    (* nada se impone: 'a -> 'b -> 'a *)
let texto = primero "x" "y"            (* aceptado: "x" *)

let primer_entero (a : int) b = a      (* tipo: int -> 'a -> int *)
let rechazo = primer_entero "x" "y"    (* rechazado: "x" no es un int *)
```

El momento del rechazo depende de la forma de lanzar el archivo:

| Comando | Efecto de un error de tipo en la línea 2 |
|---|---|
| `ocaml archivo.ml` | La línea 1 se ejecuta, luego la línea 2 se rechaza y no se ejecuta |
| `ocamlc archivo.ml` (el compilador, que produce un programa) | No se produce ningún programa utilizable: no se ejecuta nada |

---

## Las trampas

| Trampa | Qué ocurre | Solución |
|---|---|---|
| Creer que un lenguaje sin anotaciones se tipa en la ejecución | OCaml verifica todos los tipos antes de ejecutar, sin excepción | Leer los tipos que el compilador anuncia |
| Mezclar entero y flotante (`1 + 2.0`) | El compilador lo rechaza | Convertir con `float_of_int` o `int_of_float`, y usar los operadores con punto |
| Escribir `abs -5` | Se lee como una resta, se rechaza | Escribir `abs (-5)` |
| Añadir anotaciones para «asegurar» un cuerpo que ya impone el tipo | Ninguna verificación de más | Anotar solo cuando el tipo quedaría demasiado general |
| Con `ocaml archivo.ml`, creer que un error de tipo lo impide todo | Las líneas anteriores ya se han ejecutado | Compilar antes de lanzar cuando un comienzo de ejecución sería molesto |

## Buenas prácticas

- Dejar que el compilador infiera los tipos en lugar de anotarlos sistemáticamente.
- Anotar puntualmente: para documentar una firma compleja, o restringir una función demasiado general.

## Lo que hay que recordar

| Noción | Qué recordar |
|---|---|
| Tipado | Estático y deducido sin anotaciones (algoritmo de Hindley-Milner): el rigor sin el coste de tecleo |
| Polimorfismo paramétrico | `'a`: función válida para cualquier tipo, resuelta automáticamente |
| Enteros y flotantes | Ninguna conversión automática; operadores distintos (`+` y `+.`) |
| Anotación | Facultativa; útil cuando el cuerpo no impone nada |
