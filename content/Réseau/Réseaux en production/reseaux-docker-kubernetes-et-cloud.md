---
order: 4
---

# Réseaux des conteneurs et du cloud

Les notions vues jusqu'ici (réseau privé, routes, filtrage, répartition) existent aussi là où aucun câble n'est visible : entre des **conteneurs** (des programmes isolés avec leurs fichiers, voir [les concepts de Docker](/?c=infrastructure-devops&s=docker&p=concepts-de-base)) et chez un hébergeur en ligne, le [cloud](/?c=infrastructure-devops&s=infrastructure&p=le-cloud). Le réseau y est fabriqué par logiciel.

## Docker

**Docker** est l'outil qui lance les conteneurs. Il leur fabrique des réseaux virtuels ; leur usage est expliqué dans [Volumes et réseaux](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#reseaux-les-conteneurs-se-voient-par-leur-nom). Une installation en propose trois d'emblée.

```bash
# liste les réseaux fournis par Docker ; --filter garde ceux qui sont préinstallés
# --format choisit les colonnes : le nom du réseau et son pilote
docker network ls --filter type=builtin --format '{{.Name}} : pilote {{.Driver}}'
```

```text
bridge : pilote bridge
host : pilote host
none : pilote null
```

Le **pilote** est le composant qui réalise le réseau.

| Pilote | Ce qu'il donne au conteneur ([documentation](https://docs.docker.com/engine/network/drivers/)) |
|---|---|
| `bridge` | Une adresse sur un réseau privé à la machine (le pilote par défaut) |
| `host` | Le réseau de la machine elle-même, sans isolation |
| `none` | Aucun réseau |
| `overlay` | Un réseau qui relie des conteneurs placés sur plusieurs machines |
| `macvlan`, `ipvlan` | Une présence directe sur le réseau local de la machine |

