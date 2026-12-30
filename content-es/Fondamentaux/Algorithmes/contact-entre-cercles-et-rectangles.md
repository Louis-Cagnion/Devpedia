---
order: 14
---

# Contacto entre dos círculos y entre un disco y un rectángulo

En un juego o una simulación, a menudo hay que responder a la pregunta «¿se tocan estos dos objetos?»: una pelota contra otra pelota, un personaje redondo contra una pared. Este capítulo responde para dos **círculos** y después para un **disco** y un **rectángulo**, con unas pocas sumas y multiplicaciones.

## El vocabulario de las formas y los números

Los ejemplos usan el lenguaje Python y sus [funciones](/?c=langages&s=python&p=fonctions) (bloques de código con nombre, que reciben valores y devuelven uno).

| Término | Significado |
|---|---|
| Coordenadas `(x, y)` | Los dos números que sitúan un punto: `x` a lo ancho, `y` a lo alto. En la pantalla, `y` aumenta hacia **abajo** |
| Píxel (`px`) | El punto más pequeño de una pantalla, tomado aquí como unidad de longitud |
| Círculo | Todos los puntos situados a la misma distancia de un punto, el **centro** |
| Disco | El círculo y todo su interior |
| Radio | La distancia entre el centro y el borde; el **diámetro** vale dos radios |
| Rectángulo | Una figura de cuatro lados y cuatro ángulos rectos; aquí sus lados son horizontales y verticales |
| Cuadrado de un número | El número multiplicado por sí mismo: el cuadrado de 3 vale `3 * 3 = 9` |
| Raíz cuadrada | La operación inversa, para un resultado positivo: la raíz cuadrada de 9 vale 3 (`math.sqrt` en Python) |
| Distancia entre dos puntos | La longitud del segmento (el trazo recto) que los une |

## La distancia entre dos centros

Llamemos `dx` a la separación horizontal entre los dos centros (la diferencia de sus `x`) y `dy` a la separación vertical (la diferencia de sus `y`). Estas dos separaciones forman los lados del ángulo recto de un **triángulo rectángulo** (un triángulo que tiene un ángulo recto). El tercer lado, la **hipotenusa**, une directamente los dos centros.

```
  centro A o---------------+
              \     dx     |
                 \         |
                    \      | dy
                   d   \   |
                          \|
                           o centro B
```

El **teorema de Pitágoras** dice que el cuadrado de la hipotenusa es igual a la suma de los cuadrados de los otros dos lados: `d * d = dx * dx + dy * dy`. La distancia es, por tanto, la raíz cuadrada de esa suma. Es también la **norma** (la longitud) del [vector](/?c=fondamentaux&s=mathematiques&p=vecteurs-et-produit-scalaire) `(dx, dy)`, la flecha que va de un centro al otro.

## Cuándo se tocan dos círculos

Dos discos se tocan cuando la distancia entre sus centros no supera la suma de sus radios.

| Comparación entre `d` y `ar + br` | Situación |
|---|---|
| `d` mayor | Los dos discos están separados por un hueco |
| `d` igual | Se tocan en un solo punto (aquí cuenta como contacto) |
| `d` menor | Se superponen |

Por tanto, un disco pequeño enteramente contenido en uno grande también está en contacto con él.

El programa siguiente calcula la distancia y luego compara. `True` significa «verdadero» y `False` «falso»; el operador `<=` significa «menor o igual».

```python
import math  # el módulo (archivo de herramientas) de las funciones matemáticas


def distancia(ax, ay, bx, by): # centro a (ax, ay), centro b (bx, by)
    dx = bx - ax               # separación horizontal entre los centros
    dy = by - ay               # separación vertical entre los centros
    return math.sqrt(dx * dx + dy * dy)  # raíz de la suma de los cuadrados


def circulos_se_tocan(ax, ay, ar, bx, by, br):     # ar y br: los radios
    return distancia(ax, ay, bx, by) <= ar + br    # True o False


print(distancia(0, 0, 30, 40))                  # separaciones de 30 y 40
print(circulos_se_tocan(0, 0, 24, 30, 40, 24))  # 50 frente a 48
print(circulos_se_tocan(0, 0, 24, 28, 35, 24))  # unos 44,8 frente a 48
```

Salida:

```
50.0
False
True
```

### Prescindir de la raíz cuadrada

Cuando los dos números comparados son positivos o nulos, comparar sus cuadrados da la misma respuesta que compararlos directamente. Así, `d <= suma` se convierte en `dx * dx + dy * dy <= suma * suma`. La raíz cuadrada desaparece: el cálculo es más corto y, con coordenadas enteras, sigue siendo exacto, sin redondeos.

