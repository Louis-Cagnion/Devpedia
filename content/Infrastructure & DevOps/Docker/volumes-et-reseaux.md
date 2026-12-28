---
order: 4
---

# Volumes et réseaux

## Le système de fichiers d'un conteneur est éphémère

Un [conteneur](/?c=infrastructure-devops&s=docker&p=concepts-de-base) écrit ses fichiers dans sa **couche inscriptible**, un espace propre à lui, posé par-dessus son image. Cette couche disparaît quand le conteneur est supprimé. Ce qui repart à zéro, c'est la **création** d'un conteneur, pas son redémarrage.

| Action | Couche inscriptible |
|---|---|
| `docker stop` puis `docker start` (arrêter, relancer le même conteneur) | Conservée |
| `docker rm` (supprimer) puis `docker run` (créer) | Perdue : le nouveau conteneur repart de l'image |
| `docker compose up -d --force-recreate` | Perdue : les conteneurs sont recréés |

```bash
# crée un conteneur nommé essai, qui reste en marche 10 minutes (-d : en arrière-plan)
docker run -d --name essai alpine:3.21 sleep 600
# écrit un fichier dans sa couche inscriptible
docker exec essai sh -c 'echo note > /note.txt'
# arrête puis relance le même conteneur
docker stop essai
docker start essai
# affiche « note » : le fichier est toujours là
docker exec essai cat /note.txt
# supprime le conteneur (-f : même en marche), et sa couche avec lui
docker rm -f essai
```

[Docker Compose](/?c=infrastructure-devops&s=docker&p=docker-compose) décrit et lance plusieurs conteneurs à partir d'un fichier. Il recrée un conteneur quand sa configuration change, ou sur demande avec `--force-recreate`. Pour garder des données au-delà, il faut un **volume** : un espace de stockage placé hors du conteneur, puis **monté** (branché) sur l'un de ses dossiers.

```bash
# -d : arrière-plan ; -e : variable d'environnement (le mot de passe exigé par l'image)
# -v : monte le volume mes-donnees sur le dossier des données de MySQL
docker run -d -e MYSQL_ROOT_PASSWORD=essai -v mes-donnees:/var/lib/mysql mysql:8
```

