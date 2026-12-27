---
order: 3
---

# Les commandes essentielles

## Construire et lancer

```bash
# construit une image nommée "mon-app", tag "1.0", depuis le Dockerfile du dossier courant (.)
docker build -t mon-app:1.0 .
docker run mon-app:1.0         # lance un conteneur à partir de cette image
```

Options courantes de `docker run` :

```bash
docker run -d --name serveur -p 8080:80 mon-app:1.0
```

| Option | Effet |
|---|---|
| `-d` | Détaché (*detached*) : le conteneur tourne en arrière-plan, le terminal reste disponible, même principe que `&` en [Bash](/?c=shells&s=bash&p=bash) |
| `--name` | Donne un nom explicite au conteneur, plutôt qu'un identifiant généré aléatoirement |
| `-p 8080:80` | Publie le port : le port `80` du conteneur devient accessible sur le port `8080` de l'hôte (voir [Volumes et réseaux](/?c=docker&p=volumes-et-reseaux)) |
| `-it` | Interactif + pseudo-terminal (*tty*) : nécessaire pour un conteneur avec lequel on veut interagir directement (ex. un shell) |
| `--rm` | Supprime automatiquement le conteneur dès qu'il s'arrête : pratique pour un usage ponctuel, sans laisser de conteneurs arrêtés s'accumuler |
| `-e VAR=valeur` | Définit une variable d'environnement dans le conteneur |

## Observer ce qui tourne

```bash
docker ps               # conteneurs en cours d'exécution
docker ps -a            # tous les conteneurs, y compris ceux arrêtés
docker logs serveur     # sortie standard/erreur du conteneur "serveur"
docker logs -f serveur  # suit les logs en direct (equivalent de `tail -f`)
```

Un conteneur n'est, du point de vue du système hôte, qu'un processus parmi d'autres : `docker ps` est l'équivalent de `ps aux` filtré sur les processus lancés par Docker (cf. chapitre [La gestion des processus](/?c=shells&s=bash&p=gestion-des-processus), rubrique [Bash](/?c=shells&s=bash&p=bash)).

### Un conteneur terminé reste listé

Le [PID 1](/?c=infrastructure-devops&s=docker&p=dockerfile#le-conteneur-vit-exactement-aussi-longtemps-que-son-processus-principal-pid-1) est le processus principal du conteneur : quand il se termine, le conteneur s'arrête. Sans `--rm`, il n'est pas supprimé pour autant.

```bash
# echo affiche un mot puis se termine : le conteneur s'arrête aussitôt
docker run --name essai-fin alpine:3.22 echo bonjour
# -a liste aussi les conteneurs arrêtés ; la colonne STATUS affiche « Exited (0) ... »
docker ps -a
# supprime le conteneur arrêté
docker rm essai-fin
```

Le nombre entre parenthèses est le **code de sortie** : la valeur qu'un programme laisse en se terminant.

| `STATUS` | Signification |
|---|---|
| `Exited (0)` | Fin sans erreur |
| `Exited (3)` (ou un autre nombre que 0) | Fin en erreur, ici avec le code 3 |

Le conteneur reste dans la liste jusqu'à `docker rm`.

## Entrer dans un conteneur en cours d'exécution

```bash
docker exec -it serveur sh    # ouvre un shell interactif à l'intérieur du conteneur "serveur"
```

Utile pour inspecter l'état d'un conteneur qui tourne déjà (fichiers, variables d'environnement, processus internes) sans avoir à le relancer.

Le programme lancé par `docker exec` est un processus de plus, pas le PID 1 :

```bash
# conteneur dont le PID 1 est sleep
docker run -d --name essai-exec alpine:3.22 sleep 20
# ps, lancé par exec, se voit avec un autre PID
docker exec essai-exec ps
# supprime le conteneur
docker rm -f essai-exec
```

```text
PID   USER     TIME  COMMAND
    1 root      0:00 sleep 20
    7 root      0:00 ps
```

Quitter le shell ouvert par `exec` n'arrête donc pas le conteneur.

## Arrêter et nettoyer

```bash
# envoie SIGTERM, laisse le conteneur s'arrêter proprement (cf. [tableau des
# signaux](/?c=shells&s=bash&p=gestion-des-processus), rubrique Bash)
docker stop serveur
docker kill serveur     # envoie SIGKILL, arrêt immédiat et inconditionnel
docker rm serveur       # supprime un conteneur arrêté
docker rmi mon-app:1.0  # supprime une image
```

> **Note :** `docker stop` puis `docker kill` reproduisent exactement la même hiérarchie SIGTERM → SIGKILL vue au chapitre sur la gestion des processus : Docker ne réinvente pas un mécanisme d'arrêt, il pilote celui du système hôte.

```bash
# supprime conteneurs arrêtés, images non utilisées, caches de build inutilisés
docker system prune
```

## Les pièges

| Piège | Conséquence |
|---|---|
| Lancer sans `--rm` des conteneurs ponctuels | Les conteneurs arrêtés s'accumulent dans `docker ps -a` |
| Ne jamais nettoyer | Conteneurs arrêtés et images inutilisées occupent le disque |
| Utiliser `docker kill` d'emblée | Le programme n'a pas le temps de s'arrêter proprement |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| `--rm` pour un conteneur ponctuel | Il est supprimé dès qu'il s'arrête |
| `docker stop` avant `docker kill` | L'arrêt propre d'abord, l'arrêt forcé ensuite |
| Lire le code de `Exited (...)` | Il dit si le programme a fini en erreur |
| Passer de temps en temps `docker system prune` | Les restes inutilisés sont supprimés |

## Ce qu'il faut retenir

| Besoin | Commandes |
|---|---|
| Construire et lancer | `docker build`, `docker run` |
| Observer et entrer | `docker ps`, `docker ps -a`, `docker logs`, `docker exec` |
| Arrêter et supprimer | `docker stop`, `docker kill`, `docker rm`, `docker rmi`, `docker system prune` |
| Options de `run` | `-d` (détaché), `-p` (publier un port), `-e` (variable d'environnement), `--rm` |
