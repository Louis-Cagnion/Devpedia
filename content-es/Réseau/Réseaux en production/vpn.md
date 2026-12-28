---
order: 2
---

# Las VPN

Una **VPN** (*Virtual Private Network*, red privada virtual) hace pasar el tráfico de una red privada a través de una red que no se controla, como Internet, **cifrándolo** (haciéndolo ilegible para quien lo capte). «Virtual» significa que no se tiende ningún cable dedicado: el enlace se fabrica mediante software.

## Túnel cifrado

Un **túnel** coloca un paquete (una unidad de datos con su dirección de salida y de llegada) dentro de otro paquete. El paquete interior, con sus direcciones privadas, va cifrado; el paquete exterior lleva las direcciones públicas que permiten atravesar Internet. Este ensobrado se llama **encapsulado** (ver [las capas en un intercambio](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip)).

```text
 paquete original          [ 10.0.9.2 -> 10.0.2.11 | datos ]

 dentro del túnel [ 198.51.100.20 -> 203.0.113.10 | ###### cifrado ###### ]
                    dirección pública   pasarela VPN
                    del router

 salido del túnel          [ 10.0.9.2 -> 10.0.2.11 | datos ]
```

La **pasarela VPN** es la máquina que abre el sobre a la llegada y devuelve el paquete a la red interna. Las direcciones públicas del ejemplo proceden de la [traducción de direcciones](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) del router.

| Efecto del túnel | Consecuencia |
|---|---|
| Contenido y direcciones internas cifrados | Quien observa Internet solo ve dos direcciones públicas que intercambian datos |
| Cada extremo demuestra su identidad | Un desconocido no puede hacerse pasar por la red |
| El sobre ocupa sitio | La [MTU](/?c=reseau&s=ip-et-trajet-des-paquets&p=mtu-et-fragmentation) útil (tamaño máximo de un paquete) disminuye |

## Acceso remoto o de sede a sede

| | **Acceso remoto** | **De sede a sede** |
|---|---|---|
| Qué se conecta | Un aparato y una red | Dos redes (dos oficinas) |
| Quién lleva el túnel | Un programa en el aparato | La pasarela de cada sede |
| ¿Lo saben los puestos? | Sí: se activa la VPN | No: la pasarela se hace cargo de sus paquetes |
| Uso | Trabajar desde casa | Unir locales alejados |

```text
acceso remoto :   portátil ====túnel==== pasarela -- red de la empresa

sede a sede   :   red A -- pasarela ====túnel==== pasarela -- red B
```

Un acceso remoto elige además qué pasa por el túnel.

| Modo | Qué pasa por la VPN | Consecuencia |
|---|---|---|
| Túnel completo | Todo el tráfico | Internet también sale por la pasarela: la velocidad y la confidencialidad dependen de ella |
| Túnel dividido (*split tunneling*) | Solo las redes listadas | El resto sale directamente; el aparato está conectado a ambas a la vez |

Técnicamente, esta elección se traduce en [rutas](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage): una ruta por defecto hacia el túnel, o rutas solo para las redes internas.

## IPsec, TLS, WireGuard

Se encuentran tres familias.

