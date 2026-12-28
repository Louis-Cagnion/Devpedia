---
order: 4
---

# El posicionamiento (position, z-index)

La propiedad `position` cambia radicalmente la forma en que se coloca un elemento en la página: más allá del flujo normal (cada elemento uno tras otro) que ya gestionan [Flexbox](/?c=langages-de-balisage&s=css&p=flexbox) y [Grid](/?c=langages-de-balisage&s=css&p=grid).

## `static`: el comportamiento por defecto

```css
div {
    position: static;   /* valor por defecto: sigue el flujo normal del documento */
}
```

Un elemento `static` ignora por completo `top`/`left`/`right`/`bottom`: estas propiedades solo tienen efecto sobre los demás valores de `position`.

## `relative`: desplazado respecto a su posición original

```css
div {
    position: relative;
    top: 10px;   /* desplazado 10px hacia ABAJO respecto a su posición normal */
    left: 20px;  /* desplazado 20px hacia la DERECHA */
}
```

> **Nota:** el elemento mantiene su posición original **reservada** en el flujo (los demás elementos no se mueven para compensar); solo se desplaza su visualización. `position: relative` también se usa muy a menudo para otra cosa: definir un punto de referencia para un elemento hijo en `position: absolute` (véase más abajo).

## `absolute`: posicionado respecto a un ancestro posicionado

```css
.contenedor {
    position: relative;   /* se convierte en el punto de referencia */
}
.badge {
    position: absolute;
    top: 0;
    right: 0;                /* posicionado en la esquina superior derecha DE .contenedor */
}
```

Un elemento `absolute` se retira del flujo normal (los demás elementos se comportan como si ya no existiera), y se posiciona respecto a su ancestro posicionado más cercano (`relative`, `absolute`, `fixed` o `sticky`); si no hay ninguno, respecto al **bloque contenedor inicial**: un rectángulo del tamaño de la ventana, situado arriba del todo de la página, que se desplaza con ella.

> **Nota (trampa clásica):** un `.badge { position: absolute; }` sin **ningún** ancestro posicionado se posiciona respecto al bloque contenedor inicial, no respecto a su contenedor visual aparente: por eso `.contenedor { position: relative; }` acompaña casi sistemáticamente a un hijo en `absolute`, incluso sin ningún desplazamiento (`top`/`left`) en el propio contenedor.

### El tamaño y el lugar de un elemento `absolute`

```css
.marco {
    position: relative;   /* punto de referencia */
    width: 400px;         /* ancho del marco */
    height: 200px;        /* alto del marco */
}
.zona {
    position: absolute;   /* colocada respecto a .marco, su padre */
    top: 10%;             /* 10 % del alto del marco: 20 px */
    left: 25%;            /* 25 % del ancho del marco: 100 px */
    width: 50%;           /* 200 px */
    height: 50%;          /* 100 px */
}
```

Los porcentajes miden una fracción del padre posicionado, no de la página. La unidad `vh` (una centésima del alto de la ventana, véase [las unidades CSS](/?c=langages&s=css&p=unites-et-fonctions-de-taille)) ignora al padre.

| Escritura en un elemento `absolute` | Referencia o resultado |
|---|---|
| `height: 50%` | La mitad del alto del padre posicionado: 100 px aquí |
| `height: 50vh` | La mitad del alto de la ventana: 300 px en una ventana de 600 px de alto, sea cual sea el padre |
| `width: auto` (valor por defecto), elemento vacío | Ancho 0: el elemento es invisible, incluso con un color de fondo |
| `width: auto`, elemento con texto | El ancho de su texto |
| `width: auto` con `left: 0` y `right: 0` | El elemento se estira a todo el ancho del padre |

Un alto automático sigue la misma lógica: un elemento vacío sin `height`, ni `top` y `bottom` puestos a la vez, mide 0 de alto.

### Cubrir un contenedor con una capa semitransparente

```css
.contenedor {
    position: relative;                  /* referencia de los dos hijos */
    height: 200px;                       /* alto que hay que cubrir */
}
.velo {
    position: absolute;                  /* sale del flujo */
    top: 0;                              /* parte de arriba */
    left: 0;                             /* y de la izquierda */
    width: 100%;                         /* todo el ancho */
    height: 100%;                        /* todo el alto */
    background: rgba(0, 0, 0, 0.5);      /* negro semitransparente */
}
.cartel {
    position: absolute;                  /* también posicionado */
    top: 50px;                           /* colocado en el contenedor */
    left: 50px;
    background: white;                   /* fondo opaco */
}
```