Ici, `mes-donnees` est un **volume nommé**, géré par Docker et stocké indépendamment de tout conteneur. Supprimer le conteneur ne supprime pas le volume : un nouveau conteneur rattaché au même volume retrouve les données de la [base de données](/?c=donnees&s=bases-de-donnees&p=bases-de-donnees) [MySQL](https://dev.mysql.com/doc/).

## Volumes nommés vs bind mounts

Un **bind mount** monte dans le conteneur un dossier de l'**hôte**, c'est-à-dire de la machine qui fait tourner Docker.

| | Volume nommé | Bind mount |
|---|---|---|
| Emplacement | Géré par Docker, chemin interne non pertinent | Un chemin **précis** de la machine hôte |
| Syntaxe | `-v mes-donnees:/chemin` | `-v /chemin/hote:/chemin` (le chemin hôte commence par `/` ou `./`) |
| Usage typique | Données persistantes d'une base de données, d'un service | Code source en développement, pour voir les changements sans reconstruire l'image |

```bash
# $(pwd) est remplacé par le dossier courant du terminal, monté ici sur /app
docker run -v "$(pwd):/app" mon-app:1.0
```

La différence entre bind mount et copie dans l'image est détaillée dans [Le Dockerfile](/?c=infrastructure-devops&s=docker&p=dockerfile#copy-une-copie-prise-au-moment-du-build).

### Un montage masque ce que l'image contenait

> **Piège fréquent en développement :** un bind mount sur `/app` masque entièrement ce que l'image avait copié à cet endroit à sa construction. Si l'image installe ses dépendances dans `/app/node_modules` (le dossier des bibliothèques d'un programme [Node.js](https://nodejs.org)) et que le dossier de l'hôte ne les a pas, le conteneur démarre sans elles.

Un volume nommé **vide** se comporte autrement : au premier montage, Docker y copie ce que l'image contenait à cet endroit.

### Quand le dossier de l'hôte n'existe pas

| Façon de monter | Dossier absent sur l'hôte |
|---|---|
| `-v /chemin/absent:/data` | Docker le crée, vide, au nom de `root` |
| `--mount type=bind,source=/chemin/absent,target=/data` (écriture longue) | Erreur `bind source path does not exist` |

Avec `-v`, une faute de frappe dans le chemin passe donc inaperçue : le conteneur voit un dossier vide.

### À qui appartiennent les fichiers écrits

Sous Linux, chaque fichier appartient à un utilisateur, identifié par un numéro, l'**UID**. `root`, l'administrateur, porte le numéro 0. Un conteneur partage le [noyau](/?c=infrastructure-devops&s=docker&p=concepts-de-base#sous-le-capot-namespaces-et-cgroups) (le cœur du système) de l'hôte : avec l'installation habituelle de Docker sous Linux, le `root` du conteneur est le même utilisateur 0 que celui de l'hôte.

```bash
# crée sur l'hôte le dossier à partager
mkdir partage
# le conteneur, qui tourne en root, crée un fichier vide dans ce dossier
docker run --rm -v "$(pwd)/partage:/partage" alpine:3.21 touch /partage/note.txt
# sur l'hôte : liste le dossier avec propriétaires et droits
ls -l partage
# -rw-r--r-- 1 root root 0 ... note.txt
```

`--rm` supprime le conteneur dès qu'il a fini. La lecture de la sortie de `ls -l` est expliquée dans [Permissions et fichiers](/?c=langages&s=bash&p=permissions-et-fichiers). Un utilisateur ordinaire ne peut pas modifier `note.txt`. Définir un [utilisateur non `root`](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite#ne-jamais-faire-tourner-un-conteneur-en-root) limite ce problème.

### Ne pas monter un dossier qui sert à autre chose

Au démarrage, certaines images changent le propriétaire du dossier monté. C'est le cas de l'image [PostgreSQL](https://www.postgresql.org/docs/) (une base de données) : avant même de vérifier que son dossier de données est vide, elle le donne à son utilisateur `postgres` (UID 999), avec les droits `700` (seul le propriétaire y accède).

```bash
# projet/ contient déjà deux fichiers à vous (votre UID est ici 1000)
docker run --rm -e POSTGRES_PASSWORD=essai \
  -v "$(pwd)/projet:/var/lib/postgresql/data" postgres:17
# initdb: error: directory "/var/lib/postgresql/data" exists but is not empty
```

`initdb`, le programme qui prépare une base neuve, refuse un dossier non vide. Le mal est pourtant fait :

| `projet/` sur l'hôte | Avant | Après |
|---|---|---|
| Propriétaire du dossier et des fichiers | UID 1000 | UID 999 |
| Droits du dossier | `775` | `700` |
| `ls projet` par son auteur | Fonctionne | `Permission non accordée` |

`ls -l` affiche alors le nom du compte de l'hôte qui porte le numéro 999, ou ce numéro seul. Le chemin monté dépend de la version de l'image : la documentation de l'image indique le bon.

## Lister et supprimer les volumes

```bash
# liste tous les volumes de la machine
docker volume ls
# liste ceux qu'aucun conteneur n'utilise (dangling : « laissé en plan »)
docker volume ls -f dangling=true
# supprime un volume et ses données
docker volume rm mes-donnees
```

| Situation | Résultat |
|---|---|
| Volume utilisé par un conteneur, même arrêté | Refus : `volume is in use` |
| Conteneur supprimé, puis `docker volume rm` | Volume et données supprimés |
| Réutiliser ensuite le même nom avec `-v` | Un volume **neuf** est créé, sans les anciennes données |

La contrepartie d'un volume nommé : géré par Docker, il est moins visible qu'un dossier. Ses données survivent au conteneur, et des données sensibles peuvent y rester oubliées. Relire de temps en temps `docker volume ls` les révèle.

## Un volume nommé épinglé à un chemin hôte précis

Docker permet un hybride : un volume nommé (géré et listé comme tel) dont le **pilote**, le composant qui gère le stockage, pointe vers un dossier choisi de l'hôte. En Compose, cela s'écrit en [YAML](https://yaml.org/spec/1.2.2/), un format de texte structuré par l'indentation :

```yaml
volumes:                 # volumes déclarés par le projet
  donnees_bdd:           # nom du volume
    driver: local        # pilote par défaut de Docker
    driver_opts:         # options passées au pilote
      type: none         # pas de système de fichiers particulier à monter
      o: bind            # montage d'un dossier existant
      device: /home/utilisateur/donnees/bdd   # dossier de l'hôte, chemin absolu
```

Ce volume apparaît dans `docker volume ls`, tout en étant rattaché à un dossier connu, plutôt qu'au chemin interne des volumes par défaut (`/var/lib/docker/volumes/...`).

| Point à connaître | Comportement |
|---|---|
| Dossier absent au démarrage du conteneur | Erreur `no such file or directory` : le créer avant avec `mkdir -p` |
| `docker volume rm` ou `docker compose down -v` | Le volume est supprimé, le dossier de l'hôte et son contenu **restent** |

`mkdir -p` crée le dossier et ses parents manquants. `docker compose down -v` arrête le projet et supprime ses volumes.

> **Bonne pratique :** utiliser cette technique dès qu'il faut savoir précisément où sauvegarder les données d'un volume, sans renoncer à la gestion par les commandes `docker volume`.

## Réseaux : les conteneurs se voient par leur nom

Un **réseau Docker** est un réseau virtuel qui relie des conteneurs. Son type courant, **bridge** (pont), donne à chaque conteneur sa propre [adresse IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau#l-adresse-ip-identifier-une-machine). La résolution d'un nom en adresse (le principe du [DNS](https://developer.mozilla.org/fr/docs/Glossary/DNS)) dépend du réseau :

| Réseau | D'où il vient | Joindre un voisin par son nom | Par son adresse IP |
|---|---|---|---|
| `bridge`, livré avec Docker | Utilisé quand `docker run` ne précise rien | **Non** | Oui |
| Réseau créé par l'utilisateur | `docker network create` ou Compose | Oui | Oui |

`ping` envoie un petit message à une machine et attend sa réponse.

```bash
# conteneur a sur le réseau bridge par défaut
docker run -d --name a alpine:3.21 sleep 600
# un autre conteneur du même réseau tente de joindre a par son nom
docker run --rm alpine:3.21 ping -c 1 a
# ping: bad address 'a'
```

```bash
# crée un réseau nommé mon-reseau
docker network create mon-reseau
# démarre le conteneur base sur ce réseau
docker run -d --network mon-reseau --name base -e MYSQL_ROOT_PASSWORD=essai mysql:8
# démarre l'application sur le même réseau
docker run -d --network mon-reseau --name api mon-app:1.0
```

Depuis `api`, la base se joint par le nom `base` (par exemple `mysql://base:3306` ; 3306 est le [port](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#port-localhost-deux-notions-a-connaitre), le numéro qui désigne le service visé). L'adresse IP peut changer quand un conteneur est recréé ; le nom, lui, reste stable.

## Séparer les réseaux

Deux réseaux créés séparément sont **isolés** : sous Linux, un `ping` vers l'adresse IP d'un conteneur d'un autre réseau reçoit 100 % de paquets perdus. Connaître l'adresse ne contourne pas la séparation.

Un conteneur peut appartenir à plusieurs réseaux et servir d'intermédiaire. En Compose, un **service** est la description d'un conteneur à lancer, et la clé `networks:` liste ses réseaux :

```yaml
services:                      # conteneurs du projet
  client:                      # ne voit que le réseau public
    image: alpine:3.21         # image minimale pour l'essai
    command: sleep 600         # garde le conteneur en marche
    networks: [public]
  relais:                      # présent sur les deux réseaux
    image: alpine:3.21
    command: sleep 600
    networks: [public, prive]
  base:                        # ne voit que le réseau privé
    image: alpine:3.21
    command: sleep 600
    networks: [prive]
  oublie:                      # aucune clé networks:
    image: alpine:3.21
    command: sleep 600

networks:                      # réseaux créés par Compose
  public:
  prive:
```

```text
   réseau public            réseau prive         réseau <projet>_default
 client ----- relais ===== relais ----- base            oublie
              (un seul conteneur, deux réseaux)
```

```bash
# démarre les quatre services en arrière-plan
docker compose up -d
# depuis client, tente de joindre base
docker compose exec client ping -c 1 base
# ping: bad address 'base'
```

| Depuis | Vers | Résultat |
|---|---|---|
| `relais` | `client` et `base` | Répondent |
| `client` | `base` | Nom introuvable |
| `oublie` | `base` | Nom introuvable |
| `client` | `oublie` | Nom introuvable |

Un service sans clé `networks:` rejoint le réseau `<projet>_default` que Compose crée (`<projet>` : le nom du projet, par défaut celui du dossier). Il n'est donc plus voisin des services placés sur d'autres réseaux : un oubli suffit à rendre un nom introuvable.

`relais` ne transmet rien tout seul : `client` ne joint toujours pas `base`. Seul un programme de `relais` qui relaie les demandes fait le pont.

Cette séparation applique la **réduction de la surface d'exposition** : ne laisser joignable que ce qui doit l'être. Elle se distingue du [principe du moindre privilège](/?c=securite&s=cybersecurite&p=principes-de-developpement-securise#le-principe-de-moindre-privilege), qui limite les droits de chaque acteur.

## Publier un port vers l'extérieur

`EXPOSE` dans un [Dockerfile](/?c=infrastructure-devops&s=docker&p=dockerfile) ne fait que **documenter** un port. `-p` sur `docker run` (clé `ports:` en Compose) le **publie** : un port de l'hôte est redirigé vers le conteneur.

```bash
# hôte:8080 --> conteneur:80, sur toutes les adresses de l'hôte
docker run -p 8080:80 mon-app:1.0
# même redirection, mais réservée à la machine hôte elle-même
docker run -p 127.0.0.1:8080:80 mon-app:1.0
```

`127.0.0.1` (ou `localhost`) désigne la machine elle-même.

| Publication | Qui peut joindre le service |
|---|---|
| Aucune | Les conteneurs de ses réseaux, et l'hôte Linux via l'adresse IP interne du conteneur |
| `-p 8080:80` | Aussi quiconque atteint la machine sur le port 8080, réseau local compris |
| `-p 127.0.0.1:8080:80` | La machine hôte seule sur ce port |

Deux conteneurs d'un même réseau communiquent sans `-p`. Un port publié reste en revanche joignable via l'adresse de l'hôte depuis les autres réseaux Docker : l'isolation ne le protège pas. Détails dans la [documentation Docker sur la publication des ports](https://docs.docker.com/engine/network/port-publishing/).

## Le mode `host` : partager directement le réseau de l'hôte

```bash
# le conteneur utilise le réseau de l'hôte
docker run --network host mon-app:1.0
```

Ce mode ne crée aucune interface réseau propre au conteneur : il réutilise celle de la machine hôte, sans le [namespace réseau](/?c=infrastructure-devops&s=docker&p=concepts-de-base#sous-le-capot-namespaces-et-cgroups) (le cloisonnement du noyau) qui isole normalement chaque conteneur. Un port ouvert par l'application est donc immédiatement un port ouvert sur l'hôte, sans `-p` ni traduction d'adresse.

> **Note :** ce gain de simplicité (et d'un peu de performance réseau) se paie par la perte d'une barrière d'isolation : un conteneur compromis en mode `host` peut atteindre tout ce qui écoute sur le réseau de l'hôte, comme un programme ordinaire de cette machine. Pour un service exposé publiquement, préférer un réseau bridge créé pour l'application.

## Les pièges

| Piège | Conséquence |
|---|---|
| Ranger des données dans la couche inscriptible | Perdues dès que le conteneur est recréé |
| Monter un bind mount sur un dossier rempli par l'image (ex. `node_modules`) | Le contenu de l'image est masqué |
| Se tromper dans le chemin hôte avec `-v` | Un dossier vide est créé |
| Écrire en `root` dans un bind mount | Les fichiers appartiennent à `root` sur l'hôte |
| Monter sur PostgreSQL un dossier qui sert à autre chose | Propriétaire et droits modifiés |
| Croire que supprimer un volume épinglé efface le dossier | Les données restent sur l'hôte |
| Compter sur les noms dans le réseau `bridge` par défaut | `bad address` |
| Oublier `networks:` sur un service | Il ne joint plus les services des autres réseaux |
| Publier un port sans nécessité | Le service est ouvert au-delà de Docker |
| Utiliser `--network host` | L'isolation réseau disparaît |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Volume nommé pour les données persistantes | Elles survivent au conteneur |
| Bind mount pour le code source en développement | Les changements sont visibles sans reconstruire |
| Réserver à chaque bind mount un dossier dédié | Aucun autre fichier n'est modifié |
| Faire tourner le conteneur avec un utilisateur non `root` | Il contourne moins les droits des fichiers montés |
| Passer en revue `docker volume ls` | Les données oubliées sont repérées |
| Créer un réseau par groupe de services qui se parlent | Seul le nécessaire est joignable |
| Ne publier que les ports utiles, sur `127.0.0.1` si possible | La surface d'exposition reste réduite |
| Éviter `--network host` pour un service public | L'isolation est conservée |

## Ce qu'il faut retenir

| Notion | Résumé |
|---|---|
| Couche inscriptible | Survit à l'arrêt, disparaît avec le conteneur |
| Volume nommé / bind mount | Stockage géré par Docker / dossier précis de l'hôte |
| Volume épinglé (`driver_opts`) | Volume nommé rattaché à un dossier choisi |
| Réseau créé par l'utilisateur | Les conteneurs s'y joignent par leur nom |
| Réseau `bridge` par défaut | Par adresse IP seulement |
| Réseaux séparés | Isolés, même en connaissant l'adresse IP |
| `-p` / `ports:` | Ouvre le service hors de Docker |
| Outils | `-v`, `--mount`, `docker volume`, `docker network create`, `-p`, `networks:` |
