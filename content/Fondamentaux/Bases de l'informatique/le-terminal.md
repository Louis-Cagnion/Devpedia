---
order: 2
---

# Le terminal : donner des instructions par écrit

Le chapitre précédent explique que [le code est une liste d'instructions](/?c=bases-de-l-informatique&p=code-programmes-et-fichiers), mais comment donne-t-on concrètement un ordre à un ordinateur, sans cliquer sur une icône ? C'est le rôle du terminal.

## Deux façons de piloter un ordinateur

| | Interface graphique (GUI) | Ligne de commande (CLI) |
|---|---|---|
| Comment on donne un ordre | En cliquant sur des icônes, boutons, menus | En écrivant une instruction en texte |
| Exemple concret | Faire glisser un fichier vers la corbeille | Taper une instruction qui supprime ce fichier |
| Avantage principal | Immédiatement visuel, rien à mémoriser | Précis, répétable, automatisable (rejouer 100 fois la même instruction en une fois) |

**GUI** (`Graphical User Interface`) et **CLI** (`Command-Line Interface`) sont les deux abréviations que vous croiserez partout pour désigner ces deux mondes. Ce site s'intéresse surtout au second.

> **Piège :** supposer qu'une suppression en CLI passe par une corbeille, comme en GUI. La plupart des commandes de suppression sont **définitives** et immédiates, sans étape de récupération possible.
>
> **Bonne pratique :** avant de taper une commande qui modifie ou supprime quelque chose, vérifier une dernière fois ce qu'elle cible précisément : il n'y a pas de "annuler" après coup.

## Le terminal et le shell : deux choses différentes

Deux mots reviennent tout le temps, et sont souvent confondus :

- Le **terminal** est le programme qui affiche une fenêtre de texte : il reçoit ce que vous tapez, et affiche ce qu'on lui répond. Il ne comprend rien lui-même.
- Le **shell** est le programme qui reçoit ce texte depuis le terminal, l'interprète, et l'exécute réellement.

```text
Vous tapez : ls
      │
      ▼
Terminal (la fenêtre)   →  transmet le texte tapé
      │
      ▼
Shell (l'interpréteur)  →  comprend "ls", demande au système la liste des fichiers
      │
      ▼
Résultat affiché dans le terminal
```

> **Analogie :** le terminal est le téléphone, le shell est la personne à qui vous parlez. Le téléphone ne comprend pas votre demande : il ne fait que transmettre votre voix et vous renvoyer la réponse.

> **Approfondir :** ce site détaille en profondeur deux shells très utilisés, [Bash](/?c=shells&s=bash&p=bash) (Linux/macOS) et [PowerShell](/?c=shells&s=powershell&p=powershell) (Windows), chacun avec son propre vocabulaire de commandes.

> **Piège :** chercher à "réparer" une commande qui ne fonctionne pas en changeant d'application terminal. L'apparence (couleurs, police, onglets) dépend du terminal ; les commandes disponibles dépendent uniquement du shell : changer l'un ne change jamais l'autre.
>
> **Bonne pratique :** face à une commande qui échoue, se demander d'abord "quel shell l'interprète, et la connaît-il ?" avant de remettre en cause le terminal lui-même.

## Ouvrir un terminal

| Système | Comment l'ouvrir |
|---|---|
| Windows | Menu Démarrer → taper "Terminal" ou "[PowerShell](/?c=shells&s=powershell&p=powershell)" → Entrée |
| macOS | `Spotlight` (`Cmd + Espace`) → taper "Terminal" → Entrée |
| Linux | Selon l'environnement de bureau : souvent `Ctrl + Alt + T`, ou dans le menu des applications |

Une fois ouvert, le terminal affiche une ligne qui se termine par un symbole (`>`, `$`, `%`...) suivi d'un curseur clignotant : c'est le **prompt**. Il attend que vous tapiez quelque chose ; rien ne s'exécute avant d'appuyer sur `Entrée`.

> **Piège :** sous Windows, confondre l'**Invite de commandes** ([`cmd.exe`](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/cmd), l'ancien shell historique de Windows) avec **[PowerShell](/?c=shells&s=powershell&p=powershell)** : les deux se ressemblent visuellement, mais leurs commandes et leur syntaxe diffèrent largement.
>
> **Bonne pratique :** sur une machine récente, préférer [PowerShell](/?c=shells&s=powershell&p=powershell) (plus complet, cf. [chapitre dédié](/?c=shells&s=powershell&p=powershell)) à l'Invite de commandes, sauf raison précise d'utiliser cette dernière.

