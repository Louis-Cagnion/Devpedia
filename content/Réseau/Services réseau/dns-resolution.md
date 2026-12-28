---
order: 2
---

# DNS : résoudre un nom

Les machines se joignent par des nombres (`203.0.113.10`), les humains retiennent des noms (`www.exemple.test`). Le **DNS** (*Domain Name System*, système des noms de domaine, [RFC 1034](https://www.rfc-editor.org/rfc/rfc1034), un document de référence d'Internet) est l'annuaire réparti qui fait la traduction. **Résoudre** un nom, c'est trouver ce qui lui correspond.

## L'arbre des noms

Un nom se lit de droite à gauche, comme un chemin dans un arbre dont le sommet est la **racine**.

```text
                         . (racine)
              +-------------+-------------+
             com           org           test
              |                           |
           example                      exemple
              |                           |
             www                         www        ->  www.exemple.test.
```

| Partie de `www.exemple.test.` | Nom |
|---|---|
| Le point final | La racine, presque toujours sous-entendue |
| `test` | Domaine de premier niveau (**TLD**, *Top-Level Domain*) |
| `exemple` | Domaine, à l'intérieur de `test` |
| `www` | Nom à l'intérieur de `exemple.test` |

| Règle ([RFC 1035](https://www.rfc-editor.org/rfc/rfc1035)) | Limite |
|---|---|
| Un morceau entre deux points (**étiquette**) | 63 octets au plus (un **octet** : 8 bits, ici un caractère) |
| Le nom entier | 255 octets au plus |
| Majuscules et minuscules | Équivalentes |

Une **zone** est la partie de l'arbre qu'une même organisation gère ; elle peut **déléguer** une branche à une autre.

Les noms en `.test` et `example.com` sont réservés aux essais et aux exemples ([RFC 6761](https://www.rfc-editor.org/rfc/rfc6761)).

## Résolveur, racine, serveurs faisant autorité

Aucun serveur ne connaît tous les noms : chacun sait à qui renvoyer.

| Acteur | Rôle |
|---|---|
| **Résolveur local** (*stub resolver*) | Le morceau du système qui pose la question et attend la réponse complète |
| **Résolveur récursif** | Fait tout le travail à la place du poste (celui de la box, du fournisseur d'accès ou un service public) et garde les réponses |
| **Serveurs racine** | Connaissent les serveurs de chaque TLD |
| **Serveurs de TLD** | Connaissent les serveurs de chaque domaine |
| **Serveur faisant autorité** | Détient les données de la zone et donne la réponse ([RFC 9499](https://www.rfc-editor.org/rfc/rfc9499), le vocabulaire du DNS) |

```text
poste --(1) www.exemple.test ? --> résolveur récursif
                                     |--(2)--> racine     « voir les serveurs de test »
                                     |--(3)--> test       « voir ceux de exemple.test »
                                     |--(4)--> autorité   « 203.0.113.10 »
poste <--(5) 203.0.113.10 ---------- résolveur (qui retient la réponse)
```

Le poste demande une réponse complète (question **récursive**) ; le résolveur, lui, suit les renvois un par un (questions **itératives**). Les questions passent en général par le port `53` en [UDP ou TCP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) (les deux transports d'Internet).

## Le fichier hosts d'abord

Avant d'interroger le DNS, le système consulte d'ordinaire un fichier local, **hosts**, qui associe à la main des adresses à des noms. Son emplacement, l'ordre des sources sous Linux (`/etc/nsswitch.conf`) et la façon de le modifier sont dans [le fichier hosts](/?c=infrastructure-devops&s=infrastructure&p=environnement-local-php-sql-server#le-fichier-hosts-donner-un-nom-a-127-0-0-1).

| Commande | Ce qu'elle interroge |
|---|---|
| `getent hosts nom` | Les sources du système, dans leur ordre (fichier hosts compris) |
| `dig nom` | Un serveur DNS ; `dig` ne lit pas lui-même le fichier hosts |
| `nslookup nom` | Un serveur DNS ; présent aussi sous Windows |

```bash
# adresse du nom « localhost », telle que les programmes la voient
getent hosts localhost
```

La réponse de `dig` vient donc du serveur interrogé. Exception à connaître : sur un système qui utilise `systemd-resolved` (un service de résolution local), ce serveur local lit lui aussi le fichier hosts par défaut ([manuel](https://man7.org/linux/man-pages/man5/resolved.conf.5.html)).

## dig

[`dig`](https://bind9.readthedocs.io/en/latest/manpages.html) (*Domain Information Groper*) envoie une question DNS et affiche la réponse détaillée. Il faut un accès au réseau.

```bash
# question simple : adresses IPv4 (type A) du nom, réponse seule
# +noall : ne rien afficher ; +answer : sauf la section réponse
dig +noall +answer example.com A

# refaire soi-même le chemin racine -> TLD -> autorité
dig +trace example.com

# interroger un serveur précis (ici celui de la box du fil rouge)
dig @192.168.1.1 www.exemple.test
```

Sortie de la première commande, relevée le 28/12/2026 (les adresses et la durée changent d'une fois à l'autre) :

```text
example.com.        157    IN    A    172.66.147.243
example.com.        157    IN    A    104.20.23.154
```

| Colonne | Exemple | Sens |
|---|---|---|
| Nom | `example.com.` | La question |
| Durée | `157` | Secondes pendant lesquelles la réponse peut être gardée |
| Classe | `IN` | Internet |
| Type | `A` | Une adresse IPv4 ([les types](/?c=reseau&s=services-reseau&p=dns-enregistrements-et-cache)) |
| Valeur | `172.66.147.243` | La réponse |

La deuxième commande montre les étapes : les serveurs racine (`a.root-servers.net.` à `m.root-servers.net.`), puis ceux de `com`, puis ceux du domaine. La troisième suppose une box et un nom qui n'existent pas : c'est une illustration.

| Statut de la réponse | Sens |
|---|---|
| `NOERROR` | La question a été traitée (la réponse peut être vide) |
| `NXDOMAIN` | Ce nom n'existe pas |
| `SERVFAIL` | Le serveur n'a pas réussi à répondre |
| `REFUSED` | Le serveur refuse de répondre |

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Tester avec `dig` un nom écrit dans hosts | La réponse dépend du serveur interrogé, qui peut ignorer ce fichier | Tester avec `getent hosts`, qui suit l'ordre du système |
| Oublier une vieille ligne dans hosts | Elle l'emporte sur le DNS | La commenter avec `#` après l'essai |
| Conclure « Internet est coupé » | L'adresse répond mais pas le nom : la panne est le DNS | Comparer un accès par adresse et par nom |
| Croire qu'un nom désigne une seule machine | Plusieurs adresses peuvent être renvoyées | Lire toute la réponse |

## Bonnes pratiques

- Utiliser dans les exemples les noms réservés (`.test`, `example.com`).
- Noter le serveur interrogé : deux résolveurs peuvent répondre différemment.
- Lire le statut avant la réponse.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Rôle | Traduire un nom en adresse |
| Structure | Un arbre lu de droite à gauche, découpé en zones |
| Chemin | Racine, TLD, serveur faisant autorité, suivis par le résolveur récursif |
| Priorité locale | Le fichier hosts passe en général avant le DNS |
| Outils | `getent`, `dig`, `nslookup` |