| Familia | Principio | Transporte | Detalle |
|---|---|---|---|
| **IPsec** ([RFC 4301](https://www.rfc-editor.org/rfc/rfc4301)) | Protege directamente los paquetes IP | **ESP** (un formato de paquete cifrado), claves negociadas por **IKEv2** ([RFC 7296](https://www.rfc-editor.org/rfc/rfc7296)) en los puertos UDP 500 y 4500 | Norma de Internet, con muchos ajustes |
| **VPN sobre TLS** (por ejemplo [OpenVPN](https://openvpn.net/community-docs/)) | Se apoya en [TLS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats), el cifrado de la Web | TCP o UDP | Sabe pasar por un proxy o una traducción de direcciones ([manual de OpenVPN](https://openvpn.net/community-docs/)) |
| **[WireGuard](https://www.wireguard.com/)** | Claves públicas intercambiadas de antemano, como con SSH | Solo UDP | Muy pocos ajustes, integrado en el núcleo (el corazón del sistema) Linux |

[TCP y UDP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) son los dos principales transportes de Internet. La [RFC 9484](https://www.rfc-editor.org/rfc/rfc9484) describe además cómo hacer pasar paquetes IP por HTTP.

IPsec tiene dos modos.

| Modo IPsec | Qué se protege | Uso |
|---|---|---|
| **Transporte** | El contenido del paquete, no su direccionamiento | Entre dos máquinas |
| **Túnel** | El paquete entero, dentro de un paquete nuevo | Entre dos pasarelas, o una máquina y una pasarela |

### Leer una configuración de WireGuard

Cada participante, llamado **par** (*peer*), posee un [par de claves](/?c=securite&s=cybersecurite&p=cryptographie-appliquee): una clave privada que se guarda en secreto y una clave pública que se da a los demás. El archivo siguiente configura el portátil; las claves se sustituyen por nombres y **no se ha ejecutado** (WireGuard exige permisos de administrador).

```ini
# Ajustes de la tarjeta virtual creada en este puesto
[Interface]
# clave secreta de este puesto, que no se debe compartir nunca
PrivateKey = <clave privada del portátil>
# dirección del puesto dentro del túnel
Address = 10.0.9.2/32

# Un bloque por par: aquí la pasarela VPN
[Peer]
# clave pública de la pasarela: solo quien la posee puede descifrar
PublicKey = <clave pública de la pasarela>
# dirección y puerto públicos a donde enviarlo (51820: puerto de ejemplo)
Endpoint = 203.0.113.10:51820
# redes que se envían por el túnel; 0.0.0.0/0 sería un túnel completo
AllowedIPs = 10.0.2.0/24, 10.0.9.1/32
# un pequeño mensaje cada 25 s: mantiene abierta la entrada NAT del router
PersistentKeepalive = 25
```

`AllowedIPs` sirve en los dos sentidos: al enviar, elige el par según el destino; al recibir, solo acepta de un par las direcciones de origen que figuran ahí ([presentación de WireGuard](https://www.wireguard.com/)). La herramienta `wg-quick`, que levanta la tarjeta virtual, es la que lee `Address` ([manual de wg-quick](https://man7.org/linux/man-pages/man8/wg-quick.8.html)).

Un [túnel SSH](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port) también cifra, pero para puertos elegidos uno a uno.

| | Túnel SSH | VPN |
|---|---|---|
| Alcance | Un puerto, o un proxy para un programa | Redes enteras, para todos los programas |
| Permisos de administrador | No | Sí, para crear una tarjeta de red |

## Lo que una VPN no protege

| Límite | Explicación | Complemento |
|---|---|---|
| Después de la salida del túnel | La pasarela descifra: la VPN ya no cubre el resto del trayecto | Usar [HTTPS](/?c=reseau&s=web-et-api-reseau&p=https-tls-et-certificats) de extremo a extremo |
| Quien controla la pasarela | Ve hacia dónde va el tráfico | Elegir un operador de confianza |
| Aparato infectado | El programa malicioso pasa por el túnel como los demás | Actualizar, controlar los aparatos admitidos |
| Permisos demasiado amplios | Una vez dentro, toda la red está al alcance | [Filtrar](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) después de la pasarela |
| Identidad en los sitios | Un sitio en el que se ha iniciado sesión sigue reconociendo la cuenta | La VPN no es anonimato |

Un [cortafuegos](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) colocado en el trayecto del túnel no puede leer lo que este transporta: filtra después de la pasarela.

## Las trampas

| Trampa | Por qué | Buena práctica |
|---|---|---|
| Dos redes con el mismo bloque (`192.168.1.0/24` en casa y en la oficina) | La máquina ya no sabe por dónde pasar | Elegir bloques internos poco comunes |
| Peticiones pequeñas que funcionan, grandes transferencias bloqueadas | La MTU del túnel es demasiado grande | Reducir la MTU de la tarjeta virtual |
| Olvidar los nombres internos | Las direcciones responden, los nombres no | Indicar el [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) interno en la VPN |
| Dejar activo el acceso de una persona que se ha ido | Su clave sigue abriendo la puerta | Quitar el par o la cuenta el día de la salida |
| Exponer la interfaz de administración de la VPN | La pasarela es un blanco preferente | Limitarla a la red interna y actualizarla |

## Buenas prácticas

- Dar a cada aparato su propia clave o su propia cuenta, para poder retirar solo uno.
- Exigir un segundo factor de autenticación cuando el programa lo permita.
- Abrir a un acceso remoto solo las redes necesarias.
- Mantener actualizada la pasarela: está expuesta a Internet.

## Lo que hay que recordar

| A recordar | Detalle |
|---|---|
| Principio | Un paquete privado cifrado, envuelto en un paquete público |
| Dos usos | Acceso remoto (un aparato) o de sede a sede (dos redes) |
| Familias | IPsec, VPN sobre TLS, WireGuard |
| Límite | La protección termina a la salida del túnel |
