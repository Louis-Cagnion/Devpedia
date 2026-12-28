---
order: 8
---

# Diagnóstico y rendimiento

«No funciona» puede venir de cualquier etapa de un intercambio. Esta subsección enseña a observar ese intercambio, a aislar la avería etapa por etapa y a medir la calidad de un enlace.

## El método, capa por capa

Un intercambio atraviesa [capas](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip), es decir, etapas apiladas en las que cada una se apoya en la de abajo. **Diagnosticar** (buscar el origen de una avería) consiste en comprobarlas una a una, de la más baja a la más alta. La primera etapa que falla señala la zona que hay que examinar.

Este es el trayecto del hilo conductor: el cliente `192.168.1.10` pide una página a `www.exemple.test` (`203.0.113.10`, puerto 443), pasando por el router `192.168.1.1`.

```text
 cliente 192.168.1.10 ---- router 192.168.1.1 ---- Internet ---- servidor 203.0.113.10

 qué comprobar, de abajo arriba:
   5. Aplicación    ¿responde correctamente el servidor?
   4. Transporte    ¿acepta la conexión el puerto 443?
   3. DNS           ¿da www.exemple.test 203.0.113.10?
   2. Rutas         ¿sabe el paquete por dónde salir?
   1. IP            ¿tiene el cliente 192.168.1.10?
```

| Etapa | Pregunta | Herramienta principal de Linux |
|---|---|---|
| 1. IP | ¿Tiene la máquina una dirección? | `ip address` |
| 2. Rutas | ¿Sabe por dónde enviar el paquete? | `ip route`, `ping`, `tracepath` |
| 3. DNS (la guía que traduce un nombre en dirección) | ¿Da el nombre la dirección correcta? | `getent`, `dig` |
| 4. Transporte | ¿Hay un programa a la escucha en el puerto? | `ss`, `nc` |
| 5. Aplicación | ¿Qué responde el servidor? | `curl` |

Un **paquete** es un pequeño bloque de datos provisto de su dirección de origen y de destino. Un **puerto** es el número que designa un programa en una máquina. Estas herramientas se escriben en una [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal).

## En esta subsección

| Orden | Capítulo | La cuestión que trata |
|---|---|---|
| 1 | [Observar un intercambio con tcpdump y Wireshark](/?c=reseau&s=diagnostic-et-performances&p=capturer-un-echange) | ¿Qué circula realmente por la red? |
| 2 | [Diagnosticar una avería paso a paso](/?c=reseau&s=diagnostic-et-performances&p=diagnostiquer-pas-a-pas) | ¿En qué etapa se detiene el intercambio? |
| 3 | [Latencia, tasa de transferencia, jitter y pérdidas](/?c=reseau&s=diagnostic-et-performances&p=latence-debit-gigue-et-pertes) | Funciona, pero ¿es suficientemente bueno? |