`rgba()` da un color por sus cantidades de rojo, de verde y de azul, y luego su opacidad, de 0 (invisible) a 1 (opaco).

```javascript
const contenedor = document.querySelector(".contenedor");  // el elemento que cubrir
const velo = document.createElement("div");                // la capa oscura
const cartel = document.createElement("div");              // el mensaje
velo.className = "velo";                                   // aplica la regla .velo
cartel.className = "cartel";                               // aplica la regla .cartel
cartel.textContent = "Fin";                                // texto del mensaje
contenedor.appendChild(velo);                              // añadido primero: debajo
contenedor.appendChild(cartel);                            // añadido después: delante
```

Sin `z-index`, entre dos elementos posicionados hermanos, el que viene después en la página pasa delante. El cartel, añadido después del velo con [`appendChild`](/?c=langages&s=javascript&p=dom-et-evenements), sigue siendo, por tanto, legible.

### Dos efectos para destacar un texto

| Propiedad | Efecto |
|---|---|
| [`filter: brightness(0.5)`](https://developer.mozilla.org/en-US/docs/Web/CSS/filter-function/brightness) | Oscurece el elemento **y todo su contenido** (0: negro; 1: sin cambios) |
| [`-webkit-text-stroke: 2px black`](https://developer.mozilla.org/en-US/docs/Web/CSS/-webkit-text-stroke) | Traza un contorno alrededor de las letras: grosor y luego color |

El prefijo `-webkit-` viene del motor de renderizado que introdujo la propiedad: forma parte de su nombre. El contorno está centrado en el borde de las letras: la mitad de su grosor cubre el interior, y un contorno demasiado grueso se come la letra.

```css
.titulo {
    -webkit-text-stroke: 2px black;   /* contorno negro de 2 px */
    color: white;                     /* relleno de las letras */
}
.fondo-atenuado {
    filter: brightness(0.5);          /* el bloque y sus hijos, el doble de oscuros */
}
```

## `fixed`: posicionado respecto a la ventana, inmóvil al desplazarse

```css
.banner-cookies {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
}
```

Permanece en la misma posición visual **incluso al desplazar la página**, se usa para un menú siempre visible, un banner de notificación, etc. Se posiciona respecto a la ventana del navegador (*viewport*), no respecto a un ancestro.

## `sticky`: un híbrido entre `relative` y `fixed`

```css
.cabecera-tabla {
    position: sticky;
    top: 0;
}
```

Se comporta como `relative` mientras el elemento es visible en su ubicación normal, y luego pasa a ser `fixed` (pegado al borde indicado, aquí `top: 0`) en cuanto el desplazamiento lo sacaría de esa ubicación, se usa típicamente para un encabezado de tabla que permanece visible durante el desplazamiento del contenido.

### Un acabado habitual para un elemento `sticky`: `backdrop-filter`

Un elemento `sticky` (o `fixed`) semitransparente permanece por encima de un contenido que sigue desplazándose debajo; `backdrop-filter: blur(...)` aplica un desenfoque a ese contenido **detrás** del elemento (nunca al elemento en sí, a diferencia de `filter: blur(...)`):

```css
.pie-de-formulario {
    position: sticky;
    bottom: 0;
    background-color: rgba(255, 255, 255, 0.7);   /* semitransparente */
    /* difumina lo que se desplaza DETRAS, no el pie mismo */
    backdrop-filter: blur(8px);
}
```

El resultado (llamado *glassmorphism*) deja entrever el contenido que se desplaza debajo, manteniendo a la vez el texto del pie de formulario legible por encima.

## `z-index`: gestionar la superposición

```css
.modal {
    position: absolute;
    z-index: 100;    /* se muestra POR ENCIMA de los elementos con un z-index menor */
}
.overlay {
    position: fixed;
    z-index: 50;
}
```

> **Nota:** `z-index` solo tiene efecto sobre un elemento **ya posicionado** (`relative`, `absolute`, `fixed` o `sticky`): en un elemento `static`, `z-index` simplemente se ignora. Un valor de `z-index` más alto se muestra por encima de uno más bajo, pero solo en comparación con elementos que comparten el mismo "contexto de apilamiento" (un grupo de elementos comparados entre sí para la superposición; un elemento posicionado con un `z-index`, una opacidad inferior a 1, o una transformación crea un nuevo contexto para sus propios hijos: sus `z-index` se comparan entre ellos, nunca directamente con los del exterior); un detalle que explica algunos casos en los que un `z-index` muy alto no basta para pasar por encima de un elemento aparentemente de menor prioridad.

## Un ancestro con `transform`/`filter` también redefine la referencia de un `fixed`

La nota sobre `z-index` arriba menciona que un ancestro con `transform` (o `filter`/`will-change`) crea un nuevo contexto de apilamiento. Ese mismo ancestro tiene un segundo efecto, independiente del primero: también se convierte en el punto de referencia geométrico (*containing block*) de sus descendientes en `position: fixed`, que dejan entonces de posicionarse respecto a la ventana.

```css
.ancestro-animado {
    transform: translateX(0);   /* incluso un transform "neutro" activa este efecto */
}
.menu {
    position: fixed;
    top: 0;
    right: 0;   /* esperado: la esquina superior derecha de la VENTANA... */
    /* ...pero se convierte en la esquina superior derecha de .ancestro-animado */
}
```

> **Trampa:** olvidar que `transform`/`filter`/`will-change` en un ancestro rompe el posicionamiento `fixed` habitual de un descendiente, atándolo a ese ancestro en lugar de a la ventana: un efecto distinto del cambio de contexto de apilamiento ya visto arriba, que afecta a la misma propiedad CSS pero por una razón diferente.
>
> **Buena práctica:** si un menú/panel `fixed` debe seguir posicionado respecto a la ventana a pesar de un ancestro animado, reubicarlo directamente bajo `<body>` (mediante JavaScript, o declarándolo ahí en el HTML) en lugar de dejarlo bajo ese ancestro.

## Las trampas

| Trampa | Por qué es un problema | Qué hacer |
|---|---|---|
| Un `absolute` sin ancestro `relative` | Se posiciona respecto al bloque contenedor inicial (del tamaño de la ventana), no al contenedor visual esperado | Poner `position: relative` en el contenedor |
| `z-index` en un elemento `static` | Se ignora | Posicionar el elemento |
| Un ancestro con `transform`/`filter` | Rompe el posicionamiento `fixed` habitual de un descendiente | Colocar el descendiente bajo `<body>` |
| Un elemento `absolute` vacío con `width: auto` | Su tamaño es nulo: no se muestra nada | Dar `width` y `height` |
| Creer que un porcentaje mide la página | Mide una fracción del padre posicionado | `vh` para seguir la ventana |
| `filter: brightness` en un contenedor para oscurecer solo su fondo | El contenido también se oscurece | Añadir una capa `rgba` bajo el contenido |

## Buenas prácticas

| Buena práctica | Por qué |
|---|---|
| Poner siempre `position: relative` en el contenedor de un hijo en `absolute`, incluso sin ningún desplazamiento propio de ese contenedor | La referencia es explícita |
| Reubicar bajo `<body>` un panel `fixed` a pesar de un ancestro animado | Sigue siendo relativo a la ventana |
| Añadir el velo antes del cartel que no debe cubrir | Basta el orden en la página, sin `z-index` |

## Lo que hay que recordar

| | |
|---|---|
| **Para recordar** | `position` cambia cómo se coloca un elemento: `static` (por defecto, flujo normal), `relative` (desplazado, lugar reservado), `absolute` (retirado del flujo, relativo a un ancestro posicionado), `fixed` (relativo a la ventana), `sticky` (híbrido relative/fixed). `z-index` gestiona la superposición, pero solo entre elementos posicionados. Los porcentajes de un `absolute` siguen a su padre posicionado, `vh` sigue a la ventana. |
| **Herramientas utilizables** | `position`, `top`/`right`/`bottom`/`left`, `z-index`, `backdrop-filter: blur()` para un elemento `sticky`/`fixed` semitransparente, `rgba()`, `filter: brightness()`, `-webkit-text-stroke`. |
