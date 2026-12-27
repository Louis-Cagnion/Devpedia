---
order: 26
---
# Vérifier l'intégrité d'un fichier téléchargé

Un téléchargement peut arriver abîmé, ou avoir été remplacé par quelqu'un de malveillant. Vérifier son **intégrité**, c'est contrôler que le fichier reçu est, octet pour octet, celui que son auteur a publié.

## L'empreinte d'un fichier

Une **empreinte** (ou **somme de contrôle**) est une courte suite de caractères calculée à partir du contenu d'un fichier, par une [fonction de hachage](/?c=securite&s=fondamentaux&p=mots-de-passe-et-hachage). Le même contenu donne toujours la même empreinte ; un seul octet changé en donne une tout autre.

```bash
printf 'bonjour\n' > archive.tar  # crée un fichier d'essai contenant le mot "bonjour"
sha256sum archive.tar             # calcule et affiche son empreinte SHA-256
printf 'x' >> archive.tar         # ajoute un seul caractère à la fin
sha256sum archive.tar             # l'empreinte n'a plus rien de commun avec la première
```

La première commande `sha256sum` affiche :

```text
9cec0af545144159bac85c7b908d5e0b9b0ef961497401c5ad8da26f065ad926  archive.tar
```

Chaque **algorithme** (méthode de calcul) a sa commande :

| Commande | Algorithme | Longueur affichée | Pour se protéger d'une falsification |
|---|---|---|---|
| `md5sum` | MD5 | 32 caractères | Non |
| `sha1sum` | SHA-1 | 40 caractères | Non |
| `sha256sum` | SHA-256 | 64 caractères | Oui, si la référence est fiable |