### La trampa de las separaciones por separado

Es tentador juzgar cada separación por su cuenta: «hay contacto si la separación horizontal es pequeña **o** si la separación vertical es pequeña». El **valor absoluto** de un número, `abs` en Python, es ese número sin su signo (`abs(-5)` vale 5). El operador `or` significa «o»: basta con que una sola condición sea verdadera.

```python
def separaciones_sueltas(dx, dy, suma):          # versión errónea
    return abs(dx) <= suma or abs(dy) <= suma    # « or »: basta una separación


def por_distancia(dx, dy, suma):                 # versión correcta, sin raíz
    return dx * dx + dy * dy <= suma * suma      # compara los cuadrados


for dx, dy in [(10, 10), (500, 0), (0, 500), (40, 40)]:  # cuatro posiciones
    print(dx, dy, separaciones_sueltas(dx, dy, 48), por_distancia(dx, dy, 48))
```

Salida (en orden: `dx`, `dy`, respuesta errónea, respuesta correcta):

```
10 10 True True
500 0 True False
0 500 True False
40 40 True False
```

La versión errónea no describe un disco, sino dos bandas infinitas que se cruzan: un objeto a la misma altura y a 500 px de distancia se declara en contacto. Sustituir `or` por `and` («y»: las dos condiciones) tampoco basta, porque la zona se convierte en un cuadrado, que todavía acepta la posición `(40, 40)`, situada a unos 57 px.

| Prueba | Zona que describe alrededor de un centro |
|---|---|
| Separación horizontal **o** vertical pequeña | Una cruz |
| Separación horizontal **y** vertical pequeñas | Un cuadrado |
| Suma de los cuadrados de las separaciones pequeña | Un disco |

### La esquina no es el centro

Muchas herramientas sitúan un objeto por la esquina **superior izquierda** del cuadrado que lo rodea (en una página web, las propiedades `left` y `top`), y no por su centro. Para obtener el centro, se añade la mitad de la anchura a `x` y la mitad de la altura a `y`. Entre dos objetos del mismo tamaño, este desplazamiento es idéntico y se anula en la diferencia: la prueba sobre las esquinas da entonces el resultado correcto. Con tamaños distintos, o frente a un rectángulo, se vuelve errónea.

## Disco contra rectángulo

La idea cabe en una frase: encontrar el punto del rectángulo **más cercano** al centro del disco y luego medir la distancia hasta él.

El rectángulo ocupa un **intervalo** (todos los valores comprendidos entre dos extremos) en `x`, de `izquierda` a `derecha`, y otro en `y`, de `arriba` a `abajo`. Cada coordenada del centro se trata por separado: si está dentro del intervalo, se conserva; si no, se sustituye por el extremo más cercano. Esta operación se llama **acotar** un valor. Se escribe con `min` (el menor de dos números) y `max` (el mayor).

| Posición del centro | Coordenadas cambiadas | Punto obtenido |
|---|---|---|
| Dentro del rectángulo | Ninguna | El propio centro, distancia nula |
| A la izquierda o a la derecha | `x` | Un punto de un lado vertical, frente al centro |
| Encima o debajo | `y` | Un punto de un lado horizontal, frente al centro |
| En diagonal | `x` e `y` | Una esquina |

Los cuatro casos salen del mismo cálculo, sin escribir ninguna condición.

```
   centro a la derecha (y se conserva)  centro en diagonal (se cambian x e y)

   +-----------+                        +-----------+
   |           |                        |           |
   |           *------o                 |           |
   |           |                        +-----------*
   +-----------+                                      \
                                                        \
                                                          o

   o: centro del disco     *: punto del rectángulo más cercano
```

```python
def acotar(valor, minimo, maximo):          # lleva valor a [minimo, maximo]
    return max(minimo, min(maximo, valor))  # primero bajo maximo, luego sobre minimo


def punto_mas_cercano(cx, cy, izquierda, arriba, derecha, abajo):
    px = acotar(cx, izquierda, derecha)  # eje horizontal, solo
    py = acotar(cy, arriba, abajo)       # eje vertical, solo
    return px, py                        # un par de coordenadas


def disco_toca_rectangulo(cx, cy, radio, izquierda, arriba, derecha, abajo):
    px, py = punto_mas_cercano(cx, cy, izquierda, arriba, derecha, abajo)
    dx = cx - px                         # separación horizontal al punto hallado
    dy = cy - py                         # separación vertical al punto hallado
    return dx * dx + dy * dy <= radio * radio  # distancia <= radio, al cuadrado


# rectángulo: x de 100 a 200, y de 100 a 160
for centro in [(150, 130), (220, 130), (150, 80), (230, 200)]:
    punto = punto_mas_cercano(*centro, 100, 100, 200, 160)  # *: separa x e y
    toca = disco_toca_rectangulo(*centro, 24, 100, 100, 200, 160)
    print(centro, punto, toca)
```

