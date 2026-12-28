---
order: 11
---

# Las excepciones

¿Qué debe devolver una división por cero? Ningún número sirve. Una **excepción** es una señal que interrumpe el cálculo en curso y sube hacia el código que llamó, hasta que alguien la **captura** (la trata). Si nadie lo hace, el programa se detiene.

## Lanzar y capturar

**Lanzar** una excepción es enviar esa señal con `raise`. `try ... with` la captura: cada línea después de `with` nombra una excepción y dice qué hacer, como en un [`match`](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques).

```ocaml
let dividir a b =
  if b = 0 then raise Division_by_zero            (* interrumpe aquí la función *)
  else a / b                                      (* caso normal *)

let () =
  try print_endline (string_of_int (dividir 10 0))   (* el cálculo vigilado *)
  with Division_by_zero ->                        (* solo esta excepción *)
    print_endline "división imposible"            (* lo que se ejecuta en su lugar *)
```

El programa muestra `división imposible`. `try` es una [expresión](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative): el valor del cálculo y el de cada captura tienen el mismo tipo. `try 1 with Not_found -> "x"` se rechaza.

## La subida

La excepción abandona las funciones una a una, sin ejecutar el resto de sus líneas.

```text
let () = try ... with          <- 3. capturada aquí: el programa continúa
   └─ partida                  <- 2. sin try: se atraviesa
        └─ dividir  (raise)    <- 1. la excepción sale
```

| | Valor devuelto | Excepción |
|---|---|---|
| Trayecto | Hacia la función que llamó | Hacia el primer `try` que la reconoce |
| Obligación del que llama | Usarlo o desecharlo | Ninguna, pero sin captura el programa se detiene |

## Las excepciones incluidas

| Excepción | La lanzan | Significado |
|---|---|---|
| `Not_found` | `List.assoc`, `List.find` | El elemento buscado no está |
| `Failure "texto"` | `failwith "texto"`, `int_of_string` | Una operación ha fallado |
| `Invalid_argument "texto"` | `invalid_arg "texto"`, `List.nth` con un índice negativo | Llamada con un valor que no tiene sentido |
| `Division_by_zero` | `/` y `mod` con enteros | Divisor nulo |
| `Match_failure` | Un [`match` incompleto](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques) | Caso olvidado |

`failwith` e `invalid_arg` nunca devuelven un valor: su tipo es cualquiera. Por eso sirven como último caso de un `match` que debe devolver otra cosa.

```ocaml
let f x =
  match x with
  | n when n > 0 -> sqrt (float n)                  (* when: condición adicional *)
  | _ -> invalid_arg "f: x debe ser positivo"       (* admitido donde se espera un float *)

let () = ignore (f (-1))                            (* ignore: desecha el resultado *)
```

En un archivo lanzado con el comando `ocaml`, la última línea muestra `Exception: Invalid_argument "f: x debe ser positivo".` y detiene el programa.

## Declarar excepciones propias

`exception` crea una señal nueva, cuyo nombre empieza por mayúscula y que puede llevar un valor con `of`.

```ocaml
exception Vida_insuficiente of int                  (* lleva un entero *)

let quitar vida dano =
  if dano > vida then raise (Vida_insuficiente vida)  (* transmite la vida restante *)
  else vida - dano

let () =
  match quitar 10 30 with
  | resto -> Printf.printf "quedan %d\n" resto      (* caso normal; %d: un entero *)
  | exception Vida_insuficiente v ->                (* un match también captura *)
      Printf.printf "demasiado daño, vida: %d\n" v
```

`Printf.printf` muestra un texto con huecos; `\n` salta de línea. El programa muestra `demasiado daño, vida: 10`.

| Forma | Cuándo usarla |
|---|---|
| `try e with ...` | El caso normal continúa tal cual |
| `match e with ... \| exception ...` | El resultado correcto también requiere un tratamiento |

## ¿Excepción u `option`?

El tipo [`option`](/?c=langages&s=ocaml&p=filtrage-par-motif-et-types-algebriques) guarda la ausencia en el resultado. Varias funciones existen en las dos formas.

```ocaml
let () =
  match List.assoc_opt "kiwi" ["manzana", 2] with (* busca el precio del kiwi *)
  | Some p -> print_endline (string_of_int p)     (* encontrado *)
  | None -> print_endline "desconocido"           (* ausente: se muestra esto *)
```

| | `option` | Excepción |
|---|---|---|
| El tipo anuncia el fallo | Sí (`int option`) | No |
| El compilador obliga a tratarlo | Sí | No |
| Conviene para | Una ausencia normal | Un error raro, tratado más arriba |

