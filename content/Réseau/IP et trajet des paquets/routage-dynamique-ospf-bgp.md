---
order: 9
---

# Le routage dynamique : OSPF et BGP

Une [table de routage](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage) (la liste « pour telle destination, passer par là ») se remplit à la main sur un petit réseau. Quand les routeurs sont nombreux, ils s'échangent eux-mêmes leurs connaissances.

## Statique ou dynamique

Un **routeur** est un appareil qui relie des réseaux. Un **protocole de routage** est le langage par lequel des routeurs s'annoncent les destinations qu'ils savent joindre.

| Critère | Routage **statique** | Routage **dynamique** |
|---|---|---|
| Qui écrit les routes | L'administrateur | Les routeurs, par échange |
| Panne d'un lien | La route reste fausse | Un autre chemin est calculé |
| Coût | Rien à faire tourner, mais tout à maintenir | Un protocole à configurer et surveiller |
| Usage | Maison, petit réseau, une seule sortie | Réseaux à plusieurs chemins |

```text
        R1 -------- R2
        |            |          le lien R1-R2 coupe :
        |            |          R1 peut encore atteindre R2 par R3 et R4
        R3 -------- R4
```

## Systèmes autonomes

Internet est un assemblage de réseaux indépendants. Un **système autonome** (*AS*, *Autonomous System*) est un ensemble de blocs d'adresses géré avec une politique de routage unique : un opérateur, un grand hébergeur, une université ([RFC 1930](https://www.rfc-editor.org/rfc/rfc1930), une RFC étant un document de référence d'Internet). Chaque AS porte un numéro.

