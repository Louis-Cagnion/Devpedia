---
order: 5
---

# El azar y los generadores

Un procesador es una máquina determinista: con entradas idénticas, salidas idénticas. No puede por tanto producir azar. Lo que proporcionan las funciones `random()` no es azar, sino una secuencia de números **calculados** que se parece estadísticamente al azar. De ahí su nombre exacto: generadores de números **pseudo**-aleatorios (PRNG).

Esta distinción no es un detalle teórico: confundir las dos categorías de generadores es una falla de seguridad clásica.

## Un PRNG es una secuencia determinista

Un PRNG parte de un estado inicial, la **semilla** (*seed*), y aplica una fórmula para producir cada valor siguiente. Misma semilla, misma secuencia, siempre, en todas las máquinas.

```python
import random

random.seed(42)
print(random.randint(1, 100))  # 82
print(random.randint(1, 100))  # 15

random.seed(42)                # se vuelve a partir de la misma semilla
print(random.randint(1, 100))  # 82 -> identico
```

En [C](/?c=langages-de-programmation&s=c&p=c), `rand()` sin `srand()` usa implícitamente la semilla `1`: un programa relanzado produce **exactamente la misma secuencia**. De ahí la costumbre de sembrar con la hora actual:

```c
srand(time(NULL));   // semilla diferente cada segundo
int sorteo = rand() % 100;
```

**Este determinismo es a menudo una cualidad**, no un defecto:

- **reproducibilidad científica**: fijar la semilla permite reproducir exactamente un entrenamiento de modelo (ver [El entrenamiento y el descenso de gradiente](/?c=ia&s=fondamentaux-du-deep-learning&p=entrainement-descente-de-gradient));
- **tests**: un test que usa azar debe ser reproducible para poder diagnosticarse;
- **generación procedural**: un mundo de juego entero puede regenerarse de forma idéntica a partir de una sola semilla.

## La trampa de la semilla previsible

Sembrar con `time(NULL)` tiene un reverso: la hora es **conocida por todos**. Si un token de sesión se saca de un PRNG sembrado con la marca de tiempo, un atacante que conoce aproximadamente la hora de creación solo necesita probar unos pocos miles de semillas para regenerar la secuencia completa.

Más grave: un PRNG clásico está diseñado para ser **rápido y bien repartido**, no impredecible. Con suficientes valores observados, se puede recuperar el estado interno y **predecir todos los valores siguientes**. No es una debilidad de implementación, está fuera de su propósito.

## Dos familias que no confundir

| | PRNG clásico | CSPRNG (criptográfico) |
|---|---|---|
| Objetivo | Velocidad, buena distribución | Imprevisibilidad |
| ¿Previsible? | Sí, a partir del estado | No, incluso conociendo las salidas |
| Fuente de semilla | A menudo el reloj | Entropía del sistema |
| C | `rand()` | `getrandom()`, `/dev/urandom` |
| [Python](/?c=langages-de-programmation&s=python&p=python) | `random` | `secrets` |
| [PHP](/?c=langages-de-programmation&s=php&p=php) | `rand()`, `mt_rand()` | `random_bytes()`, `random_int()` |
| [JavaScript](/?c=langages-de-programmation&s=javascript&p=javascript) | `Math.random()` | `crypto.getRandomValues()` |

**La regla es simple y sin excepción: en cuanto el valor deba ser impredecible, usa un CSPRNG.** Esto concierne a los tokens de sesión, los tokens CSRF, los códigos de restablecimiento de contraseña, las sales, los identificadores secretos, las claves.

```python
import secrets
token = secrets.token_hex(32)     # impredecible
```

```php
$token = bin2hex(random_bytes(32));   // y no uniqid() ni mt_rand()
```

Ver el capítulo [Protege tus datos](/?c=langages-de-programmation&s=php&p=securite) de PHP, donde los tokens CSRF se basan precisamente en `random_bytes()`.

> Al contrario, no uses un CSPRNG para mezclar una lista de visualización o simular un dado: es más lento y consume entropía sin beneficio.

## ¿De dónde viene la verdadera entropía?

