---
order: 12
---

# La gestion des processus

Chaque commande lancée dans un terminal démarre un **processus**. Bash permet de lancer des commandes en arrière-plan, de surveiller les processus en cours, et de les arrêter proprement (ou non) quand nécessaire.

> Les outils de ce chapitre affichent la consommation **CPU** (*Central Processing Unit*, le processeur) de chaque processus, en pourcentage d'un cœur. Une valeur supérieure à 100 % n'est donc pas une anomalie : elle signifie que le processus occupe plusieurs cœurs en parallèle.

## Saisir une commande longue

Le shell affiche une **invite** (souvent terminée par `$`) quand il attend une commande dans le [terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal) ; la touche Entrée envoie la ligne. Tant que la commande n'est pas complète, il affiche une invite de suite (`>` en Bash) et attend le reste.

```bash
echo abc\
def        # affiche abcdef : "\" puis Entrée disparaissent, les deux mots sont soudés
echo abc \
def        # affiche abc def : l'espace placé avant "\" sépare les deux mots
echo "un
deux"      # guillemet ouvert : le shell attend le guillemet fermant
bonjour() {
    echo salut
}          # accolade de fonction ouverte : le shell attend le "}"
```

Le `\` doit être le tout dernier caractère de la ligne : suivi d'un espace, il ne prolonge plus rien. Après le `}` d'une [fonction](/?c=langages&s=bash&p=fonctions), la commande suivante exige une nouvelle ligne ou un `;` :

```bash
salut() { echo ok; } salut   # erreur de syntaxe : rien ne sépare "}" de "salut"
salut() { echo ok; }; salut  # définit la fonction puis l'appelle : affiche ok
```

Zsh attend de la même façon, avec une invite qui nomme ce qui manque (`dquote>` pour un guillemet double, `function>` pour une fonction).

Pour corriger une ligne sans tout retaper, des raccourcis existent. `Ctrl+A` signifie : garder la touche `Ctrl` enfoncée et appuyer sur `A`.

| Raccourci | Effet en Bash |
|---|---|
| `Ctrl+A` | Aller au début de la ligne |
| `Ctrl+E` | Aller à la fin de la ligne |
| `Ctrl+W` | Effacer le mot avant le curseur, jusqu'à l'espace précédent (un chemin entier part d'un coup) |
| `Ctrl+U` | Effacer du curseur jusqu'au début de la ligne (Zsh, lui, efface toute la ligne) |
| `Ctrl+C` | Abandonner la ligne sans l'exécuter, y compris une commande restée en attente |

Pour voir quel caractère une touche envoie réellement, `showkey -a` affiche son code à chaque frappe ; `Ctrl+D` quitte.

```bash
showkey -a   # Ctrl+A affiche "^A" (^ note la touche Ctrl) suivi de son numéro, 1
```

## Premier plan vs arrière-plan

Par défaut, une commande s'exécute au **premier plan** : le terminal attend qu'elle se termine avant d'accepter une nouvelle commande.

```bash
long_traitement.sh &   # le '&' final lance la commande en ARRIÈRE-PLAN
echo "Le terminal reste disponible immédiatement"
```

## Gérer les tâches en arrière-plan (`jobs`, `fg`, `bg`)

```bash
long_traitement.sh &
jobs   # liste les tâches en arrière-plan de la session courante
fg %1  # ramène la tâche numéro 1 au premier plan
# Ctrl+Z suspend une tâche au premier plan (sans l'arrêter)
bg %1          # relance en arrière-plan une tâche suspendue par Ctrl+Z
```

`fg` et `bg` sont des abréviations directes de leur sens anglais : `fg` = *foreground* (premier plan), `bg` = *background* (arrière-plan) : chacune ramène ou renvoie la tâche `%1` dans le plan correspondant. Beaucoup de commandes et de drapeaux [Unix](/?c=shells&s=bash&p=scripts-et-shebang) suivent ce même principe d'abréviation d'un mot anglais, ce qui aide à les retenir une fois qu'on connaît le mot d'origine : par exemple, dans ce chapitre, `-f` (*full*/*format*, pour `ps aux -f` ou le motif complet de `pgrep -f`) ou `-9` pour `SIGKILL`. Le tableau de signaux ci-dessous précise le sens de chacun.

## Voir les processus en cours (`ps`, `top`)

```bash
ps aux             # liste tous les processus du système, avec utilisateur, CPU, mémoire...
ps aux | grep php  # filtre pour ne voir que les processus liés à "php"
# vue interactive, rafraîchie en direct, triée par consommation CPU par défaut
top
```

## Terminer un processus (`kill`)

`kill` envoie un **signal** à un processus, identifié par son PID (*Process ID*) :

```bash
kill 1234     # envoie SIGTERM (15) : demande poliment au processus de se terminer proprement
kill -9 1234  # envoie SIGKILL (9) : force l'arrêt immédiat, sans laisser le processus réagir
```

| Signal | Numéro | Effet |
|---|---|---|
| `SIGTERM` | 15 (défaut) | Demande d'arrêt propre : le processus peut intercepter ce signal pour se fermer proprement (fermer des fichiers, sauvegarder...) |
| `SIGKILL` | 9 | Arrêt immédiat et inconditionnel, impossible à intercepter ou ignorer |
| `SIGINT` | 2 | Signal envoyé par `Ctrl+C` depuis le terminal |
| `SIGTSTP` | 20 | Signal envoyé par `Ctrl+Z` : suspend le processus (contrôlable, contrairement à `SIGKILL`) sans le terminer |
| `SIGCONT` | 18 | Reprend l'exécution d'un processus suspendu par `SIGTSTP` (c'est ce qu'envoie `bg`/`fg`, voir [Comment fonctionne un shell](/?c=shells&s=bash&p=architecture-dun-shell)) |

> **Note :** `kill -9` doit rester un dernier recours : un processus tué avec `SIGKILL` n'a aucune chance de nettoyer derrière lui (fichiers temporaires, connexions ouvertes, verrous...). Toujours essayer `kill` (SIGTERM) en premier.

## Intercepter un signal (`trap`)

`trap` permet à un script d'exécuter du code en réponse à un signal reçu, au lieu de subir l'arrêt par défaut :

```bash
trap 'echo "Arrêt propre"; rm -f fichier.tmp' SIGTERM
```

Un signal non interceptable comme `SIGKILL` ignore totalement `trap` : c'est justement pour ça qu'il reste le dernier recours vu plus haut. Pour nettoyer des fichiers temporaires de façon fiable (pseudo-signal `EXIT`, différence entre bash et zsh, `timeout`), voir [Un script qui nettoie et s'arrête proprement](/?c=langages&s=bash&p=fichiers-temporaires-trap-et-timeout).

## Supprimer un fichier temporaire à coup sûr : `mktemp` et `trap`

Un script qui crée un fichier temporaire doit le supprimer **quelle que soit la façon dont il se termine** : fin normale, erreur, Ctrl-C, `kill`. [`mktemp`](https://www.gnu.org/software/coreutils/manual/html_node/mktemp-invocation.html) crée un fichier vide au nom unique et imprévisible (de la forme `/tmp/tmp.7nzzmlI0bS`) et affiche son chemin ; `mktemp -d` crée un dossier de la même façon.

```bash
tmp=$(mktemp) || exit 1   # fichier au nom unique ; on s'arrête s'il ne peut pas être créé
trap 'rm -f "$tmp"' EXIT  # suppression à toute sortie du script
trap 'exit 130' INT       # Ctrl-C : sortir, ce qui déclenche le trap EXIT
trap 'exit 143' TERM      # SIGTERM (envoyé par kill) : idem
```

Les codes 130 et 143 suivent la convention « 128 + numéro du signal » (SIGINT est le signal 2, SIGTERM le 15). Résultat mesuré : le fichier créé par `mktemp` est-il supprimé ?

| Interpréteur | Fin du script | Aucun `trap` | `EXIT` seul | `EXIT` + `INT` + `TERM` |
|---|---|---|---|---|
| Bash | normale | reste | supprimé | supprimé |
| Bash | Ctrl-C | reste | supprimé | supprimé |
| Bash | SIGTERM | reste | supprimé | supprimé |
| Zsh | normale | reste | supprimé | supprimé |
| Zsh | Ctrl-C | reste | **reste** | supprimé |
| Zsh | SIGTERM | reste | **reste** | supprimé |

Bash exécute le `trap` sur `EXIT` même quand un signal l'arrête ; zsh ne le fait pas. Écrire les trois `trap` rend le script correct dans les deux shells.

> **Piège :** un nom fixe (`/tmp/mon_script.tmp`). Deux exécutions simultanées se marchent dessus, et un autre utilisateur de la machine qui devine le nom peut y placer un lien symbolique vers un fichier sensible, que le script écrasera.
>
> **Bonne pratique :** toujours `mktemp`, et poser le `trap` avant la création du fichier (avec `tmp=` vide au départ : `rm -f ""` ne fait rien) pour ne laisser aucune fenêtre où un signal laisserait le fichier derrière lui.

> **Note :** un script lancé en arrière-plan par un shell non interactif (`script.sh &`) a `SIGINT` ignoré dès le départ, et un signal ignoré à l'entrée ne peut pas être intercepté ([signaux dans Bash](https://www.gnu.org/software/bash/manual/bash.html#Signals)). Tester le nettoyage par Ctrl-C dans un vrai terminal, ou avec `kill -TERM`. `SIGKILL` reste impossible à intercepter : le fichier reste alors en place.

## Limiter la durée d'une commande : `timeout` et Ctrl-C

`timeout` (GNU coreutils) lance une commande et l'arrête si elle dépasse une durée :

```bash
timeout 30 ./traitement.sh               # arrêté au bout de 30 s : code de sortie 124
timeout --foreground 30 ./traitement.sh  # idem, mais Ctrl-C l'atteint aussi
timeout -k 5 30 ./traitement.sh          # SIGKILL 5 s après SIGTERM si besoin : code 137
```

| Situation | Code de sortie de `timeout` |
|---|---|
| La commande finit à temps | Le sien |
| Délai dépassé : SIGTERM envoyé | 124 |
| Délai dépassé, SIGTERM ignoré, puis SIGKILL (`-k`) | 137 |

Pour pouvoir arrêter toute la descendance de la commande, `timeout` se place dans son **propre groupe de processus** (voir [Comment fonctionne un shell](/?c=shells&s=bash&p=architecture-dun-shell)). Or le terminal envoie Ctrl-C (SIGINT) au seul groupe de **premier plan** : ni `timeout` ni la commande ne le reçoivent.

Mesuré sur `timeout 20 sleep 8` lancé par un script, Ctrl-C tapé 0,8 s après le départ :

| Option | Après Ctrl-C |
|---|---|
| Aucune | Rien ne s'arrête : le script attend la fin normale de `sleep` (7,2 s plus tard) et continue comme si de rien n'était |
| `--foreground` | Arrêt immédiat |

> **Piège :** `--foreground` ne délègue plus l'arrêt à tout un groupe : au dépassement du délai, les **enfants** de la commande ne sont plus arrêtés ([manuel de `timeout`](https://www.gnu.org/software/coreutils/manual/html_node/timeout-invocation.html)).
>
> **Bonne pratique :** `--foreground` pour un script qu'un humain lance dans un terminal et doit pouvoir interrompre ; sans l'option pour un script sans terminal (tâche planifiée) qui doit couper toute la descendance au dépassement du délai.

## Détacher un processus du terminal (`nohup`)

Un processus lancé en arrière-plan avec `&` reçoit tout de même un signal d'arrêt si le terminal qui l'a lancé se ferme. `nohup` (*no hang up*) l'en protège :

```bash
nohup long_traitement.sh &
# le processus continue même après la fermeture du terminal
# sa sortie standard est redirigée par défaut vers un fichier nohup.out
```

## Trouver le PID d'un processus par son nom

```bash
pgrep -f "long_traitement.sh"  # affiche le(s) PID correspondant au motif donné
# trouve ET termine en une seule commande (envoie SIGTERM par défaut)
pkill -f "long_traitement.sh"
```

`pgrep` compare son motif, une [expression régulière](/?c=langages&s=bash&p=traitement-de-texte) étendue, au **nom** du processus (le nom du programme) et respecte les majuscules.

```bash
pgrep -a sleep          # affiche le PID ET la ligne de commande : 4242 sleep 30
pgrep -a 'xorg|Xorg'    # "|" signifie "ou" : cherche les deux écritures
pgrep -x sleep          # le nom doit être exactement "sleep", pas seulement le contenir
pgrep -v -x sleep       # inverse : tous les processus SAUF ceux nommés "sleep"
```

| Option | Effet |
|---|---|
| `-a` | Ajoute la ligne de commande complète après le PID |
| `-f` | Compare le motif à la ligne de commande complète, pas au seul nom |
| `-x` | Exige une correspondance exacte |
| `-v` | Inverse la sélection |
| `-i` | Ignore la différence entre majuscules et minuscules |

Sans `-f`, le nom comparé est limité à 15 caractères : un motif plus long ne trouve rien, et `pgrep` le signale.

Les tâches du **noyau** (le cœur du système d'exploitation) apparaissent avec leur nom entre crochets, par exemple `2 [kthreadd]` : `pgrep -a k | grep -v ' \['` les retire.

Le PID est attribué à la création du processus et ne dit rien de sa nature : filtrer sur la valeur du numéro induit en erreur.

Pour savoir si un programme existe, [`command -v`](/?c=langages&s=bash&p=commandes-de-base) affiche son chemin **sans le lancer**. Taper son nom pour « voir s'il répond » l'exécute pour de bon, et certains programmes agissent dès qu'ils sont lancés sans argument.

> **`kill` vs `pkill`** : `kill` a besoin d'un **PID** déjà connu (`kill 1234`) : c'est le seul moyen d'envoyer un signal à un processus précis sans se tromper de cible. `pkill` évite d'avoir à chercher ce PID à la main : il envoie le signal à tout processus dont le nom (ou la ligne de commande complète avec `-f`) correspond au motif donné, ce qui revient à enchaîner `pgrep` puis `kill` sur chaque PID trouvé. Le risque de `pkill` est donc de cibler plus de processus que prévu si le motif est trop large (ex. `pkill -f script.sh` sur une machine où plusieurs scripts contiennent "script.sh" dans leur nom).

## Les pièges

| Piège | Conséquence |
|---|---|
| Aucun espace avant le `\` qui prolonge une ligne | Les deux mots sont soudés |
| `kill -9` (SIGKILL) par réflexe | Le processus n'a aucune chance de nettoyer derrière lui |
| Nom de fichier temporaire fixe | Deux exécutions se marchent dessus, un lien symbolique peut détourner l'écriture |
| Compter sur `trap … EXIT` seul en zsh | Le fichier reste après un signal |
| Tester le nettoyage par Ctrl-C sur un script lancé avec `&` | `SIGINT` y est ignoré : l'essai ne prouve rien |
| `timeout` sans `--foreground` sur un script interactif | Ctrl-C ne l'atteint pas |
| `--foreground` là où il faut couper toute la descendance | Les enfants de la commande survivent au délai |
| Motif de `pkill` trop large | Plus de processus visés que prévu |
| Lancer un programme pour savoir s'il existe | Il s'exécute réellement |

## Bonnes pratiques

| Pratique | Pourquoi |
|---|---|
| Essayer `kill` (SIGTERM) avant `kill -9` | Le processus peut se fermer proprement |
| Vérifier le motif avec `pgrep -a` avant `pkill` | On voit les processus qui seraient visés |
| Poser le `trap` avant `mktemp`, sur `EXIT`, `INT` et `TERM` | Le fichier est supprimé dans les deux shells, sans fenêtre de risque |
| Choisir `--foreground` selon qui lance le script (humain ou tâche planifiée) | Ctrl-C d'un côté, arrêt de toute la descendance de l'autre |
| Chercher un programme avec `command -v` | Rien n'est exécuté |

## Ce qu'il faut retenir

| Besoin | Moyen |
|---|---|
| Continuer une commande sur plusieurs lignes, corriger la ligne | `\` en fin de ligne ; `Ctrl+A`, `E`, `W`, `U`, `C` |
| Lancer en arrière-plan | `&` final ; `jobs`, `fg`, `bg` |
| Voir les processus | `ps`, `top`, `pgrep` |
| Arrêter un processus | `kill` (SIGTERM par défaut, SIGKILL en dernier recours), `pkill` par motif |
| Nettoyer à la sortie d'un script | `mktemp`, puis `trap` (qui intercepte un signal) sur `EXIT`, `INT`, `TERM` (`EXIT` seul suffit en Bash, pas en zsh) |
| Limiter la durée | `timeout` (code 124 au dépassement) ; Ctrl-C ne l'atteint qu'avec `--foreground` |
| Survivre à la fermeture du terminal | `nohup` |