## Anatomie d'une commande

Une **commande** est le nom d'une instruction que le shell sait exécuter. Elle peut être suivie d'**arguments** (sur quoi agir) et d'**options** (qui changent son comportement, généralement précédées de `-` ou `--`) :

```text
ls -l /home
│  │  │
│  │  └── argument : le dossier concerné
│  └───── option : affiche les détails (taille, date...)
└──────── commande : lister le contenu d'un dossier
```

Le nom exact des commandes change d'un shell à l'autre (`ls` sous [Bash](/?c=shells&s=bash&p=bash) devient `Get-ChildItem` sous [PowerShell](/?c=shells&s=powershell&p=powershell)) ; c'est le sujet des chapitres [Bash](/?c=shells&s=bash&p=bash) et [PowerShell](/?c=shells&s=powershell&p=powershell), pas de celui-ci : ici, seule la structure générale (commande, options, arguments) compte.

> **Piège :** une option qui semble anodine peut désactiver une protection : une option comme "forcer" ou "sans confirmation" (souvent `-f`/`--force`) supprime justement la question "vous êtes sûr ?" qu'une commande poserait sinon.
>
> **Bonne pratique :** en cas de doute sur l'effet exact d'une option rencontrée dans une commande copiée en ligne, la chercher (`--help`, documentation) avant de l'exécuter, jamais après.

## Sous Linux : `tty`, console et `pts`

**`tty`** vient de *teletype*, le téléscripteur : une machine à écrire reliée à distance, qui imprimait les réponses. Le mot est resté. Pour Linux, un **terminal** est un endroit où le système écrit du texte et lit les touches, avec ou sans fenêtre.

