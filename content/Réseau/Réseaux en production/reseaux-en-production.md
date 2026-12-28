---
order: 7
---

# Réseaux en production

Un réseau **en production** est celui qui sert de vrais utilisateurs, par opposition à la machine où l'on développe. Il doit filtrer ce qui entre, relier des lieux éloignés et tenir quand les demandes se multiplient. Cette sous-section rassemble les équipements et les logiciels qui s'en chargent.

## Schéma d'une architecture complète

Le serveur `www.exemple.test` n'est plus une seule machine : son adresse publique `203.0.113.10` est tenue par un **pare-feu** (un filtre du trafic), derrière lequel plusieurs machines se partagent le travail. La box de la maison y fait la [traduction d'adresses](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat) (NAT). Les adresses en `10.0.x.x` sont des [adresses privées](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#adresses-privees-et-publiques), inventées pour l'exemple.

```text
 client 192.168.1.10
        |
 box (NAT), passerelle 192.168.1.1
        |
    Internet
        |
 [ pare-feu externe ]  203.0.113.10, port 443
        |
 DMZ          10.0.1.0/24    10.0.1.10  proxy inverse et répartiteur
        |
 [ pare-feu interne ]
        |
 application  10.0.2.0/24    10.0.2.11 et 10.0.2.12  (port 3000)
        |
 données      10.0.3.0/24    10.0.3.10  base de données (port 3306)

 administrateur -- VPN (tunnel chiffré) --> pare-feu externe --> réseaux internes
```

| Élément | Son rôle | Chapitre |
|---|---|---|
| Pare-feu | Ne laisser passer que les échanges prévus | [Pare-feu et segmentation](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) |
| **DMZ** (*demilitarized zone*, zone tampon) | Isoler les machines joignables depuis Internet | [Pare-feu et segmentation](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation#zones-et-dmz) |
| VPN | Faire entrer une personne ou un site distant par un tunnel chiffré | [Les VPN](/?c=reseau&s=reseaux-en-production&p=vpn) |
| **Proxy inverse** (intermédiaire placé devant les serveurs) | Recevoir les requêtes et choisir un serveur | [Proxys, répartition de charge et CDN](/?c=reseau&s=reseaux-en-production&p=proxys-repartition-de-charge-et-cdn) |
| **CDN** (réseau de serveurs de copies, réparti dans le monde) | Servir les fichiers communs près de l'utilisateur | [Proxys, répartition de charge et CDN](/?c=reseau&s=reseaux-en-production&p=proxys-repartition-de-charge-et-cdn#cdn) |
| Réseaux virtuels | Refaire ce schéma avec des conteneurs ou chez un hébergeur | [Réseaux des conteneurs et du cloud](/?c=reseau&s=reseaux-en-production&p=reseaux-docker-kubernetes-et-cloud) |

Une requête du client traverse le schéma de haut en bas, et la réponse remonte par le même chemin. La base de données n'est jamais joignable depuis Internet.

## Dans cette sous-section

| Ordre | Chapitre | La question traitée |
|---|---|---|
| 1 | [Pare-feu et segmentation](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) | Qui a le droit de parler à qui ? |
| 2 | [Les VPN](/?c=reseau&s=reseaux-en-production&p=vpn) | Comment relier des lieux éloignés par Internet ? |
| 3 | [Proxys, répartition de charge et CDN](/?c=reseau&s=reseaux-en-production&p=proxys-repartition-de-charge-et-cdn) | Comment tenir quand les demandes se multiplient ? |
| 4 | [Réseaux des conteneurs et du cloud](/?c=reseau&s=reseaux-en-production&p=reseaux-docker-kubernetes-et-cloud) | Que deviennent ces notions dans des réseaux virtuels ? |