| Plage de numéros | Usage |
|---|---|
| `64496` à `64511` | Documentation ([RFC 5398](https://www.rfc-editor.org/rfc/rfc5398)) |
| `64512` à `65534` | Usage privé ([RFC 6996](https://www.rfc-editor.org/rfc/rfc6996)) |

Deux familles de protocoles en découlent :

| Famille | Où | Protocole principal |
|---|---|---|
| **IGP** (*Interior Gateway Protocol*, protocole interne) | À l'intérieur d'un AS | OSPF |
| **EGP** (*Exterior Gateway Protocol*, protocole externe) | Entre des AS | BGP |

```text
  AS 64496                              AS 64497
 [ R -- R -- R ]  <---- BGP ---->  [ R -- R ]
   OSPF dedans                       OSPF dedans
```

## OSPF

**OSPF** (*Open Shortest Path First*, « le plus court chemin d'abord ») est un protocole **à état de liens** : chaque routeur décrit ses liens, tous reçoivent ces descriptions et construisent la **même carte**, puis chacun y calcule ses plus courts chemins ([RFC 2328](https://www.rfc-editor.org/rfc/rfc2328) pour IPv4, [RFC 5340](https://www.rfc-editor.org/rfc/rfc5340) pour IPv6).

| Étape | Ce qui se passe |
|---|---|
| 1 | Les voisins se découvrent par des messages *Hello* (« bonjour, je suis là ») |
| 2 | Ils synchronisent leur carte (la base d'état des liens) |
| 3 | Chaque changement est propagé à tous les routeurs de la zone |
| 4 | Chacun applique l'**algorithme de Dijkstra**, qui trouve les chemins de coût minimal |

Chaque lien a un **coût** : plus il est bas, plus le chemin est préféré.

```text
        R1 ---(1)--- R2 ---(1)--- R4          R1 vers R4 par R2 : coût 2
         \                        /           R1 vers R4 par R3 : coût 11
          ------(10)--- R3 --(1)--            -> le chemin par R2 est choisi
```

Pour rester efficace, un grand réseau est découpé en **zones** (*areas*) reliées à une zone centrale, la **zone 0** (*backbone*). OSPF voyage directement dans des paquets IP (numéro de protocole 89), sans passer par TCP ni UDP, les protocoles de transport.

## BGP

**BGP** (*Border Gateway Protocol*, protocole de passerelle de bordure) relie les AS. Deux routeurs voisins, les **pairs**, ouvrent une connexion [TCP](/?c=reseau&s=transport-et-programmation-reseau&p=sockets-et-io-non-bloquante) (le transport fiable) sur le **port** 179 (un numéro qui désigne le programme visé) et s'annoncent des préfixes, c'est-à-dire des [blocs d'adresses](/?c=reseau&s=ip-et-trajet-des-paquets&p=sous-reseaux-et-cidr) ([RFC 4271](https://www.rfc-editor.org/rfc/rfc4271)).

Chaque annonce porte la liste des AS traversés, l'attribut `AS_PATH` :

```text
AS 64496 annonce 203.0.113.0/24
AS 64497 la relaie :  203.0.113.0/24, AS_PATH = 64497 64496
AS 64498 la relaie :  203.0.113.0/24, AS_PATH = 64498 64497 64496
```

| Règle | Effet |
|---|---|
| Un AS refuse une annonce contenant déjà son numéro | Pas de boucle |
| Chaque AS choisit selon sa **politique** (accords, coûts) | Le chemin retenu n'est pas forcément le plus court |
| Une annonce peut être **retirée** | La destination disparaît par cette voie |
| Des messages *keepalive* (« toujours là ») maintiennent la session | Sans eux, les routes du pair sont abandonnées |

| Critère | OSPF | BGP |
|---|---|---|
| Portée | Dans un AS | Entre AS |
| Connaissance | La carte complète de la zone | Les chemins annoncés par les voisins |
| Critère de choix | Coût le plus bas | Politique, puis attributs dont la longueur du `AS_PATH` |
| Transport | Directement sur IP | Sur TCP |

BGP ne prévoit pas en lui-même de vérifier qu'un AS a le droit d'annoncer un préfixe ([RFC 4272](https://www.rfc-editor.org/rfc/rfc4272)). Une annonce erronée et plus précise attire le trafic, car le [préfixe le plus long](/?c=reseau&s=ip-et-trajet-des-paquets&p=routage#prefixe-le-plus-long) l'emporte. La **validation d'origine** par RPKI, des déclarations signées qui disent quel AS peut annoncer quel préfixe, sert à la filtrer ([RFC 6811](https://www.rfc-editor.org/rfc/rfc6811)).

## Panne et convergence

La **convergence** est le moment où tous les routeurs ont de nouveau une vision cohérente après un changement. Pendant ce temps, des paquets peuvent être perdus ou tourner en boucle (le [TTL](/?c=reseau&s=ip-et-trajet-des-paquets&p=trajet-d-un-paquet#ttl), compteur de relais restants, les arrête).

| Étape après une coupure | |
|---|---|
| 1 | La panne est détectée (liaison tombée, ou silence du voisin) |
| 2 | L'information est diffusée aux autres routeurs |
| 3 | Chacun recalcule ses routes |
| 4 | Les tables sont mises à jour |

Pour essayer ces protocoles sur une machine Linux, des logiciels libres existent, comme [FRRouting](https://frrouting.org/). Aucune configuration n'a été rejouée pour ce chapitre.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Croire que BGP choisit le chemin le plus rapide | Il suit la politique et les AS, pas les délais | Mesurer la latence (le délai de transmission), ne pas la déduire |
| Annoncer par erreur les préfixes d'un autre | Le trafic est détourné | Filtrer les annonces entrantes et sortantes |
| Lancer un protocole de routage vers un réseau inconnu | Un voisin malveillant peut injecter des routes | Limiter les voisins et les authentifier |
| Utiliser le dynamique pour un réseau à une seule sortie | Complexité sans bénéfice | Une route par défaut suffit |

## Bonnes pratiques

- Rester en statique tant qu'il n'y a qu'un chemin.
- Documenter les zones et les numéros d'AS.
- Surveiller les sessions de routage comme un service critique.
- Utiliser les numéros et blocs de documentation dans les exemples.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Dynamique | Les routeurs s'échangent leurs routes et s'adaptent aux pannes |
| AS | Un réseau sous une politique unique, avec un numéro |
| OSPF | Interne, à état de liens, coût minimal |
| BGP | Entre AS, chemins d'AS et politiques |
| Convergence | Temps pour retrouver des tables cohérentes |