Sortir du réseau privé passe par une [traduction d'adresses](/?c=reseau&s=ip-et-trajet-des-paquets&p=nat), et entrer demande de [publier un port](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#publier-un-port-vers-l-exterieur).

## Kubernetes

**Kubernetes** répartit des conteneurs sur plusieurs machines, appelées **nœuds**, et les relance quand ils tombent ([concepts de base](/?c=infrastructure-devops&s=kubernetes&p=concepts-de-base)). Un **pod** est son plus petit élément : un ou plusieurs conteneurs qui partagent une adresse.

| Règle du modèle réseau | Détail ([documentation](https://kubernetes.io/docs/concepts/services-networking/)) |
|---|---|
| Une adresse par pod | Unique dans tout le **cluster** (l'ensemble des machines) |
| Pods entre eux | Se joignent directement, sans traduction d'adresses, sauf séparation volontaire |
| Point d'entrée stable | Le [Service](/?c=infrastructure-devops&s=kubernetes&p=services-et-ingress), qui répartit entre les pods |
| Noms | Les Services et les pods reçoivent un nom [DNS](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/) |

Un Service peut être exposé de plusieurs manières.

| Type de Service | Joignable depuis |
|---|---|
| `ClusterIP` (par défaut) | L'intérieur du cluster |
| `NodePort` | L'extérieur, par un même port sur chaque nœud |
| `LoadBalancer` | L'extérieur, par un répartiteur fourni (souvent par l'hébergeur) |

Une **politique réseau** (*NetworkPolicy*) joue le rôle du pare-feu entre pods ([documentation](https://kubernetes.io/docs/concepts/services-networking/network-policies/)). Par défaut, tout est autorisé, en entrée comme en sortie. Dès qu'une politique vise un pod dans un sens, seul ce qu'une politique autorise passe dans ce sens. Elle n'a d'effet que si l'extension réseau installée la prend en charge.

```yaml
# version de l'interface de Kubernetes pour ce type d'objet
apiVersion: networking.k8s.io/v1
# type d'objet : une politique réseau
kind: NetworkPolicy
metadata:
  # nom choisi pour la politique
  name: refus-entrant
spec:
  # {} : la politique vise tous les pods de l'espace de noms (un groupe d'objets)
  podSelector: {}
  # aucune règle « ingress » n'est listée : tout le trafic entrant est refusé
  policyTypes:
    - Ingress
```

## Cloud

Chez un hébergeur, un réseau privé virtuel s'appelle un **VPC** (*Virtual Private Cloud*). Les exemples qui suivent sont ceux d'[Amazon Web Services](https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html) (AWS, un des grands hébergeurs) ; les autres ont des équivalents sous d'autres noms.

| Élément (AWS) | Rôle | Équivalent vu plus tôt |
|---|---|---|
| VPC | Un réseau isolé, avec vos blocs d'adresses | Le réseau local |
| Sous-réseau **public** | A une route directe vers Internet | La DMZ |
| Sous-réseau **privé** | N'en a pas ; sort, au besoin, par une passerelle NAT | Le réseau interne |
| [Passerelle Internet](https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Internet_Gateway.html) | Relie le VPC à Internet | La box |
| [Groupe de sécurité](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html) | Filtre autour d'une ressource, **avec état** | Un pare-feu de machine |
| [ACL réseau](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html) (liste de contrôle d'accès) | Filtre à l'entrée d'un sous-réseau, **sans état** | Un pare-feu entre zones |

[Avec ou sans état](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation#avec-ou-sans-etat) a ici une conséquence directe : avec une ACL réseau, les réponses doivent être autorisées par leur propre règle.

```text
 Internet
    |
 passerelle Internet
    |
 [ VPC 10.0.0.0/16 ]
    |-- sous-réseau public 10.0.1.0/24 : répartiteur, passerelle NAT
    |-- sous-réseau privé  10.0.2.0/24 : serveurs d'application
    |-- sous-réseau privé  10.0.3.0/24 : base de données
```

## Table de correspondance

| Besoin | Réseau physique | Docker | Kubernetes | Cloud (AWS) |
|---|---|---|---|---|
| Un réseau privé | [LAN](/?c=reseau&s=bases-et-reseau-local&p=client-serveur-lan-wan-et-topologies) (réseau local) | Réseau `bridge` | Réseau des pods | VPC |
| Séparer | VLAN | Réseaux distincts | Politique réseau | Sous-réseaux |
| Filtrer | Pare-feu | Réseaux distincts | Politique réseau | Groupe de sécurité, ACL réseau |
| Entrer depuis l'extérieur | Redirection de port | Port publié (`-p`) | `NodePort`, `LoadBalancer`, Ingress | Passerelle Internet et répartiteur |
| Trouver par son nom | DNS | Nom du conteneur (réseau créé) | Nom DNS du Service | DNS |

L'[**Ingress**](/?c=infrastructure-devops&s=kubernetes&p=services-et-ingress#ingress-router-par-nom-de-domaine) est un proxy inverse du cluster, qui choisit le Service d'après le nom de domaine demandé.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Choisir un bloc d'adresses qui chevauche celui du bureau | Un [VPN](/?c=reseau&s=reseaux-en-production&p=vpn) ne sait plus où envoyer | Tenir un plan d'adressage commun |
| Croire que les pods sont isolés par défaut | Tout passe sans politique | Poser un refus par défaut, puis autoriser |
| Écrire une politique sans extension qui l'applique | Aucune erreur, aucun filtrage | Tester qu'un flux interdit échoue |
| Publier un port de base de données sur toutes les interfaces | Elle devient joignable de l'extérieur | Ne rien publier, ou sur `127.0.0.1` |
| Ouvrir un groupe de sécurité à `0.0.0.0/0` (tout Internet) pour dépanner | L'ouverture reste après le test | Restreindre à une adresse et retirer la règle |

## Bonnes pratiques

- Placer la base de données dans un réseau sans accès depuis Internet, à tous les étages.
- Désigner les services par leur nom, jamais par une adresse qui change.
- Décrire les réseaux et les règles dans des fichiers versionnés plutôt qu'à la main.
- Vérifier ce qui est réellement joignable depuis l'extérieur.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Docker | Des réseaux virtuels par machine ; un port publié ouvre l'accès |
| Kubernetes | Une adresse par pod, tout ouvert sans politique réseau |
| Cloud | VPC, sous-réseaux publics et privés, filtres avec et sans état |
| Idée commune | Les mêmes notions, réalisées par logiciel |
