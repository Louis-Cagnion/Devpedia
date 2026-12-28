---
order: 1
---

# Client, serveur et formes de réseaux

Avant de parler de câbles et d'adresses, il faut savoir qui fait quoi dans un échange, jusqu'où s'étend un réseau et comment les machines y sont reliées. Ce chapitre pose ce vocabulaire. Il suppose seulement qu'un [réseau](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local) relie des machines qui s'échangent des données.

## Client et serveur

Quand vous ouvrez une page web, deux programmes se parlent : votre navigateur demande, un programme sur une autre machine répond.

| Rôle | Ce qu'il fait | Exemple |
|---|---|---|
| **Client** | Commence l'échange en demandant un service | Le navigateur qui demande une page |
| **Serveur** | Attend les demandes et y répond | Le programme web qui renvoie la page |

```text
   client                                  serveur
     |  -- requête : « donne-moi la page » -->  |
     |                                          |   prépare la réponse
     |  <-- réponse : « voici la page » ------  |
```

La **requête** est le message de demande, la **réponse** le message de retour. Ces deux mots décrivent un **rôle** et non une machine : le même ordinateur peut être client pour une page web et serveur pour le partage de ses fichiers. La [RFC 4949](https://www.rfc-editor.org/rfc/rfc4949), le glossaire de sécurité d'Internet, définit le client comme l'entité qui demande et utilise un service, et le serveur comme celle qui le fournit.

| Question | Client | Serveur |
|---|---|---|
| Qui parle en premier ? | Lui | Il attend |
| Combien de correspondants ? | Souvent un à la fois par échange | Souvent beaucoup en même temps |
| Où tourne-t-il ? | Sur le poste, le téléphone | Sur une machine allumée en permanence |

Un modèle existe sans serveur central, où chaque machine joue les deux rôles : le [pair-à-pair](/?c=reseau&s=services-reseau&p=protocoles-pair-a-pair).

## LAN et WAN

Les réseaux se classent d'abord par leur étendue.

| Sigle | Nom | Étendue | Qui le gère | Exemple |
|---|---|---|---|---|
| **LAN** (*Local Area Network*) | Réseau local | Un logement, un bureau, un bâtiment | La personne ou l'entreprise sur place | Les appareils reliés à votre box |
| **WAN** (*Wide Area Network*) | Réseau étendu | Une ville, un pays, le monde | Des opérateurs de télécommunication | Les lignes d'un fournisseur d'accès |

**Internet** est l'interconnexion mondiale de très nombreux réseaux. Votre maison est un LAN ; la box la relie au WAN de votre **fournisseur d'accès** (l'entreprise qui vous vend la connexion à Internet).

```text
   LAN (maison)                         WAN (opérateur, puis Internet)

  PC ---+
        +--- box ================ fournisseur d'accès ====== ... ====== serveur
  tél. -+
```

## Les topologies

La **topologie** d'un réseau est la forme de ses liaisons : qui est relié à qui. Quatre formes de base reviennent.

```text
    ÉTOILE              BUS                      ANNEAU            MAILLAGE

      PC           PC    PC    PC              PC ---- PC         PC ------ PC
      |            |     |     |               |       |          |  \    / |
PC--centre--PC   ==+=====+=====+==             |       |          |    \/   |
      |              un seul câble             PC ---- PC         |    /\   |
      PC                partagé                                   |  /    \ |
                                                                  PC ------ PC
```

| Topologie | Principe | Avantage | Faiblesse |
|---|---|---|---|
| **Étoile** | Chaque machine est reliée à un appareil central | Une liaison coupée n'isole qu'une machine | Si le centre tombe, tout tombe |
| **Bus** | Toutes les machines sont sur un même câble | Peu de câble | Le câble est partagé : deux émissions simultanées se gênent, et une coupure casse le réseau |
| **Anneau** | Chaque machine est reliée à deux voisines, en boucle | Un ordre de passage clair | Une coupure interrompt la boucle, sauf anneau double |
| **Maillage** | Plusieurs chemins entre les machines | Une liaison coupée se contourne | Beaucoup de liaisons à installer |

Un réseau domestique ou de bureau filaire est aujourd'hui construit en **étoile** : chaque poste a son câble vers l'appareil central, un [commutateur](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs). Internet, lui, ressemble à un maillage : il existe souvent plusieurs chemins entre deux réseaux.

## La box

La **box** d'un fournisseur d'accès est un seul boîtier qui tient plusieurs rôles.

| Rôle dans la box | Ce qu'il fait | Détail |
|---|---|---|
| **Commutateur** | Relie les appareils branchés par câble | [Ethernet et commutateurs](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) |
| **Point d'accès Wi-Fi** | Relie les appareils sans fil au même réseau | [Le Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi) |
| **Routeur** | Relie le réseau de la maison à celui du fournisseur | [Fondamentaux réseau](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) |

Dans le [fil rouge](/?c=reseau&s=bases-et-reseau-local&p=bases-et-reseau-local), la box est la passerelle `192.168.1.1` et le serveur `203.0.113.10` se trouve au-delà du WAN.

## Les pièges

| Piège | Pourquoi c'est faux | Bonne façon de voir |
|---|---|---|
| « Un serveur est une grosse machine » | C'est d'abord un programme qui attend des demandes ; il peut tourner sur un petit ordinateur | Parler du rôle, puis de la machine qui le porte |
| « La box est un routeur, point » | Elle cumule commutateur, point d'accès et routeur | Nommer le rôle en cause quand on cherche une panne |
| « LAN veut dire câble » | Un réseau Wi-Fi de maison est aussi un LAN | LAN et WAN disent l'étendue, pas le support |
| « Étoile Wi-Fi ou étoile filaire, c'est pareil » | Sans fil, tous les appareils partagent le même air | Voir [le Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi) |

## Bonnes pratiques

- Face à une panne, identifier d'abord qui est client et qui est serveur dans l'échange qui échoue.
- Dessiner la topologie de son réseau (boîtes et traits) avant de modifier un branchement.
- Ne pas exposer un serveur à Internet sans le vouloir : un serveur attend des demandes, donc il peut aussi en recevoir d'inconnus.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Client et serveur | Des rôles : l'un demande, l'autre attend et répond |
| LAN et WAN | Réseau local contre réseau étendu |
| Topologies | Étoile, bus, anneau, maillage ; le filaire actuel est en étoile |
| La box | Commutateur, point d'accès Wi-Fi et routeur dans un seul boîtier |
