---
order: 4
---

# Variables d'environnement

Une variable d'environnement est une variable transmise automatiquement aux processus qu'un shell lance, contrairement à une variable Bash classique, qui reste locale au script qui la déclare, sauf si elle est explicitement **exportée**.

## Variable locale vs variable exportée

```bash
NOM="Jean"  # variable de shell classique : visible uniquement dans ce script/cette session
# à partir de maintenant, transmise aux processus enfants (autres scripts, commandes...)
export NOM

export EMAIL="jean@exemple.com"  # déclaration et export en une seule ligne
```

```bash
# sous_script.sh
echo "$NOM"    # affiche "Jean" si NOM a été exporté par le script appelant, vide sinon
```

> **Note :** l'export ne fonctionne que dans un sens : du parent vers l'enfant. Un sous-script qui modifie une variable exportée ne peut pas répercuter ce changement vers le script qui l'a lancé : chaque processus a sa propre copie de l'environnement.

## Variables d'environnement courantes

```bash
echo $PATH   # liste des dossiers où le shell cherche les commandes exécutables
echo $HOME   # dossier personnel de l'utilisateur courant
echo $USER   # nom de l'utilisateur courant
echo $PWD    # dossier de travail courant
echo $SHELL  # chemin du shell utilisé
```

## `$PATH` : comment le shell trouve une commande

Quand vous tapez `ls`, le shell cherche un exécutable nommé `ls` dans chacun des dossiers listés dans `$PATH`, séparés par `:` :

```bash
echo $PATH
# /usr/local/bin:/usr/bin:/bin

export PATH="$PATH:/mon/dossier/scripts"  # ajoute un dossier supplémentaire à la recherche
```

> **Note :** l'ordre compte : le premier dossier du `$PATH` contenant un exécutable de ce nom est utilisé, ce qui permet par exemple de faire passer une version personnalisée d'une commande avant la version système.

## Fichiers de configuration du shell

| Fichier | Chargé quand |
|---|---|
| `~/.bashrc` | À chaque nouveau terminal interactif (non-login) |
| `~/.bash_profile` (ou `~/.profile`) | À la connexion (login shell) |
| `/etc/environment` | Au niveau système, pour tous les utilisateurs |

C'est dans `~/.bashrc` que sont typiquement ajoutés les `export PATH=...`, les `alias`, ou des variables personnalisées destinées à être disponibles dans chaque nouveau terminal.

## `alias` : raccourcir des commandes fréquentes

```bash
alias ll="ls -la"
alias gs="git status"

ll   # équivalent à taper "ls -la"
```

Un `alias` défini directement dans le terminal ne survit pas à la fermeture de la session : pour qu'il soit disponible à chaque nouveau terminal, il doit être ajouté dans `~/.bashrc`.

## `source` : recharger un fichier de configuration

Après une modification de `~/.bashrc`, `source` applique les changements dans la session courante, sans avoir à ouvrir un nouveau terminal :

```bash
source ~/.bashrc
# équivalent, plus court :
. ~/.bashrc
```

## Une variable exportée ne vit que dans son terminal

`export` transmet une variable aux programmes lancés **depuis ce shell** : pas à un autre [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) ouvert à côté, qui est un autre shell avec son propre environnement. Pour le vérifier, ouvrez deux terminaux :

```bash
# Terminal 1 : exporte une variable, puis l'affiche entre crochets
export MA_VAR=bonjour
echo "terminal 1 : [$MA_VAR]"
```

```bash
# Terminal 2 (une autre fenêtre) : la même variable n'existe pas ici
echo "terminal 2 : [$MA_VAR]"
```

```text
terminal 1 : [bonjour]
terminal 2 : []
```

Pour qu'une variable soit présente dans chaque nouveau terminal, il faut l'écrire dans `~/.bashrc` (voir plus haut).

## Une variable vide dans un `rm -rf`

`rm -rf` supprime un dossier et tout son contenu, sans corbeille ni confirmation. Si la variable placée devant le `/` est **vide** (jamais définie, faute de frappe dans son nom, valeur non transmise), le shell la remplace par rien : la commande vise alors la racine du système, `/`. Ne l'exécutez jamais pour le vérifier : `echo` affiche ce que le shell a calculé, sans rien supprimer.

```bash
# VAR est définie mais vide
VAR=""
# echo affiche la commande telle que le shell la construirait, sans l'exécuter
echo rm -rf $VAR/
# les crochets restent visibles même quand la valeur est vide
echo "[$VAR]"
# avec une valeur normale, la commande vise bien le dossier voulu
VAR=/tmp/essai
echo rm -rf $VAR/
echo "[$VAR]"
```

```text
rm -rf /
[]
rm -rf /tmp/essai/
[/tmp/essai]
```

