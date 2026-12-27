---
order: 2
---

# Le Dockerfile

Un **Dockerfile** est une recette texte : une suite d'instructions décrivant comment construire une [image](/?c=infrastructure-devops&s=docker&p=concepts-de-base), étape par étape. La commande `docker build` l'exécute (c'est la construction, ou *build*) et produit l'image, à partir de laquelle on démarre des conteneurs.

## Les instructions essentielles

L'exemple construit un serveur web écrit pour [Node.js](https://nodejs.org) (un programme qui exécute du JavaScript hors d'un navigateur), sur [Alpine](https://alpinelinux.org) (une distribution Linux minimale). [`npm`](https://docs.npmjs.com) est le gestionnaire de paquets de Node.js : il installe les bibliothèques listées dans `package.json`.

```dockerfile
# image de base : Node.js 20 sur Alpine
FROM node:20-alpine
# dossier de travail pour toutes les instructions suivantes
WORKDIR /app

# copie les fichiers de dépendances de la machine hôte vers l'image
COPY package*.json ./
# exécute une commande PENDANT la construction de l'image
RUN npm install

# copie le reste du code source
COPY . .

# variable d'environnement, disponible au build et à l'exécution
ENV NODE_ENV=production
# documente le port utilisé, n'ouvre rien
EXPOSE 3000

# commande exécutée au démarrage du CONTENEUR, pas pendant le build
CMD ["node", "server.js"]
```

| Instruction | Rôle |
|---|---|
| `FROM` | Image de base sur laquelle construire (première instruction, seul `ARG` peut la précéder) |
| `WORKDIR` | Change le dossier courant pour la suite du Dockerfile |
| `COPY` | Copie des fichiers de l'**hôte** (la machine qui fait tourner Docker) vers l'image |
| `ADD` | Comme `COPY`, et sait en plus [décompresser une archive locale ou télécharger une adresse](https://docs.docker.com/reference/dockerfile/#add) |
| `RUN` | Exécute une commande pendant la construction, son résultat est gardé dans une nouvelle couche |
| `ARG` | Valeur disponible **seulement pendant la construction** |
| `ENV` | [Variable d'environnement](/?c=langages&s=bash&p=variables-denvironnement), gardée dans l'image et visible dans le conteneur |
| `EXPOSE` | Documente le [port](/?c=fondamentaux&s=bases-de-l-informatique&p=serveur-local-de-developpement#lancer-un-serveur-local) (le numéro où une application écoute) |
| `CMD` | Commande par défaut au démarrage, remplaçable en ligne de commande |
| `ENTRYPOINT` | Programme fixe au démarrage, remplaçable seulement avec `docker run --entrypoint` |

> **`RUN` vs `CMD`** : `RUN` s'exécute une fois, **pendant** la construction (installer des paquets, compiler du code) et son résultat est figé dans une couche. `CMD` ne s'exécute jamais pendant le build : il enregistre la commande à lancer **à chaque démarrage** d'un conteneur.

Écrit sans crochets (`RUN npm install`), `RUN` passe sa commande à un [shell](/?c=langages&s=bash&p=scripts-et-shebang) (le programme qui interprète une ligne de commande). Les pièges du shell s'appliquent alors, notamment l'injection de commande si une valeur externe est insérée sans précaution dans l'instruction.

## `WORKDIR` crée le dossier, sans rien y mettre

```dockerfile
FROM alpine:3.22
# crée /srv/exemple s'il n'existe pas, puis s'y place
WORKDIR /srv/exemple
# affiche le dossier courant puis ses droits
RUN pwd && ls -ld /srv/exemple
```

Extrait de la sortie du build :

```text
/srv/exemple
drwxr-xr-x    2 root     root          4096 Dec 27 18:34 /srv/exemple
```

| Ce que fait `WORKDIR` | Ce qu'il ne fait pas |
|---|---|
| Crée le dossier (propriétaire `root`, l'administrateur) : un `RUN mkdir -p` devant lui est inutile | Il n'y fait arriver aucun fichier : c'est le rôle de `COPY` |
| S'applique à toutes les instructions suivantes, sans répéter de `cd` | Il ne touche à aucun dossier de l'hôte |

## L'image de base : ce qu'elle contient déjà

Une image « mince » n'embarque presque rien. Dans `debian:bookworm-slim` (une version réduite de la distribution [Debian](https://www.debian.org)) :

```bash
# command -v affiche le chemin d'un programme, et rien s'il est absent
docker run --rm debian:bookworm-slim sh -c 'command -v python3 nginx php node busybox perl'
# id affiche l'utilisateur qui exécute la commande
docker run --rm debian:bookworm-slim id
```

`--rm` supprime le conteneur à la fin (voir les [commandes essentielles](/?c=infrastructure-devops&s=docker&p=commandes-essentielles)).

| Programme | Présent |
|---|---|
| `python3`, `php`, `node` (langages) | Non |
| [`nginx`](https://nginx.org) (serveur web), [`busybox`](https://busybox.net) (petits outils réunis) | Non |
| `perl` (langage) | Oui, mais ce n'est pas un serveur web |

Un [serveur web](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web) se choisit donc, puis s'installe avec `apt-get install` (le gestionnaire de paquets de Debian). Sans instruction `USER`, le conteneur tourne en `root` (`id` affiche `uid=0`) : voir [Bonnes pratiques et sécurité](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite).

## Le conteneur vit exactement aussi longtemps que son processus principal (PID 1)

Un **processus** est un programme en cours d'exécution, repéré par un numéro, le **PID**. Le processus lancé au démarrage du conteneur reçoit le PID 1 à l'intérieur (cf. les [namespaces](/?c=infrastructure-devops&s=docker&p=concepts-de-base)) : dès qu'il se termine, le conteneur s'arrête, quel que soit le nombre d'autres processus encore actifs.

### Qui est le PID 1 ?

C'est la commande que Docker lance, pas le premier programme qu'on repère dans la ligne.

| Situation | PID 1 |
|---|---|
| `ENTRYPOINT` défini | Le programme de l'`ENTRYPOINT` |
| Sinon, commande après le nom de l'image dans `docker run` | Cette commande |
| Sinon | La commande du `CMD` |

Ci-dessous, le PID 1 est `sh` (le shell), pas `sleep` (qui attend un nombre de secondes) :

```bash
# & lance sleep en arrière-plan : sh n'attend pas, affiche, puis se termine
time docker run --rm alpine:3.22 sh -c 'sleep 3 & echo lance'
# ; enchaîne au premier plan : sh attend la fin de sleep avant echo
time docker run --rm alpine:3.22 sh -c 'sleep 3; echo fin'
```

`time` mesure la durée de la commande qui le suit.

| Commande | Durée mesurée | Ce qui arrive au `sleep` |
|---|---|---|
| `sleep 3 & echo lance` | environ 0,5 s | Tué par le noyau (le cœur du système) quand `sh` se termine |
| `sleep 3; echo fin` | environ 3,5 s | Il va jusqu'au bout |

Le contrôle se fait depuis l'hôte Linux, après l'arrêt du conteneur :

```bash
docker run --rm alpine:3.22 sh -c 'sleep 300 & echo lance'
# ps aux liste les processus, grep garde les lignes qui contiennent "sleep 300"
ps aux | grep "[s]leep 300"    # n'affiche rien : le sleep n'existe plus
```

`|` envoie la sortie de `ps` à `grep` ([redirections et pipes](/?c=langages&s=bash&p=redirections-et-pipes)). Les crochets de `[s]leep` évitent que `grep` se trouve lui-même : le motif `[s]` signifie « la lettre s », alors que la ligne de commande de `grep` contient le texte `[s]leep`, qui ne correspond pas.

### Ne pas occuper le PID 1 avec une commande vide

Une commande qui ne se termine jamais mais ne fait **rien** (`tail -f /dev/null`, `sleep infinity`, `while true; do sleep 1; done`) est un mauvais réflexe pour « garder le conteneur en vie » : elle masque le vrai problème (le service voulu s'est arrêté, ou n'a jamais été lancé).

La bonne pratique est de lancer en PID 1 le service voulu **au premier plan** (*foreground*). La plupart des *daemons* (programmes qui tournent en tâche de fond) ont une option qui les empêche de se détacher :

```dockerfile
# nginx reste au premier plan : Docker a un processus à surveiller
CMD ["nginx", "-g", "daemon off;"]
```

> **Note :** PID 1 a un rôle particulier sous Linux, indépendamment de Docker (cf. [La gestion des processus](/?c=langages&s=bash&p=gestion-des-processus)). Un **signal** est un message envoyé à un processus ; `SIGTERM` lui demande de s'arrêter (cf. [les signaux](/?c=langages&s=c&p=signaux-unix)). Le noyau n'applique pas l'action par défaut de ce signal au PID 1 s'il n'a pas installé son propre gestionnaire : `docker stop` peut donc sembler ne rien faire. C'est aussi au PID 1 de récupérer (*reap*) les **zombies**, des processus terminés dont personne n'a encore lu le résultat.

## Combiner `ENTRYPOINT` et `CMD` : préparation fixe, commande remplaçable

Un Dockerfile peut combiner les deux :

```dockerfile
# programme fixe, lancé à chaque démarrage
ENTRYPOINT ["/entrypoint.sh"]
# arguments par défaut, remplaçables
CMD ["node", "server.js"]
```

Docker lance `ENTRYPOINT` et lui passe `CMD` (ou la commande fournie à `docker run`) en arguments : `/entrypoint.sh` reçoit `node server.js`.

```bash
#!/bin/sh
# Préparation fixe, exécutée à chaque démarrage du conteneur
chown -R app:app /data   # donne le dossier /data à l'utilisateur app

exec "$@"                # remplace ce script par la commande reçue en arguments
```

[`exec "$@"`](/?c=langages&s=bash&p=architecture-dun-shell) remplace le processus du script par la commande reçue, au lieu de la lancer en sous-processus : la commande finale devient le PID 1.

| Fin du script | PID 1 | Effet d'un `docker stop` |
|---|---|---|
| `exec "$@"` | Le service (`node server.js`) | Le service reçoit le signal |
| `"$@"` seul | Le script ; le service est son enfant | Le service peut ne jamais recevoir le signal |

`docker run mon-image une-autre-commande` remplace `CMD` sans toucher à l'`ENTRYPOINT` : la préparation commune reste.

### Forme liste ou forme shell

`CMD`, `ENTRYPOINT` et `RUN` s'écrivent de deux façons :

```dockerfile
# forme liste : chaque élément est un morceau de la commande, lancée sans shell
CMD ["echo", "version ${VERSION}"]
# forme shell : Docker lance /bin/sh -c "echo ..."
CMD echo "version ${VERSION}"
```

Une seule des deux lignes reste dans un vrai Dockerfile : seul le dernier `CMD` compte. Avec `ENV VERSION=2.0` :

| Forme | Sortie au démarrage | PID 1 |
|---|---|---|
| Liste | `version ${VERSION}` (rien n'est remplacé, faute de shell) | Le programme |
| Shell | `version 2.0` | `/bin/sh` ; avec une commande unique, certains shells (dont celui d'Alpine) se remplacent par elle |

Dans la forme liste, `CMD ["sleep 1"]` cherche un programme nommé `sleep 1`, espace comprise, et échoue au lancement :

```text
exec: "sleep 1": executable file not found in $PATH
```

`$PATH` est la liste des dossiers où le système cherche les programmes. La bonne écriture est `["sleep", "1"]`.

Un `ARG` n'existe que pendant la construction : dans le conteneur lancé, la variable du même nom est vide. Pour la garder, la recopier dans un `ENV`.

## Un script de démarrage doit être relançable

Une politique [`restart`](/?c=infrastructure-devops&s=docker&p=docker-compose#redemarrage-automatique-en-cas-de-crash) relance **le même conteneur**, avec les fichiers écrits au lancement précédent. Le script doit donc être **idempotent** : le rejouer donne le même résultat que le jouer une fois.

[`set -e`](/?c=langages&s=bash&p=scripts-et-shebang#arreter-un-script-a-la-premiere-erreur-set-e) arrête le script à la première commande en échec. Ce script réussit au premier démarrage, puis échoue à tous les suivants :

```bash
#!/bin/sh
set -e               # arrêt à la première erreur
mkdir /data-app      # 2e démarrage : "can't create directory '/data-app': File exists"
exec "$@"            # jamais atteint après le 1er démarrage
```

La correction teste la ressource elle-même, et ne la publie qu'une fois complète :

```bash
#!/bin/sh
set -e                                        # arrêt à la première erreur
if [ ! -f /data/app.conf ]; then              # la configuration manque-t-elle ?
    echo "port=3000" > /data/app.conf.tmp     # écrit dans un fichier provisoire
    mv /data/app.conf.tmp /data/app.conf      # renommé seulement si tout a réussi
fi                                            # fin de la condition
exec "$@"                                     # lance le service en PID 1
```

| Condition testée | Risque |
|---|---|
| « Est-ce la première installation ? », déduite d'un autre indice | La ressource peut manquer alors que l'indice existe |
| Fichier de configuration écrit **avant** les autres étapes | Un premier lancement raté est masqué : au redémarrage, le fichier existe, tout est sauté et le service démarre à moitié préparé |
| La ressource elle-même | La création est retentée tant qu'elle manque ; si elle échoue pour une autre raison, `set -e` arrête le conteneur, qui redémarre en boucle : lire `docker logs` |

## Chaque instruction crée une couche, et l'ordre compte

Chaque `RUN`, `COPY` ou `ADD` ajoute une **couche** (la trace des fichiers modifiés par l'instruction), mise en **cache** (gardée pour être réutilisée). Si une instruction, ses fichiers copiés et tout ce qui la précède n'ont pas changé, Docker réutilise la couche.

```dockerfile
# Mauvais ordre : le moindre changement de code source relance `npm install`
COPY . .
RUN npm install

# Bon ordre : `npm install` n'est refait que si les fichiers package*.json changent
COPY package*.json ./
RUN npm install
COPY . .
```

Les fichiers qui changent le moins (dépendances) sont donc copiés et installés **avant** le code source.

### Le cache travaille par instruction, pas par fichier

`COPY . .` est une seule instruction : un seul fichier modifié la refait, **et refait toutes les suivantes**, même si leur texte n'a pas changé.

| Instruction | Build sans changement | Après un commentaire ajouté au code |
|---|---|---|
| `COPY deps.txt /app/` | En cache | En cache |
| `RUN` (installation) | En cache | En cache |
| `COPY . /app/` | En cache | **Refaite** |
| `WORKDIR /app` | En cache | **Refaite** |
| `RUN` (compilation) | En cache | **Refaite** |

Le terminal signale une étape réutilisée par `CACHED` (constructeur actuel, BuildKit) ou `Using cache` (ancien constructeur).

> **Piège :** croire que Docker se comporte comme [`make`](/?c=langages&s=c&p=makefiles), l'outil de compilation qui ne recompile que les fichiers modifiés grâce aux fichiers intermédiaires (*objets*) déjà produits. Un `RUN make` placé après une copie refaite repart d'un conteneur neuf, sans les objets du build précédent : il recompile tout.

## `COPY` : une copie prise au moment du build

L'image contient les fichiers tels qu'ils étaient pendant `docker build`. Modifier ensuite le fichier sur l'hôte ne change ni l'image ni le conteneur.

```text
hôte : page.txt ("ancien") --docker build--> image ("ancien") --docker run--> conteneur
hôte : page.txt ("nouveau")                  image ("ancien")   toujours "ancien"
```

| Étape après la modification | Contenu servi |
|---|---|
| Nouveau conteneur, sans reconstruire | Ancien |
| Image reconstruite, **ancien** conteneur relancé | Ancien |
| Image reconstruite, **nouveau** conteneur | Nouveau |

Avec [Docker Compose](/?c=infrastructure-devops&s=docker&p=docker-compose), [`docker compose up -d --build`](/?c=infrastructure-devops&s=docker&p=docker-compose#rebuild-apres-un-changement-de-dockerfile) reconstruit puis recrée les conteneurs. En cas de doute, ouvrir le fichier réellement servi (par exemple la feuille de style dans le navigateur) et y chercher la modification.

L'autre choix est le [bind mount](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#volumes-nommes-vs-bind-mounts), qui branche un dossier de l'hôte dans le conteneur au démarrage :

| | `COPY` | Bind mount |
|---|---|---|
| Où sont les fichiers | Une copie dans l'image | Sur l'hôte |
| À fournir à l'exécution | Rien, l'image est autonome | Le dossier, présent sur la machine |
| Après une modification | Reconstruire et recréer le conteneur | Visible tout de suite |

## Télécharger un fichier et le vérifier

Une **empreinte** (*hash*) est une suite de caractères calculée à partir d'un fichier : un octet modifié la change entièrement. `sha256sum` la calcule avec l'algorithme SHA-256. On note la version et l'empreinte attendue en `ARG`, et le build échoue si elles ne concordent pas.

```dockerfile
FROM alpine:3.22
# curl télécharge un fichier ; apk est le gestionnaire de paquets d'Alpine
RUN apk add --no-cache curl
# version voulue et empreinte publiée par l'auteur (valeurs à remplacer)
ARG VERSION=1.0
ARG EMPREINTE=remplacer_par_l_empreinte_publiee
# -f échoue sur une erreur HTTP, -sS se tait sauf erreur, -L suit les redirections,
# -o nomme le fichier ; puis "empreinte, DEUX espaces, nom" est vérifié par -c
RUN curl -fsSLo outil.tar.gz "https://example.org/outil-${VERSION}.tar.gz" \
    && echo "${EMPREINTE}  outil.tar.gz" | sha256sum -c -
```

[`curl`](https://curl.se) est l'outil de téléchargement ; `&&` n'exécute la suite que si la commande précédente a réussi. Le `-` final fait lire la ligne à vérifier sur l'entrée de la commande.

| Résultat | Message de `sha256sum` | Build |
|---|---|---|
| Empreintes identiques | `outil.tar.gz: OK` (libellé variable selon la langue et le système) | Continue |
| Empreintes différentes | `outil.tar.gz: FAILED` | S'arrête |

| Piège | Explication |
|---|---|
| Préfixe `sha256:` | L'interface de programmation (API) des versions publiées de [GitHub](https://github.com), un service qui héberge du code, préfixe l'empreinte ainsi : retirer le préfixe, `sha256sum -c` ne l'attend pas |
| Se croire protégé de tout | Si le fichier et l'empreinte sont publiés au même endroit, on détecte une corruption, pas une [source compromise](/?c=securite&s=cybersecurite&p=securite-des-dependances) |

## Les builds multi-étapes

Un build multi-étapes sépare l'environnement de **compilation** (lourd : compilateur, outils de build) de l'environnement d'**exécution** (léger : seulement le programme final). Le [résultat d'une compilation](/?c=langages&s=c&p=compilation) n'a pas besoin de la chaîne d'outils (*toolchain*) qui l'a produit.

```dockerfile
# Étape 1 : compilation, avec toute la toolchain Go
FROM golang:1.22 AS builder
WORKDIR /app
COPY . .
RUN go build -o serveur

# Étape 2 : exécution, image minimale sans aucun outil de compilation
FROM alpine:3.19
# reprend le seul binaire produit par l'étape "builder"
COPY --from=builder /app/serveur /usr/local/bin/serveur
CMD ["serveur"]
```

Seul le binaire `serveur` (le fichier exécutable produit) passe dans l'image finale : le compilateur [Go](https://go.dev) (plusieurs centaines de Mo) n'en fait pas partie.

## `.dockerignore`

Fonctionne comme [`.gitignore`](/?c=qualite-performance-et-outils&s=git&p=gitignore) mais pour `docker build` : les fichiers listés ne sont jamais envoyés au moteur Docker, même avec un `COPY . .`.

```text
# bibliothèques installées, réinstallées dans l'image
node_modules/
# historique Git
.git/
# journaux
*.log
# secrets locaux
.env
```

Exclure `node_modules/` accélère le build ; exclure `.env` évite d'embarquer un secret dans l'image (voir [Bonnes pratiques et sécurité](/?c=infrastructure-devops&s=docker&p=bonnes-pratiques-et-securite)).

## Les pièges

| Piège | Conséquence |
|---|---|
| Copier tout le code avant d'installer les dépendances | Elles sont réinstallées à chaque modification |
| Attendre de Docker qu'il recompile seulement le fichier modifié | Tout ce qui suit la copie est refait |
| Modifier un fichier sans reconstruire l'image ni recréer le conteneur | L'ancienne version reste servie |
| Garder le conteneur en vie avec `sleep infinity` ou `tail -f` | La panne du vrai service est masquée |
| Laisser le service en arrière-plan derrière `&` | Le PID 1 se termine, le conteneur s'arrête |
| Omettre `exec` devant `"$@"` | Le service peut ne pas recevoir le signal d'arrêt |
| `CMD ["sleep 1"]` ou `${VARIABLE}` en forme liste | Programme introuvable, ou texte non remplacé |
| Script de démarrage non relançable | Le conteneur échoue à chaque redémarrage |
| Supposer un programme présent dans une image mince | La commande n'existe pas |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Copier les fichiers de dépendances avant le code source | Le cache évite une réinstallation |
| Lancer le vrai service au premier plan, en PID 1 | Le conteneur suit l'état du service |
| Finir un script d'entrypoint par `exec "$@"` | Le service reçoit les signaux |
| Écrire un élément par argument en forme liste | La commande est lancée telle quelle |
| Tester l'existence de la ressource dans le script de démarrage | Le redémarrage ne casse rien |
| Vérifier l'empreinte d'un fichier téléchargé | Un fichier altéré arrête le build |
| Utiliser un build multi-étapes | Seul le programme final est livré |
| Tenir un `.dockerignore` | Build plus léger, secrets exclus |

## Ce qu'il faut retenir

| Notion | Résumé |
|---|---|
| Dockerfile | La recette d'une image, instruction par instruction |
| `RUN` / `CMD` | Pendant la construction / à chaque démarrage |
| Cache | Par instruction : une instruction refaite entraîne toutes les suivantes |
| `COPY` / bind mount | Copie figée au build / dossier de l'hôte vu en direct |
| PID 1 | Le conteneur vit exactement aussi longtemps que lui |
| `ENTRYPOINT` + `CMD` | Préparation fixe suivie d'une commande remplaçable |
| Outils | `FROM`, `WORKDIR`, `COPY`, `RUN`, `CMD`, builds multi-étapes, `.dockerignore` |
