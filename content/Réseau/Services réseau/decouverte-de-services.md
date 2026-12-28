---
order: 6
---

# La découverte de services

Comment trouver l'imprimante du salon sans connaître son adresse, sur un réseau où personne ne tient d'annuaire ? La **découverte de services** permet à une machine de demander « qui propose une impression ? » et d'obtenir un nom, une adresse et un port (le numéro qui désigne le programme, voir [ports](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets)).

## mDNS et `.local`

**mDNS** (*Multicast DNS*, [RFC 6762](https://www.rfc-editor.org/rfc/rfc6762), un document de référence d'Internet) reprend les questions du [DNS](/?c=reseau&s=services-reseau&p=dns-resolution) (l'annuaire des noms), mais les envoie à un [groupe de multidiffusion](/?c=reseau&s=services-reseau&p=diffusion-et-multidiffusion) (les machines inscrites du réseau local). Il n'y a pas de serveur : **la machine concernée répond elle-même**.

```text
poste --- « qui est imprimante.local ? » ---> groupe 224.0.0.251 (tout le réseau local écoute)
poste <-- « c'est moi : 192.168.1.30 » ------ imprimante
```

| | DNS classique | mDNS |
|---|---|---|
| Qui répond | Des serveurs | La machine qui porte le nom |
| Destination de la question | Un serveur précis | `224.0.0.251` (IPv4) ou `ff02::fb` (IPv6) |
| Port | 53 | 5353 (UDP) |
| Portée | Internet | Le réseau local seulement |
| Noms | Tous les domaines | Ceux qui finissent par `.local` |

Au démarrage, une machine vérifie que personne n'utilise déjà son nom ; en cas de conflit, elle en choisit un autre.

Sous Linux, la prise en charge dépend des logiciels installés, souvent [Avahi](https://avahi.org/). La ligne `mdns4_minimal` de `/etc/nsswitch.conf`, expliquée avec [le fichier hosts](/?c=infrastructure-devops&s=infrastructure&p=environnement-local-php-sql-server#le-fichier-hosts-donner-un-nom-a-127-0-0-1), l'ajoute à la résolution des noms.

```bash
# demande aux sources du système l'adresse d'un nom en .local (nom d'exemple)
getent hosts imprimante.local
```

Cette commande n'a **pas été rejouée** : elle dépend d'une machine qui porte ce nom.

## DNS-SD

mDNS trouve une machine dont on connaît le nom. **DNS-SD** (*DNS-Based Service Discovery*, [RFC 6763](https://www.rfc-editor.org/rfc/rfc6763)) trouve les machines qui offrent un **service**, avec les enregistrements DNS. Il fonctionne avec mDNS ou avec un DNS classique.

Un type de service s'écrit `_nom._tcp` ou `_nom._udp` : `_ipp._tcp` pour l'impression, `_http._tcp` pour un site.

| Étape | Enregistrement demandé | Réponse |
|---|---|---|
| 1. Quelles imprimantes ? | `PTR` sur `_ipp._tcp.local` | La liste des instances (`Imprimante salon`) |
| 2. Où est celle-ci ? | `SRV` sur `Imprimante salon._ipp._tcp.local` | Le nom de la machine et le port ([RFC 2782](https://www.rfc-editor.org/rfc/rfc2782)) |
| 3. Quels détails ? | `TXT` sur le même nom | Des réglages (`cle=valeur`) |
| 4. Quelle adresse ? | `A` ou `AAAA` sur le nom de la machine | L'adresse IP |

```text
_ipp._tcp.local            PTR  Imprimante salon._ipp._tcp.local
Imprimante salon._ipp...   SRV  0 0 631 imprimante.local
Imprimante salon._ipp...   TXT  "note=salon"
imprimante.local           A    192.168.1.30
```

Les deux `0` du `SRV` sont la priorité et le poids, qui départagent plusieurs serveurs ; `631` est le port.

Avec Avahi, l'outil `avahi-browse` liste les services annoncés (**non rejoué**, outil absent de la machine de vérification).

## Dans un réseau de conteneurs

Un **conteneur** est un programme isolé avec ses fichiers, qui a sa propre adresse. Les conteneurs d'un même réseau Docker créé par l'utilisateur se joignent par leur nom, sans mDNS : voir [les réseaux Docker](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#reseaux-les-conteneurs-se-voient-par-leur-nom).

| Contexte | Qui tient l'annuaire |
|---|---|
| Réseau domestique | Personne : chaque machine s'annonce (mDNS) |
| Réseau d'entreprise | Le DNS, éventuellement avec DNS-SD |
| Réseau de conteneurs | La plateforme de conteneurs |

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Attendre que mDNS traverse un routeur ou un [VPN](/?c=reseau&s=reseaux-en-production&p=vpn) (réseau privé à travers Internet) | Il reste sur le réseau local | Utiliser un DNS, ou un relais mDNS |
| Utiliser `.local` pour un domaine interne sur un serveur DNS | Ces noms sont réservés à mDNS | Choisir un autre nom |
| Faire confiance à une réponse | N'importe quelle machine peut répondre | Vérifier l'identité du service (certificat, clé) |
| Annoncer sur un réseau public | Les noms et services sont visibles de tous | Couper la découverte sur les réseaux inconnus |

## Bonnes pratiques

- Donner à chaque appareil un nom qui ne révèle rien de personnel.
- N'annoncer que les services réellement destinés aux voisins.
- Sur les serveurs, désactiver la découverte si elle n'est pas utilisée.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| mDNS | Des questions DNS en multidiffusion, pour les noms `.local` |
| DNS-SD | Trouver un service : PTR, puis SRV et TXT, puis l'adresse |
| Portée de mDNS | Le réseau local |
| Sécurité | Les réponses ne sont pas authentifiées |
