---
order: 5
---

# Docker Compose

Un projet réel implique rarement un seul conteneur : une API, sa base de données, un cache, un **reverse proxy** (un serveur qui reçoit toutes les requêtes entrantes et les redirige vers le bon service interne, [Nginx](https://nginx.org) ou [Traefik](https://doc.traefik.io/traefik/) par exemple, servant de point d'entrée unique)... Enchaîner les `docker run` à la main devient vite ingérable. **Docker Compose** décrit tous ces services dans un unique fichier déclaratif au format [**YAML**](https://yaml.org/spec/1.2.2/) (*YAML Ain't Markup Language* : un format texte structuré par indentation, largement utilisé pour la configuration), `docker-compose.yml`, et les démarre ensemble.

## Un exemple complet

```yaml
services:
  api:
    build: .                    # construit l'image depuis le Dockerfile du dossier courant
    ports:
      - "8080:3000"
    environment:
      - DATABASE_URL=mysql://base:3306/app
    depends_on:
      - base

  base:
    image: mysql:8               # utilise directement une image existante, pas de build
    volumes:
      - donnees-mysql:/var/lib/mysql
    environment:
      - MYSQL_ROOT_PASSWORD=changeme

volumes:
  donnees-mysql:
```

```bash
# construit (si nécessaire) et démarre tous les services en arrière-plan
docker compose up -d
docker compose logs -f api  # suit les logs d'un service précis
docker compose down         # arrête et supprime les conteneurs (les volumes nommés survivent)
```

> **YAML est sensible à l'indentation**, exactement comme [Python](/?c=langages-de-programmation&s=python&p=python) : deux lignes au même niveau doivent avoir la même indentation, et une tabulation y est généralement invalide (YAML n'accepte que des espaces). Une erreur d'indentation change silencieusement la structure du document plutôt que de provoquer une erreur explicite : à vérifier en premier en cas de comportement inattendu.

## Ce que Compose automatise

- **Le réseau** : tous les services d'un même fichier sont placés sur un réseau commun automatiquement : `base` est déjà joignable par son nom depuis `api`, sans `docker network create` manuel (voir [Volumes et réseaux](/?c=docker&p=volumes-et-reseaux)).
- **L'ordre de démarrage** : `depends_on` démarre `base` avant `api`. Cela garantit l'ordre de **démarrage** du conteneur, pas que le service interne (ici [MySQL](https://dev.mysql.com/doc/)) soit déjà prêt à accepter des connexions : une application qui se connecte trop tôt doit encore prévoir une nouvelle tentative (cf. [Attendre sans perdre de temps](/?c=performance&p=attentes-et-temps-morts), rubrique Performance) plutôt que de supposer que la base répond dès le premier instant.
- **Les volumes déclarés une fois** : `donnees-mysql` défini en bas du fichier est créé automatiquement s'il n'existe pas encore.

## Les volumes d'un service

La clé `volumes:` d'un service [monte](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#volumes-nommes-vs-bind-mounts) des dossiers dans son conteneur. La forme de la source, à gauche du `:`, décide du type de montage :

| Écriture | Source | Montage |
|---|---|---|
| `./pages:/srv/pages` | Un chemin | **Bind mount** : un dossier de l'hôte (la machine qui fait tourner Docker) |
| `donnees:/srv/donnees` | Un nom nu | **Volume nommé**, à déclarer dans la rubrique `volumes:` du bas |
| `./pages:/srv/pages:ro` | `:ro` (*read only*) en fin de ligne | Le conteneur lit le dossier mais ne peut pas y écrire |

```yaml
services:
  site:                              # nom du service
    image: alpine:3.22               # petite image Linux
    volumes:
      - ./pages:/srv/pages:ro        # dossier de l'hôte, en lecture seule
      - donnees:/srv/donnees         # volume nommé
    command: ["ls", "/srv/pages"]    # liste le dossier monté puis s'arrête

volumes:
  donnees:                           # déclaration du volume nommé
```

### Vérifier le fichier sans rien lancer

`docker compose config` lit le fichier et affiche sa version complète, chemins calculés.

```bash
# affiche la configuration telle que Compose la comprend
docker compose config
# ne garde que les erreurs : silencieux si le fichier est valide
docker compose -f compose.yaml config > /dev/null
```

`-f` désigne le fichier à lire. `> /dev/null` [jette la sortie normale](/?c=langages&s=bash&p=redirections-et-pipes). Extrait de la sortie pour le bind mount ci-dessus :

```text
      - type: bind
        source: /home/utilisateur/projet/pages
        target: /srv/pages
        read_only: true
        bind:
          create_host_path: true
```

| Ligne | Ce qu'elle apprend |
|---|---|
| `source:` | `./pages` part du dossier du fichier compose, pas de celui où la commande est tapée |
| `create_host_path: true` | Un dossier source absent est créé vide (à `root`, l'administrateur) |

Une faute de frappe dans le chemin ne provoque donc aucune erreur : le service voit un [dossier vide](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#quand-le-dossier-de-l-hote-n-existe-pas).

Un volume nommé oublié dans la rubrique du bas fait en revanche échouer la lecture du fichier (ici service `a`, volume `vol`) :

```text
service "a" refers to undefined volume vol: invalid compose project
```

### Un service peut n'avoir aucun volume

Un service **sans état** ne garde aucune donnée propre. C'est le cas d'un outil d'administration de base de données comme [Adminer](https://www.adminer.org) : ses fichiers sont dans l'image, et il agit sur la base en lui envoyant des requêtes par le réseau. Le volume des données concerne seulement le serveur de base.

### `docker run` ne lit pas le fichier compose

Les `volumes:`, `ports:` et `networks:` d'un service ne s'appliquent qu'avec `docker compose`. Lancée par `docker run`, la même image n'a aucun de ces réglages.

```bash
# le service monte ./pages : la liste des fichiers s'affiche
docker compose up
# même image sans -v : « ls: /srv/pages: No such file or directory »
docker run --rm alpine:3.22 ls /srv/pages
```

Si l'image contient déjà le dossier mais vide, le programme ne montre qu'un dossier vide, sans erreur. Avec `docker run`, le montage se demande par [`-v`](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#volumes-nommes-vs-bind-mounts).

## Rebuild après un changement de Dockerfile

Compose ne reconstruit pas une image automatiquement à chaque `up` si elle existe déjà en cache :

```bash
docker compose up -d --build   # force la reconstruction des images avant de démarrer
```

Au moment de construire, cet avertissement peut apparaître :

```text
Docker Compose is configured to build using Bake, but buildx isn't installed
```

[Bake](https://docs.docker.com/build/bake/) est un outil de construction de Docker, fourni par l'extension [buildx](https://github.com/docker/buildx). L'avertissement signale son absence et n'arrête pas la construction : l'image est tout de même construite.

### `KeyError: 'ContainerConfig'` avec `docker-compose`

`docker-compose`, avec un tiret, est l'ancien programme de la version 1, écrit en [Python](/?c=langages-de-programmation&s=python&p=python). `docker compose`, sans tiret, est la version 2, intégrée à la commande `docker`. Avec `docker-compose` 1.29.2, un second `up --build` peut échouer sur ce message :

```text
KeyError: 'ContainerConfig'
```

`KeyError` est l'erreur que Python lève quand un programme demande une **clé** (le nom sous lequel une donnée est rangée) qui n'existe pas. L'ancien conteneur peut alors continuer de tourner : le site répond, mais avec les fichiers d'avant la reconstruction.

```bash
# supprime d'abord les anciens conteneurs, puis reconstruit
docker-compose down
docker-compose up --build
# ou utiliser la version 2
docker compose up --build
```

## Redémarrage automatique en cas de crash

Par défaut, un conteneur qui plante reste arrêté ; `restart` définit la conduite à tenir :

| Valeur | Comportement |
|---|---|
| `no` (défaut) | Ne redémarre jamais automatiquement |
| `on-failure` | Redémarre uniquement si le processus principal se termine avec un code d'erreur |
| `always` | Redémarre toujours, y compris après un `docker stop` suivi d'un redémarrage du daemon Docker |
| `unless-stopped` | Comme `always`, sauf si le conteneur a été explicitement arrêté (`docker stop`) avant le redémarrage du daemon |

```yaml
services:
  api:
    build: .
    restart: unless-stopped   # redémarre après un crash ou un reboot de la machine hôte
```

## Déclarer explicitement son réseau

Compose crée un réseau par défaut même sans rubrique `networks:` (cf. plus haut) ; le déclarer explicitement reste préférable dès qu'on veut lui donner un nom clair ou plusieurs réseaux distincts (ex. isoler la base de données du reste) :

```yaml
services:
  api:
    networks:
      - mon-reseau
  base:
    networks:
      - mon-reseau

networks:
  mon-reseau:
```

## Les pièges

| Piège | Conséquence |
|---|---|
| Mal indenter le YAML | La structure du document peut changer sans erreur explicite |
| Supposer qu'un service est prêt dès son démarrage | `depends_on` ne garantit que l'ordre de lancement |
| Oublier de déclarer un volume nommé en bas du fichier | `refers to undefined volume` |
| Se tromper dans le chemin d'un bind mount | Un dossier vide est créé, sans erreur |
| Lancer l'image avec `docker run` en attendant les réglages du fichier compose | Ni volume, ni port, ni réseau du service |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Prévoir une nouvelle tentative de connexion dans l'application | La base peut ne pas répondre dès le premier instant |
| Déclarer les réseaux à nommer ou à isoler | Seuls les services concernés se voient |
| Lancer `docker compose config` après une modification | Le fichier est validé sans rien démarrer |
| Ajouter `:ro` à un montage que le service ne fait que lire | Il ne peut pas modifier les fichiers de l'hôte |
| Passer les mots de passe par des [secrets Compose](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite#secrets-docker-compose-vs-simples-variables-d-environnement) | Un fichier monté, pas une variable d'environnement |

## Ce qu'il faut retenir

| Notion | Résumé |
|---|---|
| Docker Compose | Plusieurs services décrits dans un fichier YAML, démarrés ensemble |
| Réseau | Un réseau commun est créé automatiquement |
| `depends_on` | Ordonne le démarrage, sans attendre que le service soit prêt |
| Volumes d'un service | Un chemin donne un bind mount, un nom nu un volume nommé |
| Outils | `docker compose up -d`, `logs -f`, `down`, `config`, `restart: unless-stopped` |
