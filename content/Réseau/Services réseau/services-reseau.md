---
order: 4
---

# Services réseau

Une machine qui rejoint un réseau a besoin d'une adresse, de traduire des noms en adresses et d'une heure juste. Des programmes présents sur le réseau lui rendent ces services automatiquement : cette sous-section les présente, ainsi que d'autres façons de se trouver et de partager entre machines.

## Ce qu'un réseau rend automatiquement

Un **service réseau** est un programme qui répond aux demandes d'autres machines, chacun selon un **protocole** (un ensemble de règles d'échange).

| Besoin du poste | Sans service | Service | Sigle développé |
|---|---|---|---|
| Une [adresse IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) | La saisir à la main sur chaque machine | **DHCP** | *Dynamic Host Configuration Protocol* |
| Traduire un nom en adresse | Retenir les adresses par cœur | **DNS** | *Domain Name System* |
| Une heure juste | Régler chaque horloge | **NTP** | *Network Time Protocol* |
| Trouver une imprimante voisine | Connaître son adresse | **mDNS** et **DNS-SD** | *Multicast DNS*, *DNS-Based Service Discovery* |

## L'arrivée d'un poste

Le client du [fil rouge](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) se branche à la maison. Voici, dans un ordre typique, ce qu'il demande avant d'afficher la page de `www.exemple.test`.

```text
client                              box 192.168.1.1            serveurs lointains
  |  1. DHCP : « une adresse ? »  -------->|
  |<-- 192.168.1.10, passerelle, DNS ------|
  |  2. ARP : « la MAC de la box ? » ----->|
  |  3. DNS : « www.exemple.test ? » ----->| ------------------> serveurs de noms
  |<-- 203.0.113.10 -----------------------|
  |  4. NTP : « quelle heure ? » -------------------------------> serveur de temps
  |  5. connexion au serveur web, port 443 ---------------------> 203.0.113.10
```

| Étape | Chapitre |
|---|---|
| 1 | [DHCP](/?c=reseau&s=services-reseau&p=dhcp) |
| 2 | [ARP](/?c=reseau&s=bases-et-reseau-local&p=arp-et-decouverte-des-voisins), qui trouve le numéro de la carte réseau (**adresse MAC**) |
| 3 | [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) |
| 4 | [NTP](/?c=reseau&s=services-reseau&p=ntp) |
| 5 | [Connexion TCP](/?c=reseau&s=transport-et-programmation-reseau&p=connexion-tcp) |

## Dans cette sous-section

| Ordre | Chapitre | La question traitée |
|---|---|---|
| 1 | [DHCP](/?c=reseau&s=services-reseau&p=dhcp) | D'où vient l'adresse d'un poste ? |
| 2 | [DNS : résoudre un nom](/?c=reseau&s=services-reseau&p=dns-resolution) | Qui sait à quelle adresse correspond un nom ? |
| 3 | [DNS : enregistrements et cache](/?c=reseau&s=services-reseau&p=dns-enregistrements-et-cache) | Que contient le DNS, et combien de temps le retient-on ? |
| 4 | [Synchroniser l'heure avec NTP](/?c=reseau&s=services-reseau&p=ntp) | Comment régler une horloge à travers un réseau ? |
| 5 | [Diffusion et multidiffusion](/?c=reseau&s=services-reseau&p=diffusion-et-multidiffusion) | Comment parler à plusieurs machines d'un coup ? |
| 6 | [La découverte de services](/?c=reseau&s=services-reseau&p=decouverte-de-services) | Comment trouver un service sans connaître son adresse ? |
| 7 | [Les protocoles pair-à-pair](/?c=reseau&s=services-reseau&p=protocoles-pair-a-pair) | Comment partager entre machines à la fois clientes et serveurs ? |
