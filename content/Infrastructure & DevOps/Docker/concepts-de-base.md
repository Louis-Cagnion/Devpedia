---
order: 1
---

# Les concepts de base

## Conteneur vs machine virtuelle

Une **machine virtuelle** (VM) virtualise du matériel : elle embarque son propre noyau (*kernel*) et démarre comme un ordinateur complet, ce qui la rend lourde (plusieurs Go, démarrage en dizaines de secondes) mais totalement isolée de l'hôte. Un **conteneur** est plus léger : c'est un processus classique du système hôte, qui **partage le noyau** de cet hôte mais s'exécute dans un environnement isolé du reste du système.

```text
Machine virtuelle      Conteneur
┌─────────────────┐    ┌─────────────────┐
│   Application   │    │   Application   │
├─────────────────┤    ├─────────────────┤
│  Bibliothèques  │    │  Bibliothèques  │
├─────────────────┤    ├─────────────────┤
│  Noyau invité   │    │  Moteur Docker  │
├─────────────────┤    ├─────────────────┤
│   Hyperviseur   │    │ Noyau de l'hôte │
├─────────────────┤    └─────────────────┘
│ Noyau de l'hôte │
└─────────────────┘
```

L'**hyperviseur** est la couche logicielle qui crée et gère les machines virtuelles, en répartissant les ressources physiques (CPU, mémoire) entre elles : c'est cette couche supplémentaire, absente chez un conteneur, qui explique l'écart de poids entre les deux approches.

> **Conséquence directe :** un conteneur Linux ne peut pas tourner nativement sous Windows ou macOS : [Docker Desktop](https://docs.docker.com/desktop/) y démarre en réalité une petite VM Linux pour héberger les conteneurs. Sur un serveur Linux, en revanche, aucune couche de virtualisation n'est nécessaire.

## Sous le capot : namespaces et cgroups

L'isolation d'un conteneur repose sur deux mécanismes du noyau Linux, pas sur une technologie propre à Docker :

- Les **namespaces** cloisonnent ce qu'un processus *voit* : son propre arbre de processus (il croit être le PID 1), son propre système de fichiers, sa propre interface réseau... Un processus dans un namespace ne voit ni ne peut affecter ce qui se passe dans un autre namespace.
- Les **cgroups** (*control groups*) limitent ce qu'un processus *peut consommer* : CPU, mémoire, bande passante disque. C'est ce qui empêche un conteneur de saturer toutes les ressources de la machine hôte.

Docker orchestre ces deux mécanismes, déjà présents dans le noyau, pour donner l'illusion d'une machine isolée à moindre coût.

### La preuve : un processus de l'hôte

Un **processus** est un programme en cours d'exécution, repéré par un numéro, le **PID** (voir [La gestion des processus](/?c=langages&s=bash&p=gestion-des-processus)). Sur un hôte Linux, le même programme s'observe depuis l'intérieur et depuis l'extérieur du conteneur :

```bash
# démarre en arrière-plan (-d) un conteneur « essai » qui attend 300 secondes (sleep)
docker run -d --name essai alpine:3.22 sleep 300
# exécute ps (liste des processus) DANS le conteneur
docker exec essai ps
# sur l'hôte : liste les processus (ps aux) et garde les lignes contenant « sleep 300 »
ps aux | grep "[s]leep 300"
# supprime le conteneur (-f : même en marche)
docker rm -f essai
```

[`alpine`](https://alpinelinux.org) est une très petite image Linux. Les crochets de `[s]leep` évitent que `grep` [trouve sa propre ligne](/?c=infrastructure-devops&s=docker&p=dockerfile#qui-est-le-pid-1).

```text
# vu depuis le conteneur
PID   USER     TIME  COMMAND
    1 root      0:00 sleep 300
    7 root      0:00 ps
# vu depuis l'hôte (colonnes abrégées)
root      694944  ...  sleep 300
```

| Point de vue | PID de `sleep` | Ce qu'il voit d'autre |
|---|---|---|
| Dans le conteneur | 1 | Seulement les processus du conteneur |
| Sur l'hôte | Un numéro ordinaire (ici 694944, différent à chaque essai) | Tous les processus de la machine |

C'est un seul processus, vu à travers deux namespaces. Lancé sans `-d`, le client `docker run` apparaît en plus dans la liste de l'hôte : c'est le programme qui transmet la demande, pas le conteneur.

Avec une [machine virtuelle](/?c=infrastructure-devops&s=administration-systeme&p=virtualisation-et-choix-dos), l'hôte ne verrait pas ce `sleep` : il ne verrait que le programme qui fait tourner la machine, par exemple [`qemu-system-x86_64`](/?c=infrastructure-devops&s=administration-systeme&p=qemu-kvm-et-disques-qcow2). Ce contraste est déduit du schéma ci-dessus, il n'a pas été vérifié par un essai.

## Image vs conteneur

Une **image** est un modèle immuable, en lecture seule : un système de fichiers figé (une distribution minimale, les dépendances installées, le code de l'application) plus des métadonnées (commande à exécuter au démarrage, ports exposés...). Un **conteneur** est une instance en cours d'exécution de cette image, avec une fine couche inscriptible ajoutée par-dessus.

```text
Image (lecture seule)  -->  docker run  -->  Conteneur
                                             (image + couche inscriptible + processus)
```

Une même image peut donc démarrer plusieurs conteneurs indépendants, chacun avec sa propre couche inscriptible : modifier un conteneur ne modifie jamais l'image dont il est issu.

## Les images sont construites en couches

Une image est empilée en **couches** (*layers*), chacune correspondant à une instruction du [Dockerfile](/?c=docker&p=dockerfile) : installer un paquet, copier du code, etc. Ces couches sont partagées et mises en cache entre images : si deux images partagent leurs premières couches (ex. la même image de base), Docker ne les stocke, ni ne les télécharge, qu'une seule fois.

> **Note :** c'est une déduplication automatique par contenu, sur le même principe que le [stockage d'objets de Git](/?c=git&p=architecture-interne) : deux couches identiques produisent le même identifiant et ne sont jamais dupliquées sur disque.

## Les pièges

| Piège | Conséquence |
|---|---|
| Confondre image et conteneur | On croit modifier l'image en modifiant un conteneur : elle ne change jamais |
| Prendre un conteneur pour une petite machine virtuelle | On lui prête une étanchéité qu'il n'a pas : le noyau est [partagé](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite#l-isolation-d-un-conteneur-n-est-pas-celle-d-une-machine-virtuelle) |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Se rappeler que l'isolation vient du noyau Linux (namespaces, cgroups) | Ses limites de sécurité s'évaluent mieux |
| Modifier l'image (par son Dockerfile), pas le conteneur | Le changement vaut pour tous les conteneurs créés ensuite |

## Ce qu'il faut retenir

| Notion | Résumé |
|---|---|
| Conteneur | Un processus de l'hôte, isolé (namespaces et cgroups), qui partage son noyau |
| Machine virtuelle | Un matériel virtualisé avec son propre noyau, plus lourd |
| Image | Un modèle en lecture seule, construit en couches |
| Image et conteneur | Le conteneur est une instance en cours d'exécution de l'image |
| Outils | Aucune commande à maîtriser ici : le vocabulaire sert aux chapitres suivants |
