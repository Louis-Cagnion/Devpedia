---
order: 9
---

# Las tareas Lwt y los eventos del navegador

Diez personajes avanzan por la pantalla mientras el jugador atrapa uno con el ratón. Sin embargo, un programa OCaml solo ejecuta una línea cada vez: **Lwt** le permite llevar varias actividades cortándolas en pasitos. Este capítulo muestra cómo lanzarlas, ponerlas en pausa y esperar un gesto del jugador.

## El decorado: OCaml en el navegador

El **navegador** es el programa que muestra las páginas web (Firefox, Chrome). No ejecuta OCaml, sino otro lenguaje, [JavaScript](/?c=langages&s=javascript&p=javascript). Por eso la herramienta [`js_of_ocaml`](https://ocsigen.org/js_of_ocaml/) traduce el programa OCaml a JavaScript.

| Nombre | Función |
|---|---|
| **Biblioteca** | Código ya escrito por otros, que el programa usa |
| [`Lwt`](https://ocsigen.org/lwt/) | Biblioteca de tareas |
| `js_of_ocaml` | Traductor de OCaml a JavaScript |
| `js_of_ocaml-lwt` | Las funciones Lwt propias del navegador: pausas y eventos |
| [`opam`](https://opam.ocaml.org) | La herramienta que instala las bibliotecas OCaml |

Los comandos siguientes se escriben en una [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal), en la carpeta que contiene el archivo `page.ml`.

```bash
opam install lwt js_of_ocaml js_of_ocaml-lwt   # instala las tres bibliotecas
# traduce page.ml a un archivo intermedio, page.byte
ocamlfind ocamlc -package js_of_ocaml-lwt -linkpkg -o page.byte page.ml
js_of_ocaml page.byte -o page.js               # traduce ese archivo a JavaScript
```

`ocamlfind` encuentra las bibliotecas nombradas después de `-package`, y `-linkpkg` las une al resultado. La página web, escrita en [HTML](/?c=langages&s=html&p=html), carga después `page.js`. Está hecha de **elementos**: un texto, un botón, una imagen.

```html
<div id="caja">Atrápame</div>        <!-- un elemento de la página, llamado caja -->
<script src="page.js"></script>      <!-- carga el programa, después del elemento -->
```

En el navegador, `print_endline` escribe en la **consola**, un panel de las herramientas de desarrollo (tecla `F12`) reservado a los mensajes del programa.

## Un solo hilo para todas las tareas

Un **hilo de ejecución** ([thread](/?c=langages&s=c&p=threads) en inglés) es una serie de instrucciones ejecutadas una tras otra. Una página web solo tiene uno, como se explica con [JavaScript](/?c=langages&s=javascript&p=asynchrone).

Una **tarea** Lwt es una actividad que gestiona la biblioteca, y no el sistema (el programa que hace funcionar la máquina). Lwt significa *light-weight threads*, «hilos ligeros»: una tarea cuesta poco de crear, haya diez o diez mil. Todas comparten el mismo hilo.

| | Hilo del sistema | Tarea Lwt |
|---|---|---|
| Quién decide cuándo cambiar | El sistema, en cualquier momento | La tarea, cuando se pone en pausa |
| Ejecución en el mismo instante | Posible | Nunca en una página |

Es como un cocinero solo ante varias cazuelas: remueve una y, mientras se cuece a fuego lento, pasa a la siguiente.

```text
hilo único: [A: paso 1][B: paso 1]   libre   [A: paso 2][B: paso 2]   libre
                       ↑                     ↑
              A y luego B se ponen en pausa: el hilo se cede
```

## Lanzar una tarea y ponerla en pausa

```ocaml
open Js_of_ocaml_lwt                   (* da acceso a Lwt_js *)
open Lwt.Syntax                        (* activa la escritura let* *)

let rec caminar nombre paso =          (* rec: la función se llama a sí misma *)
  if paso > 3 then Lwt.return ()       (* fin: una tarea ya terminada *)
  else (
    print_endline (nombre ^ ": paso " ^ string_of_int paso);   (* ^ pega dos textos *)
    let* () = Lwt_js.sleep 0.2 in      (* pausa de 0,2 segundos *)
    caminar nombre (paso + 1))         (* lo que sigue, tras la pausa *)

let () =
  Lwt.async (fun () -> caminar "A" 1); (* lanza A sin esperar a que termine *)
  Lwt.async (fun () -> caminar "B" 1); (* lanza B a su vez *)
  print_endline "las dos están lanzadas"
```

`fun () -> ...` es una función sin nombre, que [`Lwt.async`](https://ocsigen.org/lwt/latest/api/Lwt) se encarga de llamar. `let rec` introduce la [recursión](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur), que aquí sustituye al bucle. Este programa muestra:

```text
A: paso 1
B: paso 1
las dos están lanzadas
A: paso 2
B: paso 2
A: paso 3
B: paso 3
```

`A` avanza hasta su primera pausa, y entonces `Lwt.async` devuelve el control a la línea siguiente, que lanza `B`. Las dos caminatas parecen simultáneas, cuando en realidad alternan pasos muy cortos separados por pausas.

### `unit` y `unit Lwt.t`

[`()`, de tipo `unit`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative), es el valor «nada útil». `unit Lwt.t` es una tarea que **producirá** `()` más tarde. La diferencia es la que hay entre un plato y el ticket con el que se podrá recoger.

| Escritura | Tipo | Significado |
|---|---|---|
| `()` | `unit` | El valor, de inmediato |
| `Lwt.return ()` | `unit Lwt.t` | Una tarea ya terminada |
| `Lwt_js.sleep 0.2` | `unit Lwt.t` | Una tarea que termina en 0,2 segundos |

`let* x = tarea in lo_siguiente` espera a que termine `tarea`, guarda su resultado en `x` y luego ejecuta `lo_siguiente`. Lo que sigue debe ser también una tarea.

```ocaml
let pausa () =
  let* () = Lwt_js.sleep 0.2 in   (* espera a que termine la pausa *)
  print_endline "hecho"           (* rechazado: esto es un unit, no una tarea *)
```

El compilador (el programa que verifica y traduce el código) responde `This expression has type unit but an expression was expected of type 'a Lwt.t`. Hay que añadir `; Lwt.return ()` a la última línea. Aquí, `'a` significa «cualquier [tipo](/?c=langages&s=ocaml&p=inference-de-types)».

| Construcción | Regla |
|---|---|
| `a; b` | Ejecuta `a` (un `unit`) y luego `b`; el conjunto tiene el tipo de `b` |
| `if c then x else y` | `x` e `y` tienen el mismo tipo: dos tareas o dos valores |
| `if c then x` sin `else` | Equivale a `else ()`: `x` debe ser un `unit` |
| `let* () = tarea in siguiente` | `siguiente` es una tarea |

## Trampa: la tarea que nunca cede el control

Lwt no interrumpe nunca una tarea: esta conserva el hilo hasta una espera de verdad. Esta es la caminata sin pausa.

```ocaml
let rec caminar () =
  print_endline "un paso";  (* ninguna espera entre dos vueltas *)
  caminar ()                (* vuelve a empezar enseguida, sin fin *)
```

El bucle no se detiene: las demás tareas nunca se crean ni se reanudan, y el navegador ya no puede dibujar la página. Parece congelada.

| Escritura | ¿Se cede el control? |
|---|---|
| `let* () = Lwt_js.sleep 0.2 in` | Sí, durante 0,2 segundos |
| `let* () = Lwt.return () in` | No: la tarea ya está terminada, lo siguiente continúa enseguida |
| `Lwt_js.sleep 0.2;` sin `let*` | No: la pausa se crea, pero nadie la espera |

La última escritura compila, con la advertencia `Warning 10 [non-unit-statement]: this expression should have type unit`: no la pase por alto.

## Detener una tarea

Un bucle recursivo se detiene cuando una de sus ramas no se vuelve a llamar y devuelve `Lwt.return ()`, como `caminar` tras el tercer paso. [`Lwt.cancel`](https://ocsigen.org/lwt/latest/api/Lwt) lo detiene desde fuera.

```ocaml
let rec contar n =
  print_endline ("vuelta " ^ string_of_int n);
  let* () = Lwt_js.sleep 0.2 in      (* punto en el que puede actuar la detención *)
  contar (n + 1)                     (* ninguna rama de salida *)

let () =
  let tarea = contar 1 in            (* lanza el contador y guarda la tarea *)
  Lwt.async (fun () ->
    let* () = Lwt_js.sleep 0.5 in    (* deja pasar 0,5 segundos *)
    Lwt.cancel tarea;                (* anula la tarea *)
    print_endline "contador detenido";
    Lwt.return ())
```

El resultado es `vuelta 1`, `vuelta 2`, `vuelta 3` y luego `contador detenido`. La documentación de Lwt aconseja evitar `Lwt.cancel` cuando basta con una condición de parada dentro de la tarea.

## Esperar un evento: `Lwt_js_events`

Un **evento** es un hecho que el navigador señala: botón del ratón pulsado (`mousedown`), soltado (`mouseup`), ratón movido (`mousemove`). Su funcionamiento se detalla con [JavaScript](/?c=langages&s=javascript&p=dom-et-evenements). El [módulo](/?c=langages&s=ocaml&p=modules) [`Lwt_js_events`](https://ocsigen.org/js_of_ocaml/latest/api/js_of_ocaml-lwt/Js_of_ocaml_lwt/Lwt_js_events) los transforma en tareas.

| Función | Lo que hace | ¿Se detiene sola? |
|---|---|---|
| `mousedown element` | Espera la próxima pulsación | Sí, tras un evento |
| `mouseup element` | Espera la próxima vez que se suelte | Sí, tras un evento |
| `mousemoves element f` | Llama a `f` en cada desplazamiento | No, nunca |

La `s` final lo cambia todo: sin ella, una espera única; con ella, un bucle. Mientras se ejecuta `f`, `mousemoves` ignora los nuevos desplazamientos.

### Seguir un arrastre

Un **arrastre** consiste en pulsar, mover el ratón y soltar. Una **bandera** (una casilla verdadera o falsa) recuerda si el botón está pulsado. Se guarda en una [referencia](/?c=langages&s=ocaml&p=immuabilite-et-fonctions-pures): `:=` la modifica, `!` la lee.

```ocaml
open Js_of_ocaml                       (* da acceso a Dom_html, los objetos de la página *)
open Js_of_ocaml_lwt                   (* da acceso a Lwt_js_events *)
open Lwt.Syntax

let pulsado = ref false                (* la bandera: botón suelto al principio *)

let rec seguir_pulsaciones elemento =
  let* _ = Lwt_js_events.mousedown elemento in           (* _: evento ignorado *)
  pulsado := true;                                       (* levanta la bandera *)
  let* _ = Lwt_js_events.mouseup Dom_html.document in    (* en toda la página *)
  pulsado := false;                                      (* baja la bandera *)
  seguir_pulsaciones elemento                            (* espera la pulsación siguiente *)

let instalar elemento =
  Lwt.async (fun () -> seguir_pulsaciones elemento);
  Lwt.async (fun () ->                                   (* un solo bucle *)
    Lwt_js_events.mousemoves Dom_html.document (fun _evento _bucle ->
      if !pulsado then print_endline "arrastre";         (* actúa si el botón está pulsado *)
      Lwt.return ()))                                    (* la función devuelve una tarea *)

let () = instalar (Dom_html.getElementById "caja")       (* el elemento de la página *)
```

`_evento` y `_bucle` son los dos valores que `mousemoves` proporciona a la función: la descripción del evento y el propio bucle. El guion bajo inicial indica que no se usan.

`Dom_html.document` designa la página entera. El ratón puede salirse del elemento durante el arrastre: al soltar fuera de él, el evento no llegaría nunca a su escucha, la bandera quedaría levantada y el elemento seguiría pegado al ratón.

### ¿Evento o temporizador?

| Necesidad | Espera | Ejemplo |
|---|---|---|
| Un gesto del jugador, en un momento imprevisible | Un evento | Pulsar, soltar |
| Un trabajo a intervalos regulares, sin el jugador | `Lwt_js.sleep` | Caminata de los personajes |

Un elemento retirado de la página ya no recibe gestos: la tarea que espera su evento queda suspendida para siempre. No consume nada, y solo `Lwt.cancel` la detiene desde fuera.

### La alternativa: la función de retrollamada

También se puede entregar al navegador una función a la que llamará en cada evento (un *callback*, o función de retrollamada), registrada una sola vez.

```ocaml
let registrar elemento =
  ignore                                        (* desecha el identificador devuelto *)
    (Dom_html.addEventListener
       elemento                                 (* el elemento escuchado *)
       Dom_html.Event.mousedown                 (* el tipo de evento *)
       (Dom_html.handler (fun _ ->              (* la función de retrollamada *)
          pulsado := true;
          Js._true))                            (* mantiene el comportamiento habitual *)
       Js._false)                               (* escucha corriente, sin "captura" *)
```

La [captura](/?c=langages&s=javascript&p=dom-et-evenements) es otra fase de escucha, inútil aquí.

| | Serie de `let*` | Función de retrollamada |
|---|---|---|
| «¿Por dónde vamos?» | La línea que está esperando | Una variable que hay que mantener |
| Pulsar y luego soltar | Una sola función, en orden | Varias funciones |
| Después de cada gesto | Relanzar por recursión | Nada que relanzar |

## Trampa: apilar las escuchas

Cada espera registra su propio **escuchador** (una función a la que el navegador avisa) en el destino. `mousedown` retira el suyo al llegar el evento. Pero dos esperas en curso reaccionan las dos a la misma pulsación.

```ocaml
let rec defectuoso elemento =
  let* _ = Lwt_js_events.mousedown elemento in
  Lwt.async (fun () ->                  (* un bucle nuevo en CADA pulsación *)
    Lwt_js_events.mousemoves elemento (fun _ _ ->
      if !pulsado then print_endline "arrastre";   (* muda, pero viva *)
      Lwt.return ()));
  defectuoso elemento
```

Tras tres pulsaciones, tres bucles escuchan los desplazamientos. El `if` solo los hace mudos, sin detenerlos.

| Pulsaciones | Versión `defectuoso` | Versión `instalar` |
|---|---|---|
| 1 | 1 bucle | 1 bucle |
| 3 | 3 bucles | 1 bucle |
| 100 | 100 bucles | 1 bucle |

## Un ajuste compartido por varias tareas

Una referencia definida a nivel del archivo es común a todas las tareas. Quien la modifica cambia la velocidad de su evolución.

```ocaml
let velocidad = ref 1.0             (* ajuste común, un número de coma flotante *)

let rec acelerar n =
  if n > 3 then Lwt.return ()       (* tres vueltas y fin *)
  else (
    velocidad := !velocidad +. 0.1; (* +.: suma de números de coma flotante *)
    let* () = Lwt_js.sleep 0.1 in
    acelerar (n + 1))
```

| Quién ejecuta `acelerar 1` | Valor final de `velocidad` |
|---|---|
| Una sola tarea dedicada | 1,3 |
| Dos personajes | 1,6 |
| Diez personajes | 4,0 |

Para un ritmo independiente del número de personajes, confíe el ajuste a una sola tarea.

Del mismo modo, comprobar una condición en bucle con una pausa minúscula la evalúa muchísimas veces para un solo resultado útil. Para contar una duración, lance la tarea en el mismo punto en que cambia el estado.

```ocaml
let congelar () =
  print_endline "congelado";        (* el cambio de estado ocurre aquí *)
  Lwt.async (fun () ->
    let* () = Lwt_js.sleep 10.0 in  (* la duración parte de este cambio *)
    print_endline "descongelado";
    Lwt.return ())
```

| Método | Precisión | Coste |
|---|---|---|
| Tarea lanzada en el cambio | La duración pedida | Una sola espera |
| Comprobación cada N segundos | Hasta N segundos de desfase | Una prueba en cada vuelta |

---

## Las trampas

| Trampa | Lo que pasa | Cómo evitarlo |
|---|---|---|
| Bucle sin espera | La página se congela | `let* () = Lwt_js.sleep ... in` en cada vuelta |
| `Lwt_js.sleep` sin `let*` | Ninguna pausa | Atender la advertencia 10 |
| Terminar una tarea con un `unit` | Error de tipo | Acabar con `Lwt.return ()` |
| `mouseup` escuchado en el elemento | Se pierde el soltar fuera de él | Escuchar `Dom_html.document` |
| `mousemoves` relanzado en cada pulsación | Los bucles se apilan | Lanzarlo una vez por elemento |
| Ajuste común modificado por cada tarea | Evoluciona tanto más deprisa | Confiarlo a una sola tarea |

## Buenas prácticas

- Prever en cada bucle recursivo una espera y, si debe terminar, una rama de parada.
- Esperar un evento para un gesto y el tiempo para un trabajo regular.
- Instalar los bucles de escucha en un solo sitio, ejecutado una vez por elemento.
- Leer las advertencias del compilador antes de probar en la página.

## Lo que hay que recordar

| Noción | Para recordar |
|---|---|
| Tarea Lwt | Actividad ligera; todas comparten el único hilo de la página |
| `unit Lwt.t` | Una tarea que producirá `()` más tarde |
| `let*` | Espera una tarea y luego ejecuta lo siguiente |
| `Lwt.async` | Lanza una tarea sin esperar a que termine |
| `Lwt_js.sleep` | Pone en pausa solo la tarea y cede el control |
| `mousedown`, `mouseup` | Esperan un evento, una vez |
| `mousemoves` | Bucle sin fin: lanzarlo una sola vez |
