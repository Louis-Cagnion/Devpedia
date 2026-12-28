---
order: 4
---

# Servicios de red

Una máquina que se une a una red necesita una dirección, traducir nombres en direcciones y una hora correcta. Unos programas presentes en la red le prestan estos servicios automáticamente: esta subsección los presenta, junto con otras formas de encontrarse y compartir entre máquinas.

## Lo que una red hace automáticamente

Un **servicio de red** es un programa que responde a las peticiones de otras máquinas, cada uno según un **protocolo** (un conjunto de reglas de intercambio).

| Necesidad del puesto | Sin servicio | Servicio | Siglas desarrolladas |
|---|---|---|---|
| Una [dirección IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) | Escribirla a mano en cada máquina | **DHCP** | *Dynamic Host Configuration Protocol* |
| Traducir un nombre en dirección | Saberse las direcciones de memoria | **DNS** | *Domain Name System* |
| Una hora correcta | Ajustar cada reloj | **NTP** | *Network Time Protocol* |
| Encontrar una impresora cercana | Conocer su dirección | **mDNS** y **DNS-SD** | *Multicast DNS*, *DNS-Based Service Discovery* |

## La llegada de un puesto

El cliente del [hilo conductor](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) se conecta en casa. Esto es, en un orden típico, lo que pide antes de mostrar la página de `www.exemple.test`.

```text
cliente                             router 192.168.1.1          servidores lejanos
  |  1. DHCP: «¿una dirección?» ---------->|
  |<-- 192.168.1.10, puerta, DNS ----------|
  |  2. ARP: «¿la MAC del router?» ------->|
  |  3. DNS: «¿www.exemple.test?» -------->| ------------------> servidores de nombres
  |<-- 203.0.113.10 -----------------------|
  |  4. NTP: «¿qué hora es?» ------------------------------------> servidor de hora
  |  5. conexión al servidor web, puerto 443 --------------------> 203.0.113.10
```

| Paso | Capítulo |
|---|---|
| 1 | [DHCP](/?c=reseau&s=services-reseau&p=dhcp) |
| 2 | [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins), que encuentra el número de la tarjeta de red (**dirección MAC**) |
| 3 | [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) |
| 4 | [NTP](/?c=reseau&s=services-reseau&p=ntp) |
| 5 | [Conexión TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) |

## En esta subsección

| Orden | Capítulo | La pregunta que trata |
|---|---|---|
| 1 | [DHCP](/?c=reseau&s=services-reseau&p=dhcp) | ¿De dónde viene la dirección de un puesto? |
| 2 | [DNS: resolver un nombre](/?c=reseau&s=services-reseau&p=dns-resolution) | ¿Quién sabe a qué dirección corresponde un nombre? |
| 3 | [DNS: registros y caché](/?c=reseau&s=services-reseau&p=dns-enregistrements-et-cache) | ¿Qué contiene el DNS y cuánto tiempo se recuerda? |
| 4 | [Sincronizar la hora con NTP](/?c=reseau&s=services-reseau&p=ntp) | ¿Cómo ajustar un reloj a través de una red? |
| 5 | [Difusión y multidifusión](/?c=reseau&s=services-reseau&p=diffusion-et-multidiffusion) | ¿Cómo hablar a varias máquinas de una vez? |
| 6 | [El descubrimiento de servicios](/?c=reseau&s=services-reseau&p=decouverte-de-services) | ¿Cómo encontrar un servicio sin conocer su dirección? |
| 7 | [Los protocolos entre pares (P2P)](/?c=reseau&s=services-reseau&p=protocoles-pair-a-pair) | ¿Cómo compartir entre máquinas que son a la vez clientes y servidores? |
