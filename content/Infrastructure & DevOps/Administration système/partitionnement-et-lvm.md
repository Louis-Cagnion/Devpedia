---
order: 2
---

# Partitionnement et LVM

Une fois [le système d'exploitation choisi](/?c=administration-systeme&p=virtualisation-et-choix-dos), son installation demande de décider comment organiser l'espace disque disponible. Ce chapitre couvre le partitionnement classique et son alignement, le montage des partitions et le fichier `/etc/fstab`, le chiffrement, et LVM, un outil qui rend cette organisation plus souple.

## Le partitionnement : découper un disque en zones indépendantes

Un disque physique peut être découpé en plusieurs **partitions**, chacune traitée par le système comme un disque séparé, avec son propre système de fichiers et son propre point de montage (l'emplacement où son contenu apparaît dans l'arborescence, voir [Arborescence et chemins](/?c=bases-de-l-informatique&p=arborescence-et-chemins)).

```text
Disque physique (500 Go)
┌──────────────┬──────────────┬──────────────────────────┐
│ /boot (1 Gio)│ swap (4 Gio) │ / (racine, le reste)     │
│  /dev/sda1   │  /dev/sda2   │  /dev/sda3               │
└──────────────┴──────────────┴──────────────────────────┘
```

Séparer par exemple `/` (le système) de `/home` (les données des utilisateurs) sur deux partitions distinctes isole les deux : un `/` qui se remplit entièrement (logs, mises à jour) ne bloque pas l'écriture de nouvelles données utilisateur dans `/home`, et une réinstallation du système peut se limiter à la partition `/` sans toucher aux données.

### Le nom d'une partition n'est pas son point de montage

Linux représente chaque disque et chaque partition par un fichier spécial du dossier `/dev` (*devices*, les périphériques).

| Écriture | Ce qu'elle désigne |
|---|---|
| `/dev/sda` | un disque entier (le premier de ce type) |
| `/dev/sda3` | la partition numéro 3 de ce disque |
| `/` | un dossier : la **racine**, sommet de l'arborescence |

« La racine est sur `sda3` » veut dire que le **noyau** (le programme central du système, voir [le démarrage d'un ordinateur](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage)) monte la partition `/dev/sda3` sur le dossier `/`. **Monter**, c'est rendre le contenu d'une partition visible dans un dossier.

### Les partitions classiques : /boot, swap, /usr/src

| Partition | Contenu | Pourquoi à part |
|---|---|---|
| `/boot` | le noyau et les fichiers du **chargeur de démarrage** (le petit programme qui charge le noyau, souvent [GRUB](https://www.gnu.org/software/grub/manual/grub/grub.html)) | le chargeur agit avant que le système existe, avec des moyens de lecture réduits : une partition simple reste lisible même si la racine est chiffrée ou sous LVM (sections plus bas) |
| **swap** | une rallonge de la mémoire vive (la RAM) : le système y déplace des données peu utilisées quand la RAM est pleine ([`swapon(8)`](https://man7.org/linux/man-pages/man8/swapon.8.html) l'active) | c'est une zone d'échange, sans fichiers ni point de montage |
| `/usr/src` | les sources du noyau (le texte du programme à partir duquel on le fabrique) | volumineuses : à part, elles ne remplissent pas la racine |

`/boot` a une taille fixe, choisie à l'installation (1 Gio dans les exemples d'ici). Rien n'impose qu'elle soit la première partition : la configuration du chargeur désigne la partition à lire.

### Deux « root » dans grub.cfg

`grub.cfg`, le fichier de configuration de GRUB, emploie le mot `root` pour deux choses différentes :

```bash
set root=(hd0,1)                   # GRUB lit ses fichiers là : disque 0, partition 1
linux /vmlinuz-X root=/dev/sda3    # charge le noyau ; root= : partition montée sur /
```

| Écriture | Qui la lit | Désigne ici |
|---|---|---|
| `set root=(hd0,1)` | GRUB (qui compte les disques à partir de 0, les partitions à partir de 1) | `/boot` (`sda1`) |
| `root=/dev/sda3` | le noyau | la racine `/` (`sda3`) |

Comme GRUB lit directement la partition `/boot`, le chemin du noyau s'écrit `/vmlinuz-X`, sans `/boot` devant.

## Aligner ses partitions : commencer sur une frontière du disque

Le disque ne lit et n'écrit pas octet par octet, mais par **blocs**. Trois tailles se côtoient, et il faut les distinguer :

| Mot | Définition | Taille courante |
|---|---|---|
| **Secteur** | la plus petite unité numérotée du disque, celle que comptent `fdisk` et la table de partitions | 512 octets |
| **Bloc physique** | ce que le disque lit ou écrit réellement en une seule opération (voir [le stockage](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage)) | 4 Kio, soit 8 secteurs |
| **Bloc du système de fichiers** | l'unité de rangement du **système de fichiers** (la façon dont une partition range ses fichiers, par exemple `ext4`) | 4 Kio |

Une partition est **alignée** quand son premier secteur (sa colonne `Start`) tombe sur le début d'un bloc physique. Par convention, on vise un multiple de **2048 secteurs**, soit 1 Mio : c'est aussi un multiple de 8 secteurs, donc de la taille d'un bloc physique, et c'est la valeur que propose `fdisk` par défaut.

```text
Exemple sur un disque imaginaire (8 secteurs par bloc physique) :

Partition ALIGNÉE (début au secteur 8, multiple de 8)
bloc physique :   |   bloc 1   |   bloc 2   |   bloc 3   |
bloc du FS    :   |    FS 0    |    FS 1    |    FS 2    |
→ un bloc du système de fichiers = un bloc physique : 1 écriture

Partition DÉCALÉE (début au secteur 5)
bloc physique :   |   bloc 1   |   bloc 2   |   bloc 3   |
bloc du FS    :        |    FS 0    |    FS 1    |    FS 2    |
→ chaque bloc du FS chevauche 2 blocs physiques
```

Dans le cas décalé, écrire un seul bloc du système de fichiers oblige le disque à **lire** les deux blocs physiques touchés, modifier la partie concernée, puis **réécrire** les deux : trois à quatre opérations au lieu d'une. Rien ne plante et les données restent correctes : la perte est de performance, et elle ne se voit pas à l'usage.

### Vérifier un début

```bash
sudo fdisk -l /dev/sdb          # table de partitions du disque sdb (Start en secteurs)
echo $(( 73402368 % 2048 ))     # % : reste de la division ; 0 = multiple de 2048, aligné
echo $(( 73402369 % 2048 ))     # reste 1 : début décalé d'un secteur, donc non aligné
```

| Start | Reste de la division par 2048 | Verdict |
|---|---|---|
| 2048 | 0 | aligné |
| 10487808 | 0 | aligné |
| 73402368 | 0 | aligné |
| 73402369 | 1 | décalé d'un secteur |
| 63 (début historique hérité du DOS) | 63 | décalé |

### Quand l'alignement se décide

L'alignement est fixé **à la création de la table de partitions** : c'est elle qui enregistre les `Start`. Formater (`mkfs`), monter ou copier des fichiers ne déplacent aucun début : on peut le constater en relançant `fdisk -l` avant et après un `mkfs`, les `Start` ne bougent pas. C'est donc avant le formatage qu'il faut vérifier.

Le début proposé par défaut par `fdisk` est pratique, mais pas infaillible (un disque préparé avec un ancien outil peut faire proposer `63`) : on l'accepte, puis on vérifie la colonne `Start`.

### Corriger un décalage : supprimer, recréer, reformater

Déplacer le début d'une partition change l'endroit où chaque structure du système de fichiers se trouve, car elles sont toutes repérées **à partir du début de la partition**. Par exemple, le **superbloc** d'`ext4` (la zone qui décrit le système de fichiers : taille, type, nombre magique `0xEF53`) est à 1024 octets, soit 2 secteurs, du début. Décaler la partition d'un secteur fait lire au mauvais endroit : l'ancien système de fichiers devient illisible, et il faut le recréer avec `mkfs`.

| Partition | Début avant | Début après | Ce que `fdisk` signale à la recréation |
|---|---|---|---|
| `sdb3` | 10487808 | 10487808 (inchangé) | signature `ext4` détectée : il propose de l'effacer |
| `sdb4` | 73402369 | 73402368 | rien : il cherche le superbloc 2 secteurs après le **nouveau** début, donc un secteur avant celui de l'ancien système de fichiers |

La signature qui n'est plus détectée ne veut pas dire que les anciennes données ont disparu : elles sont toujours sur le disque jusqu'au `mkfs`.

> **Limites :**
> - Réaligner une partition qui contient déjà des fichiers impose de la supprimer, la recréer et la reformater : les fichiers sont perdus sans sauvegarde. D'où l'intérêt de vérifier **avant** d'y mettre quoi que ce soit.
> - Sur un disque virtuel (par exemple une machine virtuelle `QEMU`), `fdisk` annonce souvent des secteurs de 512 octets, logiques et physiques : le gain n'y est pas mesuré ici. Garder l'alignement à 1 Mio reste une habitude peu coûteuse qui évite le problème sur un vrai disque.
> - L'alignement ne règle pas tout : il n'améliore pas la vitesse de base du disque, il évite seulement de la perdre.

## Monter les partitions : l'ordre compte

Un dossier qui reçoit un montage s'appelle le point de montage. On monte avec la commande [`mount`](https://man7.org/linux/man-pages/man8/mount.8.html), et `sudo` la lance avec les droits d'administrateur (voir [sudo](/?c=infrastructure-devops&s=administration-systeme&p=durcissement-ssh-sudo-mots-de-passe)). Les commandes se tapent dans [un terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal).

Le dossier parent se monte **avant** l'enfant, et le dossier d'accueil de l'enfant se crée **dans la partition déjà montée**. Exemple : préparer l'arborescence d'un système dans `/mnt`, un dossier prévu pour les montages temporaires.

```bash
sudo mount /dev/sda3 /mnt        # 1. le parent : la future racine apparaît dans /mnt
sudo mkdir /mnt/boot             # 2. crée le dossier d'accueil, écrit DANS sda3
sudo mount /dev/sda1 /mnt/boot   # 3. l'enfant : /boot apparaît dans ce dossier
```

| Règle | Conséquence si on l'ignore |
|---|---|
| Parent avant enfant | monter `sda3` sur `/mnt` après `sda1` sur `/mnt/boot` cache ce dernier montage |
| Un montage **cache** ce qui se trouve dessous | les fichiers déjà présents dans le dossier restent sur le disque mais deviennent invisibles, et occupent toujours de la place |
| La liste des montages vit en RAM | elle disparaît à l'extinction : si une partition n'est pas remontée, on écrit sans le voir dans le dossier vide de la partition parente |

### Savoir sur quelle partition se trouve un dossier

```bash
df -h /srv/donnees     # disque qui porte ce chemin ; -h donne des tailles lisibles (Gio...)
ls -di /srv/donnees    # -i affiche le numéro d'inode ; -d vise le dossier, pas son contenu
```

| Commande | Ce qu'on lit |
|---|---|
| [`df`](https://man7.org/linux/man-pages/man1/df.1.html) | la partition (colonne `Filesystem`), sa place libre et son point de montage (`Mounted on`) |
| [`ls`](https://man7.org/linux/man-pages/man1/ls.1.html) | l'**inode** : le numéro qui identifie un fichier ou un dossier à l'intérieur d'un système de fichiers |

Deux chemins désignent le même dossier s'ils ont le même numéro d'inode **et** la même partition (deux partitions peuvent réutiliser le même numéro). Avant et après un montage, le numéro d'un même chemin change : sur `ext4`, la racine d'une partition porte le numéro 2.

### Vider un dossier caché : le montage « bind »

Un montage **bind** fait apparaître un dossier à un second endroit. Appliqué à `/`, il montre la partition racine **sans** les montages posés dessus : les fichiers cachés redeviennent visibles.

```bash
sudo mkdir /mnt/dessous              # crée un dossier d'accueil vide
sudo mount --bind / /mnt/dessous     # montre la partition racine seule à cet endroit
ls -a /mnt/dessous/srv/donnees       # -a montre tout : le contenu caché sous le montage
sudo rm /mnt/dessous/srv/donnees/oubli.txt   # supprime le fichier oublié (définitif)
sudo umount /mnt/dessous             # retire le montage bind (umount : démonter)
sudo rmdir /mnt/dessous              # supprime le dossier d'accueil, redevenu vide
```

Ce qu'on supprime via `/mnt/dessous` est réellement supprimé de la racine : vérifier que le chemin commence bien par `/mnt/dessous` avant `rm`.

## Le fichier fstab : les montages du démarrage

Un montage fait à la main disparaît à l'extinction. [`/etc/fstab`](https://man7.org/linux/man-pages/man5/fstab.5.html) (*filesystem table*) liste ce que le système monte au démarrage : une ligne par montage, six champs séparés par des espaces.

```text
# source    dossier            type     options              dump  fsck
/dev/sda3   /                  ext4     defaults             0     1
/dev/sda1   /boot              ext4     defaults             0     2
/dev/sda2   none               swap     defaults             0     0
proc        /proc              proc     nosuid,noexec,nodev  0     0
debugfs     /sys/kernel/debug  debugfs  defaults             0     0
```

Les lignes qui commencent par `#` sont des commentaires, ignorés. Dans l'ordre :

| N° | Champ | Contenu |
|---|---|---|
| 1 | source | une partition (`/dev/sda3`, ou son identifiant `UUID=...`, qui ne change pas quand l'ordre des disques change) ; pour un système de fichiers **virtuel** (fabriqué par le noyau, sans disque), un simple nom, souvent celui du type |
| 2 | dossier | le point de montage ; `none` pour la swap |
| 3 | type | `ext4`, `swap`, `proc`... |
| 4 | options | réglages du montage, séparés par des virgules (`defaults` : les réglages habituels) |
| 5 | [`dump`](https://dump.sourceforge.io/) | sauvegarde par l'outil `dump` ; `0` : ignorer |
| 6 | ordre de [`fsck`](https://man7.org/linux/man-pages/man8/fsck.8.html) (vérification du système de fichiers au démarrage) | `1` pour la racine, `2` pour les autres partitions, `0` pour ne jamais vérifier (donc `0` pour un système virtuel) |

Trois options limitent ce qu'une partition a le droit de faire :

| Option | Effet |
|---|---|
| `nosuid` | ignore les droits spéciaux de lancement, qui font tourner un programme avec les droits de son propriétaire (voir [SUID](/?c=securite&s=securite-offensive&p=escalade-de-privileges)) |
| `noexec` | interdit de lancer les programmes de cette partition |
| `nodev` | ignore les fichiers de périphériques (comme ceux de `/dev`) qui s'y trouvent |

Le mot `nodev` a un second sens dans `/proc/filesystems`, la liste des types que le noyau connaît :

| Où on lit `nodev` | Sens |
|---|---|
| dans `/proc/filesystems` | « sans disque derrière » : un fait sur le type |
| dans les options de `fstab` | un réglage du montage : un choix |

### Tester fstab : mount -a puis redémarrage

```bash
sudo mount -a          # monte ce que fstab liste et qui ne l'est pas (sauf option noauto)
findmnt /srv/donnees   # affiche le montage de ce dossier ; aucune sortie : rien n'y est monté
```

| Test | Ce qu'il prouve |
|---|---|
| `mount -a` | la ligne permet de monter **maintenant** |
| redémarrage puis [`findmnt`](https://man7.org/linux/man-pages/man8/findmnt.8.html) `/srv/donnees` | le montage se fait **au démarrage** |

Une ligne de `fstab` n'est pas une commande. Tapée dans un terminal, elle lance, s'il existe, le programme qui porte le nom de son premier mot : la ligne `debugfs` ci-dessus lancerait [`debugfs`](https://man7.org/linux/man-pages/man8/debugfs.8.html), un outil d'inspection des disques `ext4`, avec les autres champs comme arguments.

## Chiffrer une partition

Une partition chiffrée protège son contenu si le disque physique est volé ou accédé hors du système normal (démarrage depuis une autre clé USB, disque démonté et branché ailleurs) : sans la clé de déchiffrement, son contenu reste illisible. **LUKS** (*Linux Unified Key Setup*) est le standard Linux pour ce chiffrement, généralement demandé au démarrage sous forme d'une phrase de passe.

## LVM : une couche de souplesse entre le disque et les partitions

Un partitionnement classique fixe la taille de chaque partition **au moment de l'installation** : l'agrandir ensuite est risqué (nécessite souvent de déplacer des données). **LVM** (*Logical Volume Manager*) ajoute une couche d'abstraction qui rend cette taille modifiable après coup :

| Niveau LVM | Rôle |
|---|---|
| Volume physique (*Physical Volume*, PV) | Une partition ou un disque entier, tel que vu par LVM |
| Groupe de volumes (*Volume Group*, VG) | Un "pool" d'espace, formé en combinant un ou plusieurs PV |
| Volume logique (*Logical Volume*, LV) | Une portion du VG, utilisée comme une partition classique (formatée, montée) |

```text
Disque physique --> Volume physique (PV) --\
Disque physique --> Volume physique (PV) ----> Groupe de volumes (VG)
                                                        |
                                              Volumes logiques (LV)
                                                /     (LV monté sur /)
                                                /home (LV monté sur /home)
```

Un volume logique peut être agrandi en piochant dans l'espace encore libre du groupe de volumes, sans réinstallation ni déplacement physique des données existantes : c'est cette souplesse qui justifie LVM même sur un serveur unique, pas seulement dans un contexte avec plusieurs disques.

> **Note :** LVM et le chiffrement se combinent en empilant les couches : le disque physique est d'abord chiffré avec LUKS, puis LVM est configuré **par-dessus** ce volume déjà chiffré. Chaque volume logique hérite ainsi du chiffrement sans avoir à le configurer individuellement.

## Les pièges

| Piège | La réalité |
|---|---|
| Une seule grosse partition `/`, sans réfléchir au découpage | un incident (des journaux qui saturent le disque, par exemple) affecte tout le système et non une zone isolée |
| Un `Start` décalé (par exemple `73402369`) | rien ne plante, mais chaque écriture touche deux blocs physiques |
| Confondre `/dev/sda3` et `/` | le premier est une partition, le second un dossier où on la monte |
| Confondre les deux `root` de `grub.cfg` | l'un est la partition lue par GRUB, l'autre la racine montée par le noyau |
| Monter l'enfant avant le parent | le montage du parent cache celui de l'enfant |
| Écrire dans un dossier dont la partition n'est pas montée | les fichiers vont sur la partition parente, puis sont cachés au montage suivant |
| Croire que `mount -a` suffit à valider `fstab` | seul un redémarrage suivi de `findmnt` le prouve |
| Taper une ligne de `fstab` dans un terminal | elle peut lancer un programme au lieu de monter quoi que ce soit |

## Bonnes pratiques

| Pratique | Raison |
|---|---|
| Prévoir au moins 2 partitions dès l'installation (`/` et `/home`, ou `/` et `/boot`) | un incident reste isolé |
| Vérifier chaque `Start` (reste de la division par 2048 égal à 0) avant de formater | corriger ensuite impose de reformater |
| Utiliser LVM | les tailles restent ajustables sans réinstallation |
| Empiler LVM par-dessus un volume chiffré avec LUKS, plutôt que l'inverse | chaque volume logique est chiffré sans réglage individuel |
| Vérifier la partition d'un dossier avec `df -h` avant d'y écrire beaucoup | on voit tout de suite un montage manquant |
| Après modification de `fstab` : `mount -a`, redémarrage, `findmnt` | les erreurs apparaissent pendant qu'on s'en occupe |

## Ce qu'il faut retenir

| | |
|---|---|
| **Partitions** | Elles découpent un disque en zones indépendantes. Classiques : `/boot` (noyau et chargeur), swap (rallonge de la RAM), `/usr/src` (sources du noyau). |
| **Alignement** | Début multiple de 2048 secteurs, décidé à la création de la table. |
| **Montage** | Parent avant enfant ; un montage cache le dessous ; l'état vit en RAM. `df -h`, `ls -di` et un montage bind aident à s'y retrouver. |
| **fstab** | Six champs : source, dossier, type, options, `dump`, ordre de `fsck`. |
| **Chiffrement et LVM** | LUKS chiffre une partition ; LVM ajoute une couche (PV, VG, LV) qui rend les tailles modifiables après l'installation. |
| **Outils utilisables** | `fdisk`, `mount`, `df`, `findmnt`, LUKS, LVM (`pvcreate`, `vgcreate`, `lvcreate`). |
