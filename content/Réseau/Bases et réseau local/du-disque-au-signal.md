---
order: 2
---

# Du disque au signal

Vous envoyez un fichier. Il est enregistré sur un disque, et il arrive sur une autre machine par un câble ou par les ondes. Entre les deux, **rien de matériel ne quitte le disque** : seule une information est lue, recopiée puis transformée en signal. Ce chapitre suit ce trajet. Il suppose connus le [bit, l'octet et la RAM](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage) (un bit vaut 0 ou 1, un octet réunit 8 bits, la RAM est la mémoire de travail).

```text
disque  -->  contrôleur  -->  RAM  -->  carte réseau  -->  support  -->  carte réseau
(état)       (lit 0/1)        (octets)   (module)          (signal)      (démodule)
```

## Ce qui est lu sur le disque

Un disque garde des bits dans de très nombreuses petites cellules. Chacune est dans un **état**, et c'est cet état qui est lu.

| Disque | Comment un bit est gardé | Modèle simple |
|---|---|---|
| **SSD** (disque à puces, sans pièce mobile) | Une cellule retient ou non une **charge électrique** (une petite quantité d'électricité piégée) | Chargée ou non = 0 ou 1 |
| **Disque dur** (plateaux qui tournent) | Une petite zone est **aimantée** dans un sens ou dans l'autre | Un sens ou l'autre = 0 ou 1 |

C'est un modèle simplifié : les disques réels utilisent des codages plus élaborés. L'idée reste exacte : **on lit un état, on n'emporte rien**. Les charges du SSD et l'aimantation du disque dur restent en place ; le fichier est toujours là après l'envoi.

Le **contrôleur** du disque est le circuit qui lit ces cellules et les traduit en une suite de 0 et de 1.

## Du bit à l'octet

Huit bits forment un **octet**. Un caractère simple tient dans un octet, grâce à une table qui associe un nombre à chaque caractère : l'[ASCII](/?c=donnees&s=representation-des-donnees&p=encodage-des-textes). La lettre `a` y vaut 97, écrit `01100001` en [binaire](/?c=donnees&s=representation-des-donnees&p=binaire-et-hexadecimal) (l'écriture des nombres avec des 0 et des 1 seulement).

| Position (poids) | 128 | 64 | 32 | 16 | 8 | 4 | 2 | 1 |
|---|---|---|---|---|---|---|---|---|
| Bit | 0 | 1 | 1 | 0 | 0 | 0 | 0 | 1 |
| Compté | | 64 | 32 | | | | | 1 |

On additionne les poids des bits à 1 : 64 + 32 + 1 = **97**. Le fichier qui contient le texte `a` contient donc l'octet `01100001`.

## De la RAM à la carte réseau

Le programme qui envoie ne transmet pas directement depuis le disque. Les octets passent d'abord par la **RAM**, la mémoire de travail du processeur.

| Étape | Qui agit | Ce qui se passe |
|---|---|---|
| 1. Lecture | Le contrôleur du disque | Lit les cellules et produit des octets |
| 2. Mise en mémoire | Le [système d'exploitation](/?c=infrastructure-devops&s=systemes-d-exploitation&p=systemes-d-exploitation) (le logiciel qui gère la machine) | Range ces octets dans la RAM |
| 3. Remise | Le système d'exploitation | Confie les octets à la carte réseau |
| 4. Émission | La **carte réseau** (le composant qui relie la machine au réseau) | Transforme les bits en signal |

Les octets sont découpés en morceaux avant de partir, chacun accompagné d'une adresse : voir [les trames](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs).

## Modulation et démodulation

Un bit n'est pas un objet : pour le transporter, il faut **faire varier quelque chose** que le récepteur sait mesurer. Faire varier un signal pour y inscrire des bits s'appelle la **modulation** ; retrouver les bits à partir du signal reçu s'appelle la **démodulation**.

Une **onde** radio est une vibration qui se propage, avec une **amplitude** (sa hauteur, donc sa force) et une **phase** (où elle en est dans son cycle, c'est-à-dire si elle commence par monter ou par descendre).

Version simplifiée, avec l'amplitude seule :

| Bit à envoyer | Ce que produit l'émetteur | Ce que mesure le récepteur |
|---|---|---|
| `1` | Une onde de forte amplitude | Amplitude forte : il note `1` |
| `0` | Une onde de faible amplitude | Amplitude faible : il note `0` |

```text
bits :        1          0          1          1
signal :   /\/\/\     ~~~~~~     /\/\/\     /\/\/\
          (forte)    (faible)    (forte)    (forte)
```

Le Wi-Fi fait mieux : il fait varier **l'amplitude et la phase** à la fois. Chaque état distinct du signal, appelé **symbole**, porte alors plusieurs bits. Cette technique est la **QAM** (*Quadrature Amplitude Modulation*, modulation d'amplitude en quadrature).

| Symbole (exemple fictif à quatre états) | Amplitude | Phase | Bits portés |
|---|---|---|---|
| A | faible | monte d'abord | `00` |
| B | faible | descend d'abord | `01` |
| C | forte | monte d'abord | `10` |
| D | forte | descend d'abord | `11` |

Quatre symboles distincts, donc 2 bits par symbole au lieu d'un. Avec davantage d'états, on transporte encore plus de bits à la fois, mais les états se ressemblent davantage et se confondent plus facilement en présence de parasites. Les réglages réels du Wi-Fi ne sont pas ceux de ce tableau.

La même carte réseau module à l'envoi et démodule à la réception. C'est l'origine du mot **modem** : *modulateur-démodulateur*.

## Câble, fibre, air

Le support change, pas l'idée : un émetteur fait varier quelque chose, un récepteur le mesure.

| Support | Ce qui varie | Remarque |
|---|---|---|
| Câble de cuivre (Ethernet) | Des **tensions** (la différence de potentiel électrique, mesurée en volts) | Des niveaux de tension codent les bits |
| **Fibre optique** (un fil de verre très fin) | De la **lumière** | Insensible aux parasites électriques |
| Air (Wi-Fi) | Une **onde radio** | Traverse les murs, se capte à distance |

| Critère | Ethernet (câble) | Wi-Fi (ondes) |
|---|---|---|
| Stabilité | Plus stable : pas d'interférences d'autres appareils, pas de partage de l'air | Variable selon la distance, les murs, les voisins |
| Portée hors des murs | Celle du câble | Les ondes sortent du logement |
| Interception | Il faut accéder au câble ou à un appareil du réseau | Il suffit d'être à portée ; le chiffrement protège le contenu |

Le détail est dans [Ethernet](/?c=reseau&s=bases-et-reseau-local&p=ethernet-trames-et-commutateurs) et [le Wi-Fi](/?c=reseau&s=bases-et-reseau-local&p=wifi).

## Limites et envoi physique du disque

| Limite | Ce qui arrive | Parade |
|---|---|---|
| **Volume contre débit** | Un gros volume prend des heures | Calculer la durée avant de lancer |
| **RAM volatile** (elle s'efface sans courant) | Une coupure en cours de transfert perd les données en mémoire | Reprendre le transfert, vérifier le fichier reçu |
| **Bruit** (parasites qui brouillent le signal) | Des bits sont mal lus | Les **protocoles** (règles d'échange) détectent l'erreur et peuvent renvoyer |
| **Interception** | Les ondes se captent | **Chiffrer** les données (les rendre illisibles sans la clé) |

Le **débit** est la quantité de bits transmise par seconde. Un Mbit/s vaut un million de bits par seconde, un Gbit/s un milliard. Un octet vaut 8 bits, et 1 Go vaut un milliard d'octets. Voici la durée au mieux, sans rien perdre, pour 500 Go :

| Débit | Calcul | Durée approximative |
|---|---|---|
| 100 Mbit/s | 500 × 8 = 4 000 milliards de bits, divisés par 100 millions | environ 11 heures |
| 1 Gbit/s | les mêmes bits divisés par 1 milliard | environ 1 heure 7 minutes |

Pour un volume énorme, l'alternative est d'**envoyer le disque lui-même** par la poste ou de le porter : la durée du trajet ne dépend plus du débit de la ligne. En échange, il faut protéger le disque (chiffrement, emballage) contre la perte et le vol.

## Les pièges

| Piège | La réalité | Bonne façon de dire |
|---|---|---|
| « L'onde radio est plus lente que le signal électrique du câble » | Les deux se propagent à une vitesse voisine de celle de la lumière | C'est le **débit stable** qui diffère, pas la vitesse de propagation |
| « Le sens de la charge code le bit » | On parle de l'**état** de la cellule (chargée ou non), pas d'un sens | Dire « état de la charge » |
| « Le câble code les bits avec des intensités » | Sur un câble Ethernet, ce sont des **tensions** | Dire « niveaux de tension » |
| « Envoyer un fichier le retire du disque » | Seul son état est lu et recopié | L'original reste tant qu'on ne le supprime pas |

## Bonnes pratiques

- Avant un gros envoi, diviser le volume en bits par le débit pour estimer la durée.
- Préférer le câble pour les transferts longs et lourds.
- Comparer le fichier reçu à l'original (taille ou empreinte, une valeur calculée à partir du contenu, par exemple avec [`sha256sum`](https://man7.org/linux/man-pages/man1/sha256sum.1.html)) quand l'intégrité compte.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Lire n'est pas déplacer | Le disque garde ses cellules ; on copie leur état |
| Octet | 8 bits ; `a` = 97 = `01100001` |
| Trajet | Disque, contrôleur, RAM, carte réseau, support |
| Moduler | Faire varier un signal ; démoduler, le mesurer |
| Support | Tension, lumière ou onde : même principe |
| Alternative | Envoyer le disque quand le volume est énorme |
