---
order: 7
---

# Redes en producción

Una red **en producción** es la que da servicio a usuarios reales, por oposición a la máquina donde se desarrolla. Debe filtrar lo que entra, unir lugares alejados y aguantar cuando las peticiones se multiplican. Esta subsección reúne los equipos y los programas que se encargan de ello.

## Esquema de una arquitectura completa

El servidor `www.exemple.test` ya no es una sola máquina: su dirección pública `203.0.113.10` la ocupa un **cortafuegos** (un filtro del tráfico), detrás del cual varias máquinas se reparten el trabajo. El router de la casa realiza allí la [traducción de direcciones](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) (NAT). Las direcciones en `10.0.x.x` son [direcciones privadas](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#direcciones-privadas-y-publicas), inventadas para el ejemplo.

```text
 cliente 192.168.1.10
        |
 router (NAT), puerta de enlace 192.168.1.1
        |
    Internet
        |
 [ cortafuegos externo ]  203.0.113.10, puerto 443
        |
 DMZ          10.0.1.0/24    10.0.1.10  proxy inverso y balanceador
        |
 [ cortafuegos interno ]
        |
 aplicación   10.0.2.0/24    10.0.2.11 y 10.0.2.12  (puerto 3000)
        |
 datos        10.0.3.0/24    10.0.3.10  base de datos (puerto 3306)

 administrador -- VPN (túnel cifrado) --> cortafuegos externo --> redes internas
```

| Elemento | Su función | Capítulo |
|---|---|---|
| Cortafuegos | Dejar pasar solo los intercambios previstos | [Cortafuegos y segmentación](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) |
| **DMZ** (*demilitarized zone*, zona de amortiguación) | Aislar las máquinas accesibles desde Internet | [Cortafuegos y segmentación](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation#zonas-y-dmz) |
| VPN | Hacer entrar a una persona o una sede remota por un túnel cifrado | [Las VPN](/?c=reseau&s=reseaux-en-production&p=vpn) |
| **Proxy inverso** (intermediario colocado delante de los servidores) | Recibir las peticiones y elegir un servidor | [Proxys, balanceo de carga y CDN](/?c=reseau&s=reseaux-en-production&p=proxys-repartition-de-charge-et-cdn) |
| **CDN** (red de servidores de copias, repartida por el mundo) | Servir los archivos comunes cerca del usuario | [Proxys, balanceo de carga y CDN](/?c=reseau&s=reseaux-en-production&p=proxys-repartition-de-charge-et-cdn#cdn) |
| Redes virtuales | Rehacer este esquema con contenedores o en un proveedor de alojamiento | [Redes de los contenedores y de la nube](/?c=reseau&s=reseaux-en-production&p=reseaux-docker-kubernetes-et-cloud) |

Una petición del cliente atraviesa el esquema de arriba abajo, y la respuesta vuelve por el mismo camino. La base de datos nunca es accesible desde Internet.

## En esta subsección

| Orden | Capítulo | La pregunta que trata |
|---|---|---|
| 1 | [Cortafuegos y segmentación](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) | ¿Quién tiene derecho a hablar con quién? |
| 2 | [Las VPN](/?c=reseau&s=reseaux-en-production&p=vpn) | ¿Cómo unir lugares alejados a través de Internet? |
| 3 | [Proxys, balanceo de carga y CDN](/?c=reseau&s=reseaux-en-production&p=proxys-repartition-de-charge-et-cdn) | ¿Cómo aguantar cuando las peticiones se multiplican? |
| 4 | [Redes de los contenedores y de la nube](/?c=reseau&s=reseaux-en-production&p=reseaux-docker-kubernetes-et-cloud) | ¿En qué se convierten estas nociones en redes virtuales? |
