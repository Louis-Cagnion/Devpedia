---
order: 4
---

# Synchroniser l'heure avec NTP

Une horloge d'ordinateur dérive : elle avance ou retarde peu à peu. **NTP** (*Network Time Protocol*, protocole d'heure réseau, [RFC 5905](https://www.rfc-editor.org/rfc/rfc5905), un document de référence d'Internet) la règle en interrogeant un serveur de temps par le réseau. Les échanges passent par [UDP](/?c=reseau&s=transport-et-programmation-reseau&p=transport-et-programmation-reseau) (un transport sans connexion), [port](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) (numéro de programme) `123`.

## Pourquoi

| Sans heure juste | Conséquence |
|---|---|
| Certificats (fiches d'identité des sites, valables entre deux dates) | Un site sûr est refusé comme « pas encore valide » ou « expiré » |
| Journaux (fichiers où les programmes notent les événements) | Impossible de remettre dans l'ordre les événements de deux machines |
| Jetons d'accès qui expirent ([jetons](/?c=securite&s=sessions-et-tokens&p=jwt-et-tokens)) | Refusés trop tôt ou acceptés trop tard |
| Comparaison de dates de fichiers | Un fichier récent paraît ancien |

NTP transporte le temps universel (**UTC**, *Coordinated Universal Time*). Le fuseau horaire est un réglage d'affichage de la machine : il ne change pas l'heure échangée.

## Strates

La **strate** (*stratum*) dit à combien de relais une horloge se trouve de la source de référence (horloge atomique, récepteur GPS, c'est-à-dire de positionnement par satellite).

```text
source de référence (strate 0, matériel)
        |
   serveur de strate 1  (relié directement à la source)
        |
   serveur de strate 2  (se règle sur la strate 1)
        |
      poste             (strate 3)
```

| Strate dans un message | Sens |
|---|---|
| 0 | Non précisée ou invalide |
| 1 | Serveur primaire, relié à une source de référence |
| 2 à 15 | Serveur secondaire, réglé par NTP |
| 16 | Non synchronisé |

Un numéro plus petit est plus proche de la source, sans garantir une meilleure précision : le trajet réseau compte aussi.

## Calcul du décalage

Demander « quelle heure est-il ? » ne suffit pas : la réponse met du temps à arriver. NTP note **quatre instants**.

```text
client   t1 |\                            /| t4
            | \  demande                 / |
            |  \                        /  |  réponse
serveur     |   t2 ------ traite ---- t3   |
```

| Instant | Noté par | Moment |
|---|---|---|
| `t1` | Client | Départ de la demande |
| `t2` | Serveur | Arrivée de la demande |
| `t3` | Serveur | Départ de la réponse |
| `t4` | Client | Arrivée de la réponse |

```text
décalage = ((t2 - t1) + (t3 - t4)) / 2     avance du serveur sur le client
délai    = (t4 - t1) - (t3 - t2)           temps passé sur le réseau, aller et retour
```

Le programme suivant, en [Python](/?c=langages&s=python&p=python) (un langage de programmation), applique ces deux formules à un client qui retarde de 5 secondes.

```python
# heures relevées, en secondes après 12:00:00
t1 = 0.000   # départ de la demande, horloge du client
t2 = 5.010   # arrivée au serveur, horloge du serveur
t3 = 5.011   # départ de la réponse, horloge du serveur
t4 = 0.021   # arrivée de la réponse, horloge du client

decalage = ((t2 - t1) + (t3 - t4)) / 2   # avance du serveur sur le client
delai = (t4 - t1) - (t3 - t2)            # temps passé sur le réseau, aller et retour
print(f"décalage : {decalage:+.3f} s")   # :+.3f : signe et trois décimales
print(f"délai    : {delai:.3f} s")
```

```text
décalage : +5.000 s
délai    : 0.020 s
```

La formule suppose que l'aller et le retour durent autant. S'ils diffèrent, une partie de la différence se retrouve dans le décalage calculé.

Le client corrige ensuite son horloge : par un saut pour un grand écart, en l'accélérant ou la ralentissant doucement pour un petit.

## Vérifier

Plusieurs programmes remplissent ce rôle sous Linux. `systemd-timesyncd` est celui que fournit `systemd` (le gestionnaire de services de nombreuses distributions) ; il applique **SNTP**, la forme simplifiée de NTP ([son manuel](https://man7.org/linux/man-pages/man8/systemd-timesyncd.service.8.html)).

```bash
# l'horloge est-elle réglée par le réseau ? (-p : ne montrer que ces propriétés)
timedatectl show -p NTP -p NTPSynchronized

# détail du dernier échange avec le serveur de temps
timedatectl timesync-status
```

Sortie de la première commande :

```text
NTP=yes
NTPSynchronized=yes
```

| Ligne de la sortie | Sens |
|---|---|
| `NTP=yes` | La synchronisation est activée |
| `NTPSynchronized=yes` | L'horloge a été réglée |

La seconde commande affiche notamment ces champs :

| Champ | Sens |
|---|---|
| `Server` | Le serveur interrogé |
| `Stratum` | Sa strate |
| `Offset` | Le décalage mesuré |
| `Delay` | Le temps d'aller et retour |
| `Jitter` | La variation d'une mesure à l'autre (la **gigue**) |

Activer la synchronisation (`timedatectl set-ntp true`) demande en général les droits d'administrateur : **non rejoué**. Une box ou un serveur DHCP peut aussi indiquer les serveurs de temps à utiliser ([DHCP](/?c=reseau&s=services-reseau&p=dhcp), option 42).

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Corriger l'heure à la main | La dérive recommence | Activer la synchronisation |
| Confondre heure fausse et fuseau faux | L'UTC peut être juste avec un affichage décalé | Vérifier les deux séparément |
| Bloquer l'UDP 123 sortant | La machine ne peut plus se régler | Autoriser vers les serveurs choisis |
| Faire confiance à une réponse NTP classique | Elle n'est pas authentifiée par défaut | Utiliser **NTS** (*Network Time Security*, [RFC 8915](https://www.rfc-editor.org/rfc/rfc8915)) quand c'est possible |

## Bonnes pratiques

- Synchroniser toutes les machines d'un même système sur les mêmes sources.
- Écrire les journaux en UTC.
- Surveiller `NTPSynchronized` sur les serveurs.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Rôle | Régler une horloge à travers le réseau |
| Strate | Distance à la source de référence |
| Calcul | Quatre instants donnent décalage et délai |
| Hypothèse | Aller et retour de même durée |
| Transport | UDP, port 123 |
