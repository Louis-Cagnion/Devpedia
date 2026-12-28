---
order: 18
---

# Factorizar: dar nombre a una regla escrita en varios sitios

**Factorizar** es escribir una sola vez lo que estaba copiado y luego usarlo desde cada sitio que lo necesita. Este capítulo trata el caso más discreto: una **condición** (la pregunta que hace elegir al programa entre dos caminos, véanse [las condiciones en Python](/?c=langages&s=python&p=conditions)) copiada de un extremo a otro del código. La copia de instrucciones enteras la tratan [las estructuras indexadas](/?c=qualite-performance-et-outils&s=qualite-et-architecture-du-code&p=eviter-la-repetition-structures-indexees), y la de datos, [la fuente única de verdad](/?c=qualite-performance-et-outils&s=qualite-et-architecture-du-code&p=source-unique-de-verite).

## El defecto: una regla, dos copias

Una tienda ofrece el envío gratis en Francia a partir de 50 euros. La misma condición está escrita en la página del carrito y en el cálculo de la factura. El umbral baja después a 40 euros y solo se modifica una copia. Este es `tienda.py`, un programa [Python](/?c=langages&s=python&p=python):

```python
def carrito(total, pais):
    if total >= 40 and pais == "FR":                # umbral cambiado aquí
        return "envío gratis"
    return "envío de pago"


def factura(total, pais):
    gastos = 5                                      # gastos de envío, en euros
    if total >= 50 and pais == "FR":                # umbral antiguo olvidado
        gastos = 0
    return total + gastos


print(carrito(45, "FR"))                            # lo que anuncia la página
print(factura(45, "FR"))                            # lo que paga el cliente
```

```text
envío gratis
50
```

La página anuncia el envío gratis y la factura de 45 euros pide 50. Python no muestra ningún error: cada copia es un código válido.

## La corrección: una función que lleva el nombre de la regla

Una [función](/?c=langages&s=python&p=fonctions) es un bloque de instrucciones al que se da un nombre para ejecutarlo desde varios sitios. La condición se escribe en ella una vez, y cada sitio la **llama** por su nombre.

```python
def envio_gratis(total, pais):
    """Dice si el pedido se envía sin gastos."""
    return total >= 40 and pais == "FR"             # la regla, escrita una sola vez


def carrito(total, pais):
    if envio_gratis(total, pais):
        return "envío gratis"
    return "envío de pago"


def factura(total, pais):
    gastos = 5                                      # gastos de envío, en euros
    if envio_gratis(total, pais):
        gastos = 0
    return total + gastos


print(carrito(45, "FR"))
print(factura(45, "FR"))
```

```text
envío gratis
45
```

| | Condición copiada | Condición con nombre |
|---|---|---|
| Líneas que modificar cuando cambia el umbral | Una por copia, y hay que encontrarlas todas | Una sola |
| Lo que dice el código en el lugar de uso | `total >= 40 and pais == "FR"`: un cálculo que interpretar | `envio_gratis(total, pais)`: la regla del programa |
| Olvido de una copia | Dos comportamientos contradictorios, sin error | Imposible: solo hay una copia |

## Cuándo hacerlo

El criterio no es el tamaño del código, sino **el número de sitios que hay que modificar cuando cambia la regla**. Una condición corta copiada tres veces merece una función, aunque el programa no se acorte.

| Situación | ¿Dar nombre a la condición? | Razón |
|---|---|---|
| La misma regla se comprueba en varios sitios | Sí | Un cambio de regla debe tocarlos todos |
| Una condición larga en un solo sitio | Posible | El nombre la hace legible, sin problema de copia |
| Dos condiciones idénticas **por casualidad** (dos reglas distintas valen hoy 40) | No | Cambiarán por separado: unirlas ataría dos reglas sin relación |

Para encontrar las copias suele bastar una búsqueda de texto en el proyecto, con [`grep`](/?c=langages&s=bash&p=traitement-de-texte) o con la búsqueda del editor de código:

```bash
grep -n "total >=" tienda.py        # -n: muestra el número de cada línea encontrada
```

```text
2:    if total >= 40 and pais == "FR":                # umbral cambiado aquí
9:    if total >= 50 and pais == "FR":                # umbral antiguo olvidado
```

La búsqueda se hace sobre el principio común de la condición: buscar `total >= 40` no habría mostrado la copia que se quedó en 50.

## En OCaml, la función se escribe antes de usarla

En [OCaml](/?c=langages&s=ocaml&p=ocaml), un nombre solo se conoce a partir de la línea que sigue a su definición. Por eso la función común se coloca **antes** de su primer uso en el archivo.

```ocaml
let carrito total =                                 (* uso colocado demasiado pronto *)
  if envio_gratis total then "gratis" else "de pago"

let envio_gratis total = total >= 40                (* definición: demasiado abajo *)

let () = print_endline (carrito 45)                 (* muestra el resultado *)
```

```text
Error: Unbound value envio_gratis
```

*Unbound value* significa «nombre desconocido en este punto». Al subir la definición, el programa funciona:

```ocaml
let envio_gratis total = total >= 40                (* definida primero *)

let carrito total =
  if envio_gratis total then "gratis" else "de pago"

let () = print_endline (carrito 45)                 (* muestra: gratis *)
```

## Las trampas

| Trampa | Consecuencia | Cómo evitarlo |
|---|---|---|
| Modificar solo una de las copias | Dos partes del programa aplican dos reglas, sin mensaje de error | Una sola función |
| Dar un nombre que describe el cálculo (`total_superior_a_40`) | El nombre deja de ser cierto en cuanto cambia el umbral | Nombrar la regla: `envio_gratis` |
| Crear la función y dejar una copia antigua | La copia olvidada conserva la regla antigua | Buscar todas las copias y repetir la búsqueda después de corregir |
| Unir dos condiciones que se parecen sin decir lo mismo | Cambiar una cambia la otra | Dos funciones, una por regla |

## Buenas prácticas

- Dar nombre a una regla en cuanto se comprueba en un segundo sitio.
- Elegir un nombre que se lea bien en el `if`: `if envio_gratis(total, pais)`.
- Verificar el resultado con una [prueba unitaria](/?c=tests&p=tests-unitaires) (una prueba que llama a una sola función) justo por debajo y justo por encima del umbral.

## Lo que hay que recordar

| | |
|---|---|
| **Para recordar** | Una condición escrita en varios sitios se nombra en una función, llamada en todas partes: una sola línea que cambiar cuando cambia la regla, y el nombre dice la regla del programa. |
| **Herramientas** | Una función, `grep -n` o la búsqueda del editor para encontrar las copias, una prueba unitaria para verificar la regla. |
| **Trampas que evitar** | Modificar una sola copia; dejar una copia tras la corrección; unir dos reglas distintas; en OCaml, llamar a la función antes de definirla. |
| **Buenas prácticas** | Contar los sitios que modificar más que las líneas ahorradas. |
