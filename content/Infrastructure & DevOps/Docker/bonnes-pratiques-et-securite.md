---
order: 6
---

# Bonnes pratiques et sécurité

## Une image minimale

Chaque paquet installé dans une image est une **surface d'attaque** (un point d'entrée potentiel de plus qu'un attaquant pourrait exploiter : une vulnérabilité dans un paquet jamais utilisé reste une vulnérabilité) et un poids supplémentaire au téléchargement. Préférer une image de base minimale ([`alpine`](https://alpinelinux.org), ou une variante `-slim`) et un [build multi-étapes](/?c=docker&p=dockerfile) pour ne livrer que le strict nécessaire à l'exécution, jamais les outils de compilation.

## Épingler les versions, ne jamais utiliser `latest` en production

```dockerfile
# à éviter : le contenu réel de "latest" change avec le temps, sans prévenir
FROM node:latest
# reproductible : le même Dockerfile construit toujours la même chose
FROM node:20.11.1
```

Une image `latest` qui change silencieusement sous les pieds d'un déploiement échoue de la pire façon possible : le build réussit, mais avec un contenu différent de la dernière fois : mieux vaudrait qu'une version absente fasse échouer le build explicitement plutôt que de construire quand même avec un contenu imprévisible.

## Ne jamais faire tourner un conteneur en `root`

Par défaut, un processus dans un conteneur s'exécute en tant que `root` ; un `USER` explicite dans le Dockerfile limite les dégâts si le conteneur est compromis :

```dockerfile
RUN adduser -D monapp
USER monapp
```

Cette précaution rejoint le [principe du moindre privilège](/?c=domain-specific-languages-dsl&p=sql) déjà vu pour un compte de connexion à une base de données, rubrique [SQL](/?c=domain-specific-languages-dsl&p=sql) : un processus ne devrait jamais disposer de plus de droits que ce dont il a réellement besoin.

Un conteneur en `root` contourne les droits sur tout ce qu'on y [monte depuis l'hôte](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux#a-qui-appartiennent-les-fichiers-ecrits) : limiter les montages et définir `USER` réduit ce risque.

### Isolation et moindre privilège : deux défenses

| Défense | Ce qu'elle limite | Exemple |
|---|---|---|
| Isolation du conteneur | Ce que le programme **voit** | Il ne voit pas les processus de l'hôte |
| Moindre privilège | Ce que le programme a **le droit de faire** | Un `USER` non `root` ne modifie pas les fichiers de `root` |

Elles se complètent : si un programme est compromis (un attaquant en prend le contrôle), chacune réduit les dégâts possibles.

## Ne jamais embarquer de secret dans une image

Une valeur passée par `ENV` ou `ARG` reste lisible dans les métadonnées de l'image (`docker history`), même après un build multi-étapes qui ne la copie pas dans l'image finale : le secret a existé dans une couche intermédiaire, et cette couche reste inspectable.

```dockerfile
# À ÉVITER : le mot de passe reste visible dans l'historique de l'image
ARG DB_PASSWORD=motdepasse123
```

Les secrets doivent être injectés **à l'exécution** (variables d'environnement passées à `docker run -e`, fichiers montés via un volume, ou un gestionnaire de secrets dédié), jamais gravés dans une couche de l'image, le même principe que ne jamais committer une clé d'API dans le code source (cf. chapitre [Sécuriser vos données](/?c=langages-de-programmation&s=php&p=securite), rubrique [PHP](/?c=langages-de-programmation&s=php&p=php)).

### Secrets Docker Compose vs simples variables d'environnement

Une variable d'environnement (`environment:` en Compose) reste lisible par quiconque peut inspecter le conteneur (`docker inspect`, ou lire `/proc/<pid>/environ` depuis l'hôte), suffisant pour une configuration ordinaire, mais peu adapté à un mot de passe. Les **secrets** de Compose passent plutôt par un fichier, monté en lecture seule uniquement dans les conteneurs qui le déclarent explicitement :