Une **collision**, ce sont deux contenus différents de même empreinte. On sait en fabriquer volontairement pour MD5 ([RFC 6151](https://www.rfc-editor.org/rfc/rfc6151), une **RFC** étant un document technique de référence d'Internet) et pour SHA-1 : l'auteur d'un fichier peut ainsi en préparer un second, de même empreinte. Fabriquer un fichier qui imite l'empreinte d'un fichier **déjà publié par quelqu'un d'autre** est une attaque différente, bien plus difficile. Dans le doute, choisir SHA-256.

## Comparer avec la référence

La **référence** est l'empreinte publiée par l'auteur du fichier. Elle est souvent fournie dans un **fichier de sommes** (souvent nommé `SHA256SUMS`), une ligne par fichier :

| Partie d'une ligne | Contenu |
|---|---|
| Début | L'empreinte attendue |
| Séparateur | Deux espaces |
| Fin | Le nom du fichier |

L'option `-c` (*check*, vérifier) lit ces lignes, recalcule chaque empreinte et la compare. Placer l'archive et le fichier de sommes dans le même dossier, puis :

```bash
sha256sum -c SHA256SUMS                   # vérifie tous les fichiers listés
sha256sum -c --ignore-missing SHA256SUMS  # passe sous silence les fichiers non téléchargés
```

Quand la page de téléchargement affiche seulement l'empreinte, on compose la ligne soi-même, au lieu de comparer 64 caractères à l'œil :

```bash
# l'empreinte copiée depuis la page, DEUX espaces, puis le nom du fichier ;
# le tiret final fait lire cette ligne sur l'entrée de la commande (ici le tube "|")
echo "9cec0af545144159bac85c7b908d5e0b9b0ef961497401c5ad8da26f065ad926  archive.tar" \
  | sha256sum -c -
```

| Affichage (système en français) | En anglais | Signification |
|---|---|---|
| `archive.tar: Réussi` | `OK` | Empreintes identiques |
| `archive.tar: Échec` | `FAILED` | Contenu différent : ne pas utiliser le fichier |
| `Échec d'ouverture ou de lecture` | `FAILED open or read` | Fichier listé mais absent ou illisible |

La commande signale aussi le résultat par son [code de sortie](/?c=langages&s=bash&p=scripts-et-shebang#codes-de-sortie-exit) : `0` si tout concorde, un autre nombre sinon. Un script peut donc s'arrêter avant d'utiliser un fichier douteux :

```bash
# "&&" ne lance l'extraction (tar -xf) que si la vérification a réussi
sha256sum -c SHA256SUMS && tar -xf archive.tar
```

Pour aller plus loin : la même commande avec MD5 dans [les commandes de base](/?c=langages&s=bash&p=commandes-de-base), le [piège du tube avec une somme de contrôle](/?c=langages&s=bash&p=redirections-et-pipes), et la vérification pendant la [construction d'une image Docker](/?c=infrastructure-devops&s=docker&p=dockerfile#telecharger-un-fichier-et-le-verifier).

## D'où vient la référence ?

Si un attaquant contrôle le serveur, il remplace l'archive **et** l'empreinte affichée à côté : la vérification réussit sur un faux fichier.

```text
Même source :      serveur piraté ──> faux fichier + fausse empreinte ──> "Réussi"

Sources séparées : serveur piraté ──> faux fichier ──────────┐
                                                             ├──> "Échec"
                   autre source   ──> vraie empreinte ───────┘
```

| Origine de la référence | Détecte un fichier abîmé | Détecte un fichier remplacé |
|---|---|---|
| Même serveur que le fichier | Oui | Non |
| Autre source (site officiel distinct du serveur de téléchargement, documentation) | Oui | Oui, si cette source n'est pas compromise aussi |
| Fichier de sommes signé par l'auteur | Oui | Oui, si la clé publique est authentique |

Une connexion **HTTPS** (web chiffré, avec contrôle de l'identité du serveur) protège le trajet entre le serveur et soi, pas contre un serveur dont les fichiers ont été remplacés. Voir aussi [désactiver la vérification TLS](/?c=securite&s=cybersecurite&p=desactiver-la-verification-tls).

## La signature du fichier de sommes

Une [signature numérique](/?c=securite&s=cybersecurite&p=cryptographie-appliquee) est calculée avec la **clé privée** de l'auteur, qu'il garde secrète, et se vérifie avec sa **clé publique**, qu'il diffuse. Un attaquant qui remplace le fichier de sommes ne peut pas refaire la signature. L'outil `gpg` (GnuPG) fait cette vérification.

```bash
gpg --import auteur.asc                 # enregistre la clé publique de l'auteur
gpg --fingerprint                       # affiche l'identifiant long de chaque clé
gpg --verify SHA256SUMS.asc SHA256SUMS  # la signature correspond-elle au fichier ?
sha256sum -c SHA256SUMS                 # puis : l'archive correspond-elle aux sommes ?
```

| Message de `gpg --verify` | Signification |
|---|---|
| `Bonne signature de ...` | Le fichier de sommes a été signé avec cette clé et n'a pas changé |
| `MAUVAISE signature de ...` | Fichier modifié ou signature d'un autre fichier : tout rejeter |
| Avertissement : clé non certifiée | Rien ne prouve encore que la clé appartient à l'auteur |

L'identifiant affiché par `--fingerprint` (l'**empreinte de la clé**) se compare avec celui que l'auteur publie ailleurs. Sans ce contrôle, un attaquant peut fournir sa propre clé avec sa propre signature.

## Les pièges

| Piège | Conséquence |
|---|---|
| Prendre l'empreinte au même endroit que le fichier | Une corruption est détectée, pas un remplacement |
| Se fier à MD5 ou SHA-1 contre un attaquant | Des collisions peuvent être fabriquées |
| Comparer seulement les premiers et derniers caractères | Une différence au milieu passe inaperçue |
| Renommer le fichier téléchargé | Le nom listé dans le fichier de sommes devient introuvable |
| Utiliser le fichier avant de le vérifier | Un programme malveillant a déjà pu s'exécuter |
| `--ignore-missing` sur un fichier mal nommé | Lire la sortie : le fichier voulu doit apparaître avec `Réussi` |

## Bonnes pratiques

| Bonne pratique | Effet |
|---|---|
| Vérifier avant d'extraire, d'installer ou d'exécuter | Un fichier douteux ne sert jamais |
| Préférer SHA-256 quand plusieurs empreintes sont publiées | Algorithme sans collision connue |
| Chercher la référence sur une source distincte, ou signée | Un serveur piraté ne suffit plus à tromper |
| Dans un script, enchaîner avec `&&` ou vérifier le code de sortie | L'échec bloque la suite |
| Pour les bibliothèques d'un projet, garder le fichier qui fige leurs versions | Voir [sécurité des dépendances](/?c=securite&s=cybersecurite&p=securite-des-dependances) |

## Ce qu'il faut retenir

| Question | Réponse |
|---|---|
| À quoi sert une empreinte ? | À savoir si un contenu a changé |
| Quelle commande ? | `sha256sum -c` avec un fichier de sommes |
| Que prouve `Réussi` ? | Que le fichier correspond à la référence, et rien de plus |
| D'où tirer la référence ? | D'une source distincte, ou d'un fichier signé dont on a contrôlé la clé |