Chaque terminal a son fichier dans le dossier `/dev`, qui regroupe les [périphériques vus comme des fichiers](/?c=infrastructure-devops&s=systemes-d-exploitation&p=peripheriques-udev-et-debugfs) (écrire dans le fichier, c'est envoyer au périphérique).

| Fichier | Quel terminal |
|---|---|
| `/dev/tty0` | la **console virtuelle** affichée en ce moment : un écran entièrement textuel, géré par le [noyau](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage) (le programme central du système), avec l'écran et le clavier de la machine |
| `/dev/tty1`, `/dev/tty2`… | la première, la deuxième console virtuelle, etc. |
| `/dev/ttyS0` | le premier [port série](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage#le-port-serie-et-sa-trame) (S pour *serial*) : une prise qui envoie les bits un par un |
| `/dev/pts/0`, `/dev/pts/1`… | un **pseudo-terminal** : celui d'une fenêtre de terminal ou d'une connexion à distance |
| `/dev/tty` | « mon terminal » : chaque programme y désigne celui auquel il est rattaché |

Un pseudo-terminal est une paire de bouts reliés. La fenêtre tient l'un, le shell reçoit l'autre (`/dev/pts/N`) et s'y comporte comme devant un vrai terminal ([`pts(4)`](https://man7.org/linux/man-pages/man4/pts.4.html)).

```text
fenêtre de terminal  ◄──►  bout « maître »  │  /dev/pts/0  ◄──►  shell
                           (côté fenêtre)   │  (côté programme)
```

La commande [`tty`](https://man7.org/linux/man-pages/man1/tty.1.html) affiche le fichier du terminal d'où l'on tape :

```bash
tty                          # affiche par exemple /dev/pts/0
echo bonjour > /dev/pts/0    # « > » envoie « bonjour » dans ce fichier : il s'affiche
tty < /dev/null              # entrée prise dans un fichier vide : affiche « pas un tty »
```

Dans la dernière ligne, `< /dev/null` remplace le clavier par `/dev/null`, un fichier toujours vide. En anglais, le message est `not a tty` : la commande n'est pas reliée à un terminal, comme un programme lancé automatiquement, sans personne devant.

Le noyau peut aussi écrire ses messages sur un terminal choisi : le réglage `console=ttyS0`, passé à son démarrage, les envoie sur le port série ([la ligne de commande du noyau](/?c=infrastructure-devops&s=systemes-d-exploitation&p=amorcer-un-systeme-linux#la-ligne-de-commande-du-noyau)).

> **Piège :** confondre `/dev/tty` et `/dev/tty0`. Le premier est le terminal du programme qui l'ouvre, le second la console affichée à l'écran de la machine.
>
> **Bonne pratique :** avant d'écrire dans un `/dev/pts/N`, lancer `tty` dans la fenêtre visée pour connaître son numéro.

## Colorer une sortie dans le terminal (codes d'échappement ANSI)

Un programme peut afficher du texte en couleur (rouge pour signaler une erreur, vert pour un succès...). Ce n'est pas une fonctionnalité du shell : le programme envoie une **séquence d'échappement ANSI**, une suite de caractères spéciale que le terminal reconnaît et interprète comme un ordre de mise en forme, plutôt que comme du texte à afficher tel quel.

Une séquence commence par le caractère `ESC` (noté `\033` ou `\x1b` selon le langage), suivi de `[`, d'un code numérique, puis de `m` :

```text
\033[91mBonjour\033[0m
```

- `\033[91m` : démarre la couleur rouge vif (code `91`) ; tout ce qui suit s'affiche dans cette couleur.
- `Bonjour` : texte affiché normalement, mais dans la couleur en cours.
- `\033[0m` : réinitialise, retour à la couleur par défaut du terminal.

| Code | Effet |
|---|---|
| `0` | Réinitialise tout (couleur, gras...) |
| `31` / `91` | Rouge / rouge vif |
| `32` / `92` | Vert / vert vif |
| `33` / `93` | Jaune / jaune vif |
| `1` | Gras |

> **Piège :** oublier le code `0` de réinitialisation à la fin d'une séquence. Sans lui, la couleur "fuit" sur tout le texte affiché ensuite par le terminal, bien après la fin du programme qui l'a émise.
>
> **Bonne pratique :** toujours refermer une couleur ouverte par `\033[0m`, même juste avant que le programme ne s'arrête.

C'est le terminal qui interprète ces séquences, jamais le shell ni le langage de programmation utilisé : elles peuvent être concaténées directement dans n'importe quelle chaîne de texte affichée, comme des caractères ordinaires.

---

## 📋 Récapitulatif

| | |
|---|---|
| **À retenir** | Le **terminal** affiche et transmet le texte tapé ; le **shell** l'interprète et l'exécute réellement. Une **commande** se compose d'un nom, d'options (`-x`) et d'arguments. Rien ne s'exécute avant `Entrée`. Sous Linux, chaque terminal est un fichier de `/dev` (`tty`, `ttyS0`, `pts/N`), que la commande `tty` indique. |
| **Outils utilisables** | Le terminal déjà installé sur votre système (voir tableau ci-dessus) : aucune installation supplémentaire n'est nécessaire pour commencer. |
| **Pièges à éviter** | Confondre terminal et shell : changer l'apparence du terminal ne change jamais les commandes disponibles, qui dépendent uniquement du shell. Taper une commande copiée sans savoir ce qu'elle fait, surtout si elle modifie ou supprime des fichiers. |
| **Bonnes pratiques** | Lire le résultat affiché après chaque commande avant d'en taper une autre. En cas de doute sur l'effet d'une commande trouvée en ligne, chercher ce qu'elle fait avant de l'exécuter, plutôt qu'après. |
