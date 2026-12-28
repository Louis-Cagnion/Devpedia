---
order: 4
---

# Sincronizar la hora con NTP

El reloj de un ordenador se desvía: adelanta o atrasa poco a poco. **NTP** (*Network Time Protocol*, protocolo de hora de red, [RFC 5905](https://www.rfc-editor.org/rfc/rfc5905), un documento de referencia de Internet) lo ajusta consultando un servidor de hora por la red. Los intercambios pasan por [UDP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) (un transporte sin conexión), [puerto](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) (número de programa) `123`.

## Por qué

| Sin la hora correcta | Consecuencia |
|---|---|
| Certificados (fichas de identidad de los sitios, válidas entre dos fechas) | Un sitio seguro se rechaza por «aún no válido» o «caducado» |
| Registros (archivos donde los programas anotan los sucesos) | Imposible volver a ordenar los sucesos de dos máquinas |
| Tokens de acceso que caducan ([tokens](/?c=securite&s=sessions-et-tokens&p=jwt-et-tokens)) | Rechazados demasiado pronto o aceptados demasiado tarde |
| Comparación de fechas de archivos | Un archivo reciente parece antiguo |

NTP transporta el tiempo universal (**UTC**, *Coordinated Universal Time*). La zona horaria es un ajuste de presentación de la máquina: no cambia la hora intercambiada.

## Estratos

El **estrato** (*stratum*) indica a cuántos relevos se encuentra un reloj de la fuente de referencia (reloj atómico, receptor GPS, es decir, de posicionamiento por satélite).

```text
fuente de referencia (estrato 0, hardware)
        |
   servidor de estrato 1  (conectado directamente a la fuente)
        |
   servidor de estrato 2  (se ajusta con el estrato 1)
        |
      puesto              (estrato 3)
```

| Estrato en un mensaje | Sentido |
|---|---|
| 0 | No especificado o no válido |
| 1 | Servidor primario, conectado a una fuente de referencia |
| 2 a 15 | Servidor secundario, ajustado por NTP |
| 16 | No sincronizado |

Un número más pequeño está más cerca de la fuente, sin garantizar mayor precisión: el trayecto de red también cuenta.

## Cálculo del desfase

Preguntar «¿qué hora es?» no basta: la respuesta tarda en llegar. NTP anota **cuatro instantes**.

```text
cliente   t1 |\                            /| t4
             | \  petición                / |
             |  \                        /  |  respuesta
servidor     |   t2 ------ trata ----- t3   |
```

| Instante | Lo anota | Momento |
|---|---|---|
| `t1` | Cliente | Salida de la petición |
| `t2` | Servidor | Llegada de la petición |
| `t3` | Servidor | Salida de la respuesta |
| `t4` | Cliente | Llegada de la respuesta |

```text
desfase = ((t2 - t1) + (t3 - t4)) / 2     adelanto del servidor sobre el cliente
retardo = (t4 - t1) - (t3 - t2)           tiempo pasado en la red, ida y vuelta
```

El programa siguiente, en [Python](/?c=langages&s=python&p=python) (un lenguaje de programación), aplica estas dos fórmulas a un cliente que atrasa 5 segundos.

```python
# horas anotadas, en segundos después de las 12:00:00
t1 = 0.000   # salida de la petición, reloj del cliente
t2 = 5.010   # llegada al servidor, reloj del servidor
t3 = 5.011   # salida de la respuesta, reloj del servidor
t4 = 0.021   # llegada de la respuesta, reloj del cliente

desfase = ((t2 - t1) + (t3 - t4)) / 2   # adelanto del servidor sobre el cliente
retardo = (t4 - t1) - (t3 - t2)         # tiempo pasado en la red, ida y vuelta
print(f"desfase : {desfase:+.3f} s")    # :+.3f: signo y tres decimales
print(f"retardo : {retardo:.3f} s")
```

```text
desfase : +5.000 s
retardo : 0.020 s
```

La fórmula supone que la ida y la vuelta duran lo mismo. Si difieren, parte de la diferencia aparece en el desfase calculado.

Después el cliente corrige su reloj: de un salto si la diferencia es grande, o acelerándolo o frenándolo suavemente si es pequeña.

## Comprobar

Varios programas cumplen esta función en Linux. `systemd-timesyncd` es el que proporciona `systemd` (el gestor de servicios de muchas distribuciones); aplica **SNTP**, la forma simplificada de NTP ([su manual](https://man7.org/linux/man-pages/man8/systemd-timesyncd.service.8.html)).

```bash
# ¿se ajusta el reloj por la red? (-p: mostrar solo estas propiedades)
timedatectl show -p NTP -p NTPSynchronized

# detalle del último intercambio con el servidor de hora
timedatectl timesync-status
```

Salida del primer comando:

```text
NTP=yes
NTPSynchronized=yes
```

| Línea de la salida | Sentido |
|---|---|
| `NTP=yes` | La sincronización está activada |
| `NTPSynchronized=yes` | El reloj se ha ajustado |

El segundo comando muestra en particular estos campos:

| Campo | Sentido |
|---|---|
| `Server` | El servidor consultado |
| `Stratum` | Su estrato |
| `Offset` | El desfase medido |
| `Delay` | El tiempo de ida y vuelta |
| `Jitter` | La variación de una medida a otra (el **jitter**) |

Activar la sincronización (`timedatectl set-ntp true`) suele exigir permisos de administrador: **no ejecutado**. Un router o un servidor DHCP también puede indicar los servidores de hora que usar ([DHCP](/?c=reseau&s=services-reseau&p=dhcp), opción 42).

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Corregir la hora a mano | El desvío vuelve a empezar | Activar la sincronización |
| Confundir hora errónea y zona horaria errónea | El UTC puede ser correcto con una presentación desplazada | Comprobar las dos por separado |
| Bloquear el UDP 123 saliente | La máquina ya no puede ajustarse | Permitir hacia los servidores elegidos |
| Fiarse de una respuesta NTP clásica | No está autenticada por defecto | Usar **NTS** (*Network Time Security*, [RFC 8915](https://www.rfc-editor.org/rfc/rfc8915)) cuando sea posible |

## Buenas prácticas

- Sincronizar todas las máquinas de un mismo sistema con las mismas fuentes.
- Escribir los registros en UTC.
- Vigilar `NTPSynchronized` en los servidores.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Función | Ajustar un reloj a través de la red |
| Estrato | Distancia a la fuente de referencia |
| Cálculo | Cuatro instantes dan desfase y retardo |
| Hipótesis | Ida y vuelta de la misma duración |
| Transporte | UDP, puerto 123 |