El sistema operativo recoge eventos físicos difícilmente predecibles: intervalos precisos entre las pulsaciones de teclado y las interrupciones de hardware, ruido térmico, y en los procesadores recientes una instrucción dedicada ([`RDRAND`](https://en.wikipedia.org/wiki/RDRAND)). Alimenta con ello un depósito de entropía, expuesto en Linux vía [`/dev/urandom`](https://man7.org/linux/man-pages/man4/urandom.4.html).

Es ahí donde un CSPRNG obtiene su semilla, y es lo que lo hace impredecible: la semilla en sí no depende de ninguna fórmula.

## El sesgo del módulo

Un error discreto pero real: llevar un sorteo a un intervalo con `%` **desequilibra** las probabilidades cuando el rango del generador no es un múltiplo del intervalo.

```c
// rand() devuelve 0..32767, es decir 32768 valores
int sorteo = rand() % 3;   // 0..2
```

32768 no es divisible por 3: los valores `0` y `1` salen 10 923 veces, el valor `2` solo 10 922 veces. El sesgo aquí es insignificante, pero se vuelve significativo cuando el intervalo pedido se acerca al rango del generador.

El remedio es **rechazar** los sorteos que caen en la zona excedente, o más simplemente usar una función que lo hace por ti:

```python
random.randint(0, 2)  # gestiona la distribución uniforme
secrets.randbelow(3)  # idem, en versión criptografica
```

El mismo razonamiento se aplica a `Math.random()` en JavaScript o `mt_rand()` en PHP: prefiere la función dedicada a un `%` improvisado.

## `Random.int` en OCaml: el límite queda excluido

En [OCaml](/?c=langages&s=ocaml&p=ocaml), [`Random.int n`](https://ocaml.org/manual/api/Random.html) devuelve un entero de `0` a `n - 1`: el **límite** `n` nunca sale. Por tanto, `Random.int 100` tiene 100 valores posibles, de 0 a 99. `n` debe ser mayor que 0 (`Random.int 0` lanza la [excepción](/?c=langages&s=ocaml&p=exceptions) `Invalid_argument "Random.int"`) y menor que 2³⁰.

Para obtener «verdadero» en un porcentaje de los casos, hay que contar los valores que superan la prueba:

| Prueba | Valores que pasan | Probabilidad real |
|---|---|---|
| `Random.int 100 <= 2` | 0, 1, 2 | 3 % |
| `Random.int 100 < 2` | 0, 1 | 2 % |
| `Random.int 100 + 1 <= 2` (`+ 1` desplaza el sorteo a 1 a 100) | 1, 2 | 2 % |

Una **simulación** lo comprueba: se repite el sorteo muchas veces y se cuentan los aciertos. Este archivo se lanza con el comando [`ocaml`](/?c=langages&s=ocaml&p=programmation-fonctionnelle-vs-imperative#ejecutar-un-archivo-ocaml):

```ocaml
let () =                                          (* punto de partida del programa *)
  Random.init 42;                                 (* 42 es la semilla *)
  let pasadas = 100_000 in                        (* _ separa los millares: 100000 *)
  let amplios = ref 0 and estrictos = ref 0 in    (* dos contadores modificables (ref) a 0 *)
  for _ = 1 to pasadas do                         (* repite 100000 veces *)
    if Random.int 100 <= 2 then incr amplios;     (* incr suma 1 al contador *)
    if Random.int 100 < 2 then incr estrictos     (* segunda prueba, con otro sorteo *)
  done;                                           (* fin del bucle *)
  (* %d recibe un entero, \n salta de línea, ! lee el valor de un contador *)
  Printf.printf "<= 2 : %d\n< 2  : %d\n" !amplios !estrictos
```

```text
<= 2 : 2925
< 2  : 2023
```

En 100 000 sorteos, `<= 2` acierta unas 3 000 veces y `< 2` unas 2 000. Las cuentas exactas cambian con la semilla.

## Dos sorteos seguidos: la segunda probabilidad no es la que se escribe

Una **[probabilidad](/?c=fondamentaux&s=mathematiques&p=les-probabilites-de-base)** es la posibilidad de que ocurra un suceso. Supongamos dos resultados, A y B, que deben salir cada uno el 10 % de las veces. Se sortea para A y, **solo si A ha fallado**, se sortea para B, de nuevo con un 10 %.

```text
100 intentos
 |-- 10 : A acierta (se detiene)
 `-- 90 : A falla, se sortea para B
         |-- 10 % de 90 =  9 : B acierta   (9 % del total, y no 10 %)
         `-- el resto   = 81 : nada
```

El segundo sorteo solo afecta al 90 % restante. Para que B salga el 10 % **del total**, debe tomar 10 posibilidades de 90: `Random.int 90 + 1 <= 10`.

```ocaml
(* Cuenta cuántas veces acierta el SEGUNDO sorteo, en [pasadas] intentos. *)
let segundos valores pasadas =
  let aciertos = ref 0 in                                       (* contador a 0 *)
  for _ = 1 to pasadas do                                       (* una vuelta por intento *)
    if Random.int 100 + 1 <= 10 then ()                         (* A acierta: nada que hacer *)
    else if Random.int valores + 1 <= 10 then incr aciertos     (* si no, se sortea para B *)
  done;
  !aciertos                                                     (* valor devuelto *)

let () =
  Random.init 42;                                               (* semilla fija *)
  Printf.printf "100 valores : %d\n" (segundos 100 100_000);    (* B sortea entre 100 valores *)
  Printf.printf "90 valores  : %d\n" (segundos 90 100_000)      (* B sortea entre 90 valores *)
```

```text
100 valores : 9146
90 valores  : 9900
```

| Segundo sorteo | Cálculo | Esperado | Medido en 100 000 intentos |
|---|---|---|---|
| Entre 100 valores | 90 % × 10/100 | 9 % | 9,1 % |
| Entre 90 valores | 90 % × 10/90 | 10 % | 9,9 % |

> **Buena práctica:** en caso de duda sobre una probabilidad, medirla con un archivo pequeño lanzado aparte, fuera del proyecto, en lugar de calcularla de cabeza.

## Un crecimiento con tope: `min` contra el paso de más

La misma familia de error, sin azar: un tamaño crece un 10 % en cada paso hasta un límite. Comprobar el límite **antes** de multiplicar deja que el último paso lo supere. La función `min a b`, que devuelve el menor de los dos valores, le pone tope.

```ocaml
let limite = 200.0                                        (* 200 píxeles, número decimal *)

(* Agranda [tamano] hasta el límite; devuelve el tamaño final y el número de pasos. *)
let rec crecer tamano pasos con_tope =
  if tamano >= limite then (tamano, pasos)                (* límite alcanzado: se detiene *)
  else
    let siguiente = tamano *. 1.1 in                      (* *. multiplica flotantes *)
    crecer (if con_tope then min limite siguiente else siguiente) (pasos + 1) con_tope

let () =
  let tamano, pasos = crecer 50.0 0 false in              (* empieza en 50, sin tope *)
  Printf.printf "sin min : %.1f px en %d pasos\n" tamano pasos;  (* %.1f : un decimal *)
  let tamano, pasos = crecer 50.0 0 true in               (* mismo comienzo, con tope *)
  Printf.printf "con min : %.1f px en %d pasos\n" tamano pasos
```

```text
sin min : 208.9 px en 15 pasos
con min : 200.0 px en 15 pasos
```

`let rec` declara una función que se llama a sí misma ([recursión](/?c=langages&s=ocaml&p=recursion-et-fonctions-dordre-superieur)). En el decimocuarto paso, el tamaño vale unos 189,9: está por debajo del límite, así que se multiplica una vez más y llega a 208,9. `min limite siguiente` lo devuelve a 200.

---

## 📋 Resumen

| | |
|---|---|
| **Para recordar** | Un PRNG clásico es una secuencia determinista (misma semilla = misma secuencia): útil para tests y reproducibilidad, pero nunca para un valor que deba seguir siendo secreto. Un CSPRNG obtiene su semilla de la entropía del sistema, lo que lo hace impredecible. |
| **Herramientas utilizables** | `secrets`/`random_bytes()`/`crypto.getRandomValues()` (CSPRNG) vs `random`/`rand()`/`Math.random()` (PRNG clásico). |
| **Trampas a evitar** | Usar un PRNG clásico (o una semilla previsible como el reloj) para un token de sesión, una sal, o cualquier valor que deba seguir siendo secreto. Escribir `Random.int 100 <= 2` para un 2 % (es un 3 %). Creer que un segundo sorteo hecho solo tras fallar el primero conserva la misma probabilidad sobre el total. Comprobar un límite antes de multiplicar, sin `min`. |
| **Buenas prácticas** | CSPRNG sistemático en cuanto un valor deba ser impredecible; usar una función dedicada (`randint`, `randbelow`) en lugar de un `%` improvisado para llevar un sorteo a un intervalo. Medir por simulación una probabilidad dudosa. |