```yaml
services:
  base:
    secrets:
      - db_password        # monté en lecture seule dans /run/secrets/db_password

secrets:
  db_password:
    file: ./secrets/db_password.txt   # jamais commité, cf. .gitignore
```

L'application lit alors le mot de passe comme un fichier ordinaire (`cat /run/secrets/db_password`) plutôt que comme une variable d'environnement : un secret ainsi monté n'apparaît ni dans `docker inspect`, ni dans les variables d'environnement du processus.

## `.dockerignore` systématique

Sans [`.dockerignore`](/?c=docker&p=dockerfile), un `COPY . .` embarque tout ce qui se trouve dans le dossier, y compris un `.env` local, un `.git/` complet, ou des identifiants de configuration oubliés. La liste minimale à exclure : `.git/`, `.env`, `node_modules/` (ou équivalent), tout fichier de log.

## L'isolation d'un conteneur n'est pas celle d'une machine virtuelle

Un conteneur partage le noyau de la machine hôte (voir [Les concepts de base](/?c=docker&p=concepts-de-base)) : une faille dans ce noyau, ou une mauvaise configuration (conteneur lancé en mode privilégié `--privileged`, socket Docker monté à l'intérieur d'un conteneur) peut permettre d'en sortir et d'atteindre l'hôte directement. Une VM oppose une frontière matérielle bien plus étanche. Pour un service exposé publiquement et particulièrement sensible, cette différence doit peser dans le choix entre conteneur et VM : Docker isole des processus, pas des noyaux.

Le partage du noyau se constate sur un hôte Linux :

```bash
# uname -r affiche la version du noyau : ici celui de l'hôte
uname -r
# même commande dans un conteneur : même version
docker run --rm alpine:3.22 uname -r
```

Une faille du noyau touche donc tous les conteneurs de l'hôte. Une machine virtuelle a son propre noyau.

## Une base de données dans un conteneur ?

Garder une base de données de production dans un conteneur est un arbitrage, pas une règle. Les données restent si elles sont placées dans un [volume](/?c=infrastructure-devops&s=docker&p=volumes-et-reseaux), un espace de stockage extérieur au conteneur.

| À peser | Question à se poser |
|---|---|
| Stockage | Comment le conteneur accède-t-il au disque ? |
| Réseau | Comment les applications joignent-elles la base ? |
| Performances | L'accès au disque et au réseau reste-t-il assez rapide ? |
| Maintenance | Le conteneur simplifie-t-il les mises à jour et les sauvegardes de l'équipe ? |

## Les pièges

| Piège | Conséquence |
|---|---|
| Utiliser `latest` en production | Contenu imprévisible d'une construction à l'autre |
| Passer un secret par `ARG` ou `ENV` | Lisible dans l'historique de l'image, même après un build multi-étapes |
| Laisser le conteneur en `root` avec des dossiers de l'hôte montés | Les droits des fichiers sont contournés |
| Lancer avec `--privileged` ou monter le socket Docker | L'hôte peut être atteint |
| Prendre un conteneur pour une machine virtuelle | Une faille du noyau touche tous les conteneurs |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Partir d'une image minimale, construite en plusieurs étapes | Moins de surface d'attaque |
| Épingler la version de chaque image de base | La construction reste reproductible |
| Définir un `USER` non `root` et limiter les montages | Un programme compromis fait moins de dégâts |
| Injecter les secrets à l'exécution (variable au lancement, fichier monté, gestionnaire dédié) | Ils ne sont pas gravés dans l'image |
| Tenir un `.dockerignore` | `.env` et `.git/` restent hors de l'image |

## Ce qu'il faut retenir

| Notion | Résumé |
|---|---|
| Image minimale | Réduit la surface d'attaque |
| `root` et secrets | Ni `root` dans le conteneur, ni secret dans les couches |
| Isolation et moindre privilège | Ce qu'on voit / ce qu'on a le droit de faire |
| Noyau partagé | La frontière est moins étanche que celle d'une machine virtuelle |
| Outils | `USER`, secrets Docker Compose, `.dockerignore` |
