---
order: 8
---

# Diagnostic et performances

« Ça ne marche pas » peut venir de n'importe quelle étape d'un échange. Cette sous-section apprend à observer cet échange, à isoler la panne étape par étape et à mesurer la qualité d'une liaison.

## La méthode, couche par couche

Un échange traverse des [couches](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip), c'est-à-dire des étapes empilées dont chacune s'appuie sur celle du dessous. **Diagnostiquer** (chercher l'origine d'une panne) consiste à les vérifier une par une, de la plus basse à la plus haute. La première étape qui échoue désigne la zone à examiner.

Voici le trajet du fil rouge : le client `192.168.1.10` demande une page à `www.exemple.test` (`203.0.113.10`, port 443), en passant par la box `192.168.1.1`.

```text
 client 192.168.1.10 ---- box 192.168.1.1 ---- Internet ---- serveur 203.0.113.10

 à vérifier, de bas en haut :
   5. Application   le serveur répond-il correctement ?
   4. Transport     le port 443 accepte-t-il la connexion ?
   3. DNS           www.exemple.test donne-t-il 203.0.113.10 ?
   2. Routes        le paquet sait-il par où partir ?
   1. IP            le client a-t-il bien 192.168.1.10 ?
```

| Étape | Question posée | Outil Linux principal |
|---|---|---|
| 1. IP | La machine a-t-elle une adresse ? | `ip address` |
| 2. Routes | Sait-elle par où envoyer le paquet ? | `ip route`, `ping`, `tracepath` |
| 3. DNS (l'annuaire qui traduit un nom en adresse) | Le nom donne-t-il la bonne adresse ? | `getent`, `dig` |
| 4. Transport | Un programme écoute-t-il sur le port ? | `ss`, `nc` |
| 5. Application | Que répond le serveur ? | `curl` |

Un **paquet** est un petit bloc de données muni de son adresse de départ et d'arrivée. Un **port** est le numéro qui désigne un programme sur une machine. Ces outils se tapent dans un [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal).

## Dans cette sous-section

| Ordre | Chapitre | La question traitée |
|---|---|---|
| 1 | [Observer un échange avec tcpdump et Wireshark](/?c=reseau&s=diagnostic-et-performances&p=capturer-un-echange) | Que circule-t-il réellement sur le réseau ? |
| 2 | [Diagnostiquer une panne pas à pas](/?c=reseau&s=diagnostic-et-performances&p=diagnostiquer-pas-a-pas) | À quelle étape l'échange s'arrête-t-il ? |
| 3 | [Latence, débit, gigue et pertes](/?c=reseau&s=diagnostic-et-performances&p=latence-debit-gigue-et-pertes) | Ça marche, mais est-ce assez bon ? |