| Écriture | Si `VAR` est vide |
|---|---|
| `rm -rf $VAR/` | Devient `rm -rf /` : la racine est visée |
| `rm -rf "${VAR:?variable vide}/"` | Bash s'arrête avec l'erreur `VAR: variable vide`, rien n'est supprimé |

Avant toute suppression, `echo "[$VAR]"` montre la valeur : `[]` trahit une variable vide, alors qu'un `echo $VAR` seul n'afficherait qu'une ligne blanche, facile à ne pas remarquer.

## Exiger une variable : `: "${VAR:?message}"`

En tête d'un script, cette ligne l'arrête tout de suite, en nommant la variable, si elle est absente ou vide. `:` est une commande qui ne fait rien : elle sert seulement à faire évaluer son argument.

```bash
: "${PORT:?PORT manquant}"   # PORT absente ou vide : message puis arrêt du script
echo "Port : $PORT"          # atteint seulement si PORT a une valeur
```

Lancé sans `PORT`, le script affiche une erreur qui contient `PORT: PORT manquant` ; son [code de sortie](/?c=langages&s=bash&p=scripts-et-shebang#codes-de-sortie-exit) est non nul (2 avec `sh` sous dash, 1 avec Bash et zsh).

## Remplir un modèle de configuration : `envsubst`

Un **modèle** est un fichier à trous : au démarrage d'un service, chaque `$NOM` ou `${NOM}` y est remplacé par la valeur de la variable d'environnement de ce nom. C'est le travail d'[`envsubst`](https://www.gnu.org/software/gettext/manual/html_node/envsubst-Invocation.html), un outil du projet GNU gettext. Voici le modèle `site.modele`, pour le [serveur web](/?c=infrastructure-devops&s=serveurs-web&p=serveurs-web) nginx :

```text
port=${PORT}
root $DOC_ROOT;
try_files $uri =404;
```

`$uri` n'est pas une de nos variables : c'est une variable propre à nginx, qui doit rester telle quelle. Or `envsubst` remplace **tous** les `$nom`, et par rien quand la variable n'existe pas.

```bash
export PORT=8080 DOC_ROOT=/srv/www
envsubst < site.modele                     # la 3e ligne devient "try_files  =404;"
envsubst '$PORT $DOC_ROOT' < site.modele   # seules ces deux variables sont remplacées
```

La liste se donne entre guillemets **simples**, pour que le shell la transmette sans remplacer lui-même les noms. Avec elle, on obtient :

```text
port=8080
root /srv/www;
try_files $uri =404;
```

Le script de démarrage vérifie les variables, génère le fichier, puis laisse la place au programme :

```bash
#!/bin/sh
: "${PORT:?PORT manquant}"          # arrêt si PORT est absente ou vide
: "${DOC_ROOT:?DOC_ROOT manquant}"  # idem : envsubst la remplacerait par rien
envsubst '$PORT $DOC_ROOT' < site.modele > site.conf  # écrit le fichier rempli
exec "$@"   # remplace le script par la commande reçue en arguments
```

`"$@"` désigne tous les [arguments du script](/?c=langages&s=bash&p=scripts-et-shebang) ; `exec` fait tourner la commande à la place du script, sans créer de processus supplémentaire. `sh demarrage.sh cat site.conf` génère le fichier, puis l'affiche.

## Les pièges

| Piège | Conséquence |
|---|---|
| Modifier dans un sous-script une variable exportée | Le script appelant ne voit rien : chaque processus a sa copie de l'environnement |
| Attendre qu'un autre terminal voie une variable exportée | Elle n'existe que dans son shell et les programmes qu'il lance |
| `rm -rf $VAR/` avec `VAR` vide | La commande vise la racine |
| `envsubst` sans liste de variables | Les `$nom` propres à l'outil cible sont effacés |
| Variable de la liste non définie | Remplacée par rien, sans erreur |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Placer les `export` et `alias` durables dans `~/.bashrc` | Ils existent dans chaque nouveau terminal |
| Recharger avec `source ~/.bashrc` | Le changement s'applique sans rouvrir de terminal |
| Afficher `echo "[$VAR]"` avant une suppression | Les crochets révèlent une valeur vide |
| Exiger une variable avec `"${VAR:?message}"` | Le script s'arrête avant de mal agir |
| Donner à `envsubst` la liste des variables | Le reste du modèle reste intact |

## Ce qu'il faut retenir

| Sujet | À retenir |
|---|---|
| Héritage | Une variable d'environnement est transmise aux processus enfants ; `export` rend une variable de shell transmissible, du parent vers l'enfant seulement |
| Recherche des commandes | `$PATH` |
| Configuration | `~/.bashrc` (terminal interactif), `~/.bash_profile` (login) ; `source` pour recharger |
| Raccourcis | `alias` |
| Variable obligatoire | `: "${VAR:?message}"` |
| Modèle de configuration | `envsubst '$A $B' < modele > fichier` |