Una excepción olvidada no produce **ninguna advertencia**: una función puede lanzar `Vacio` y el programa compila sin decir nada, y luego se detiene al ejecutarse.

## Liberar lo que se ha abierto

`Fun.protect` ejecuta una acción de limpieza al final, tanto si el cálculo tiene éxito como si lanza una excepción.

```ocaml
let () =
  try
    Fun.protect
      ~finally:(fun () -> print_endline "recogido")   (* siempre se ejecuta *)
      (fun () -> raise Exit)                          (* el trabajo, que falla *)
  with Exit -> print_endline "capturado después"      (* Exit: una excepción incluida *)
```

El programa muestra `recogido` y luego `capturado después`. `~finally:` es un argumento con nombre, y `fun () -> ...` una [función sin nombre](/?c=langages&s=ocaml&p=listes).

## Las excepciones y las tareas Lwt

Una [tarea Lwt](/?c=langages&s=ocaml&p=lwt-et-evenements) puede fallar **más tarde**, después de salir del `try`. Este entonces no ve nada.

```ocaml
open Lwt.Syntax

let fracasar () =
  let* () = Lwt.pause () in              (* cede el control una vez *)
  failwith "fallado"                     (* falla después de la pausa *)

let defectuoso () =
  try fracasar ()                        (* el try ya se ha abandonado al fallar *)
  with Failure m -> print_endline m; Lwt.return ()

let correcto () =
  Lwt.catch
    (fun () -> fracasar ())              (* la tarea vigilada *)
    (function                            (* function: un match sobre el argumento *)
      | Failure m -> print_endline m; Lwt.return ()
      | e -> Lwt.reraise e)              (* las demás siguen subiendo *)
```

| Escritura | Fallo después de una pausa |
|---|---|
| `try ... with` alrededor de la llamada | No se captura |
| [`Lwt.catch`](https://ocsigen.org/lwt/latest/api/Lwt) | Se captura |

En el [JavaScript](/?c=langages&s=ocaml&p=client-javascript-avec-js-of-ocaml) que produce `js_of_ocaml`, una excepción no capturada en una tarea lanzada con `Lwt.async` muestra `Exception during Lwt.async`, y las demás tareas continúan.

## Comparar con C y C++

| | OCaml | [C++](/?c=langages&s=cpp&p=exceptions) | [C](/?c=langages&s=c&p=appels-systeme-et-descripteurs) |
|---|---|---|---|
| Lanzar | `raise` | `throw` | Ningún mecanismo: valor especial y `errno` |
| Capturar | `try ... with` | `try` / `catch` | Comprobar el valor devuelto |
| Error ignorado | El programa se detiene | El programa se detiene | El programa continúa con un valor falso |

`errno` es una variable donde C anota la causa del último error: nada obliga a leerla.

---

## Las trampas

| Trampa | Lo que pasa | Cómo evitarlo |
|---|---|---|
| `with _ -> ...` | Se traga todos los errores, incluso los bugs (fallos del programa) | Nombrar las excepciones esperadas |
| `_` colocado antes de otros casos | Los siguientes son inútiles (`Warning 11`) | `_` al final |
| `try` alrededor de una tarea Lwt | El fallo tardío no se captura | `Lwt.catch` |
| `match` después de un `->` que contiene un `try` | Los casos siguientes se asocian al `try` | Rodear el `try` con paréntesis |
| Confiar en el compilador | Ningún aviso para una excepción no capturada | Documentarla con [`@raise`](/?c=langages&s=ocaml&p=documentation-du-code) |

La trampa de los paréntesis, en código:

```ocaml
let g x tabla =
  match x with
  | 0 -> (try List.assoc 1 tabla with Not_found -> 0)   (* paréntesis: el try acaba aquí *)
  | _ -> 2                                              (* caso del match *)
```

## Buenas prácticas

- Preferir `option` cuando la ausencia es un caso normal.
- Capturar lo más concretamente posible, en el sitio que sabe qué hacer.
- Limpiar con `Fun.protect`.
- Para ver de dónde salió una excepción: compilar con `ocamlc -g` y lanzar con la variable de entorno (un ajuste transmitido al programa) `OCAMLRUNPARAM=b`.

## Lo que hay que recordar

| Noción | Para recordar |
|---|---|
| Excepción | Señal que sube hasta una captura; si no, el programa se detiene |
| `raise`, `try ... with` | Lanzar, capturar |
| `exception Nombre of tipo` | Declarar una |
| `failwith`, `invalid_arg` | Lanzar `Failure`, `Invalid_argument` |
| `Fun.protect` | Limpieza garantizada |
| `Lwt.catch` | Captura en una tarea |