Salida (centro, punto más cercano, contacto):

```
(150, 130) (150, 130) True
(220, 130) (200, 130) True
(150, 80) (150, 100) True
(230, 200) (200, 160) False
```

## Medir el efecto de un error de referencia

Añada a continuación del programa anterior el código siguiente. Acerca un disco de radio 24 por la derecha y busca el mayor hueco, es decir, el espacio entre el borde del disco y el rectángulo, para el que todavía se anuncia contacto. Un texto entre `"""` bajo la primera línea de una función la documenta.

```python
RADIO = 24                               # diámetro: 48 px


def mayor_hueco(desfase, alcance):
    """Mayor hueco, en píxeles, con el que todavía se anuncia contacto."""
    huecos = []                           # lista de huecos declarados «contacto»
    for hueco in range(0, 101):           # hueco de 0 a 100 px, paso de 1
        cx = 200 + RADIO + hueco          # disco a la derecha del rectángulo
        cy = 130                          # a media altura
        x, y = cx - desfase, cy - desfase # punto tomado como centro
        if disco_toca_rectangulo(x, y, alcance, 100, 100, 200, 160):
            huecos.append(hueco)         # contacto anunciado con este hueco
    return max(huecos)                   # el mayor de todos


print(mayor_hueco(RADIO, 2 * RADIO))  # esquina del cuadrado, frente al diámetro
print(mayor_hueco(0, 2 * RADIO))      # centro exacto, frente al diámetro
print(mayor_hueco(0, RADIO))          # centro exacto, frente al radio
```

Salida añadida a la anterior:

```
48
24
0
```

| Punto tomado como centro | Comparado con | Contacto anunciado hasta un hueco de |
|---|---|---|
| Esquina superior izquierda del cuadrado | Diámetro | 48 px |
| Centro exacto | Diámetro | 24 px |
| Centro exacto | Radio | 0 px: correcto |

Los dos errores se suman. Una zona de contacto demasiado amplia no provoca ningún mensaje de error: una medida como esta la delata.

## Muchos objetos

Probar todas las parejas se vuelve lento cuando hay muchos objetos. Primero se pueden descartar las parejas cuyas **cajas envolventes** (los rectángulos que rodean cada forma) no se superponen, y luego aplicar la prueba exacta a las demás: véase [Ordenación y barrido](/?c=fondamentaux&s=algorithmes&p=tri-puis-balayage).

## Las trampas

| Trampa | Consecuencia | Remedio |
|---|---|---|
| Separaciones juzgadas aparte, unidas con `or` | Contacto declarado en toda una cruz | Suma de los cuadrados de las separaciones |
| Esquina superior izquierda tomada como centro | Zona de contacto desplazada | Añadir la mitad del tamaño |
| Diámetro usado en lugar del radio | Contacto anunciado a distancia | Comprobar cuánto vale cada variable |
| Distancia al cuadrado comparada con una distancia simple | Resultado sin sentido | Elevar al cuadrado los dos miembros |
| Desplazamiento rápido entre dos fotogramas | Un objeto puede atravesar otro sin que se detecte | Dividir el desplazamiento en pasos pequeños |

## Buenas prácticas

| Práctica | Razón |
|---|---|
| Convertir a centro y radio antes de cualquier prueba | Las fórmulas suponen esos dos datos |
| Comparar cuadrados | Cálculo más corto, sin raíz |
| Decidir si el contacto en un punto cuenta (`<=` o `<`) | La misma elección se aplica entonces en todas partes |
| Probar los casos límite: lado, esquina, centro en el interior, objeto lejano en un eje | Son los que revelan los errores |

## Lo que hay que recordar

- La distancia entre dos centros vale la raíz cuadrada de `dx * dx + dy * dy`.
- Dos círculos se tocan cuando esa distancia no supera la suma de los radios.
- Para un rectángulo, se acota cada coordenada del centro al intervalo del rectángulo y luego se compara la distancia a ese punto con el radio.
- Juzgar las separaciones una a una describe una cruz o un cuadrado, nunca un disco.
