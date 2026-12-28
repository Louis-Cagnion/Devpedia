---
order: 4
---

# Le Wi-Fi

Le **Wi-Fi** relie des appareils à un réseau local par les ondes radio, sans câble. Il suit les normes [IEEE 802.11](https://standards.ieee.org/ieee/802.11/7028/) (IEEE : une association d'ingénieurs qui normalise). Ce chapitre suit [Ethernet](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) : mêmes adresses MAC (le numéro d'une carte réseau), mais un support partagé et ouvert à tous ceux qui sont à portée.

## Point d'accès et nom du réseau

Un **point d'accès** est l'appareil qui émet et reçoit les ondes et relie les appareils sans fil au reste du réseau. Dans une maison, il est intégré à la box.

```text
  téléphone  )))        (((
                  point d'accès ------ câble ------ reste du réseau
  portable   )))        (((
```

| Terme | Sens |
|---|---|
| **SSID** (*Service Set Identifier*) | Le nom du réseau, celui qu'on choisit dans la liste |
| **BSSID** (*Basic Service Set Identifier*) | L'adresse MAC du point d'accès |
| **Balise** (*beacon*) | Message que le point d'accès émet régulièrement pour annoncer son nom et sa sécurité |
| **Association** | L'étape par laquelle un appareil demande à rejoindre le réseau et reçoit un accord |

Le parcours d'un appareil qui se connecte, d'après la [RFC 8110](https://www.rfc-editor.org/rfc/rfc8110) (un document de référence d'Internet) :

| Étape | Ce qui se passe |
|---|---|
| 1. Découvrir | L'appareil entend les balises, ou envoie une demande de recherche |
| 2. S'authentifier | Un échange préalable, vide le plus souvent |
| 3. S'associer | L'appareil demande l'accès, le point d'accès répond |
| 4. Échanger des clés | Sur un réseau protégé, un échange en quatre messages prouve qu'on connaît le secret et crée les clés de chiffrement |

## Partager l'air

Tous les appareils d'un réseau Wi-Fi, point d'accès compris, **partagent le même air**. Si deux émettent en même temps, leurs signaux se mélangent : c'est une **collision**. Le Wi-Fi est en **semi-duplex** (*half-duplex*) : on émet ou on reçoit, pas les deux à la fois.

Comme un émetteur radio ne peut pas détecter la collision pendant qu'il émet, le Wi-Fi cherche à l'éviter. La méthode s'appelle **CSMA/CA** (*Carrier Sense Multiple Access with Collision Avoidance*, accès multiple avec écoute de la porteuse et évitement de collision).

```text
canal occupé ?  --oui-->  attendre
      |
      non
      v
patienter un court délai fixe, puis un délai tiré au hasard
      |
      v
émettre  -->  le destinataire renvoie un accusé  -->  pas d'accusé ? recommencer
```

| Mot | Sens |
|---|---|
| **Écouter avant de parler** | Vérifier que le canal est libre |
| **Délai aléatoire** | Évite que deux appareils qui attendaient repartent au même instant |
| **Accusé de réception** | Court message du destinataire qui dit « reçu » |
| **Canal** | La tranche de fréquences radio utilisée par le réseau |

La [RFC 8325](https://www.rfc-editor.org/rfc/rfc8325) décrit ce mécanisme. Les messages envoyés à **plusieurs** appareils à la fois (diffusion, ou **multidiffusion** vers un groupe) n'ont pas d'accusé de réception : ils se perdent plus facilement, et partent souvent au débit le plus lent (la [RFC 9119](https://www.rfc-editor.org/rfc/rfc9119) le détaille).

Le **débit** (bits transmis par seconde) varie aussi avec la distance au point d'accès : une liaison lointaine utilise un codage plus robuste mais plus lent, qui occupe l'air plus longtemps et ralentit tout le monde.

## Chiffrement

**Chiffrer**, c'est transformer les données pour que seul celui qui possède la clé puisse les lire. Sur les ondes, c'est indispensable : n'importe qui à portée reçoit le signal.

| Mode | Protection sur les ondes | Remarque |
|---|---|---|
| **Ouvert** | Aucune | Le contenu non chiffré par ailleurs est lisible par les voisins |
| **Ouvert amélioré** (*Enhanced Open*, ou **OWE**) | Chiffrement sans mot de passe | Ne vérifie pas l'identité du point d'accès |
| **WPA2** | Chiffrement avec un secret partagé | Génération précédente |
| **WPA3** | Chiffrement renforcé, mieux protégé contre les essais de mots de passe | À choisir quand les appareils le permettent |

**WPA** (*Wi-Fi Protected Access*) désigne les normes de protection certifiées par la [Wi-Fi Alliance](https://www.wi-fi.org/security), l'association qui certifie le matériel Wi-Fi.

> **Attention :** un mot de passe affiché au comptoir d'un café ne protège pas vos échanges des autres clients. En WPA2, avec un secret connu de tous, un observateur qui capte l'échange de clés d'un appareil peut calculer ses clés ([RFC 8110](https://www.rfc-editor.org/rfc/rfc8110)). WPA3 empêche cette écoute passive, mais pas un faux point d'accès créé avec le même nom et le même mot de passe.

Le chiffrement Wi-Fi protège seulement **la portion radio**, de l'appareil au point d'accès. Au-delà, les données repartent sur le câble et Internet : seul un chiffrement de bout en bout comme HTTPS (le web chiffré) les protège jusqu'au serveur.

## Ethernet ou Wi-Fi

| Critère | Ethernet (câble) | Wi-Fi |
|---|---|---|
| Support | Un câble par appareil vers le commutateur | L'air, partagé par tous |
| Stabilité | Régulière | Dépend de la distance, des murs, des voisins |
| Mobilité | Aucune | Totale dans la portée |
| Qui peut écouter | Qui accède au câble ou à un appareil du réseau | Qui est à portée des ondes |
| Accès simultané | Chaque prise émet quand elle veut | Chacun attend son tour |

Les deux ont des signaux qui se propagent à une vitesse voisine de la lumière : la différence vient du débit et de la régularité, pas d'une onde « plus lente » ([du disque au signal](/?c=reseau&s=bases-et-reseau-local&p=du-disque-au-signal)).

Les trames Wi-Fi ont leur propre format. Le point d'accès recopie le contenu d'une trame radio dans une trame Ethernet, et inversement, ce qui réunit les appareils filaires et sans fil dans le même réseau local.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Se croire à l'abri parce qu'il y a un mot de passe | Un secret partagé largement protège peu | Utiliser HTTPS, et un [VPN](/?c=reseau&s=reseaux-en-production&p=vpn) (un tunnel chiffré) sur un réseau public |
| Croire que masquer le SSID protège | Le SSID sert à désigner le réseau, ce n'est pas un secret | Protéger par le chiffrement, pas par le secret du nom |
| Attribuer toute lenteur à Internet | Le Wi-Fi lui-même peut être le goulet | Comparer avec un câble |
| Se connecter à un réseau au nom connu sans vérifier | N'importe qui peut créer un point d'accès portant le même nom | Ne pas ignorer les avertissements du navigateur sur le [certificat](/?c=securite&s=cybersecurite&p=cryptographie-appliquee) (la pièce d'identité d'un site) |

## Bonnes pratiques

- Choisir WPA3, sinon WPA2, avec un mot de passe long et propre à ce réseau.
- Changer le mot de passe par défaut de la box et la tenir à jour.
- Placer le point d'accès au centre du logement, loin des obstacles.
- Câbler les postes fixes qui transfèrent beaucoup.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Point d'accès, SSID | Relie le sans-fil au réseau ; le nom choisi dans la liste |
| Air partagé | Semi-duplex, CSMA/CA, accusés de réception |
| Chiffrement | WPA3 de préférence ; il s'arrête au point d'accès |
| Câble contre ondes | Le câble est plus régulier et moins exposé |
