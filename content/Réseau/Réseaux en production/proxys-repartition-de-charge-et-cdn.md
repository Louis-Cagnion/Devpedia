---
order: 3
---

# Proxys, répartition de charge et CDN

Quand les demandes se multiplient, une seule machine ne suffit plus. On place alors des **intermédiaires** entre les clients et les serveurs : des programmes qui reçoivent les demandes et les font suivre. Ce chapitre les situe les uns par rapport aux autres ; les détails sont dans les chapitres liés.

## Direct ou inverse

Un **proxy** (*mandataire*) parle à la place d'un autre. La différence entre ses deux formes est le côté qu'il représente ; [le proxy direct contre le proxy inverse](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit#proxy-direct-contre-proxy-inverse) les détaille avec leurs schémas.

```text
 proxy direct  :  postes ---> [ proxy ] ---> Internet ---> site
 proxy inverse :  clients ---> Internet ---> [ proxy ] ---> serveurs du site
```

| | Proxy direct | Proxy inverse |
|---|---|---|
| Parle au nom | Des clients | Des serveurs |
| Choisi par | L'organisation des postes | L'équipe du site |
| Le client le sait | Oui, il est réglé pour l'utiliser | Non, il croit parler au site |

Une forme de proxy direct est **SOCKS** ([RFC 1928](https://www.rfc-editor.org/rfc/rfc1928)) : le client lui demande d'ouvrir une connexion vers la destination de son choix, et le proxy relaie les octets sans les interpréter. C'est ce que propose [`ssh -D`](/?c=reseau&s=acces-distant-et-transferts&p=tunnel-ssh-et-redirection-de-port#les-trois-formes-de-redirection).

Un proxy coupe la connexion en deux : le serveur voit l'adresse du proxy et non celle du client, sauf s'il la transmet ([ce piège](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit#le-piege-de-l-adresse-vue-derriere-un-proxy)).

## Répartir

Un **répartiteur de charge** (*load balancer*) est le proxy inverse qui choisit, pour chaque demande, l'un de plusieurs serveurs identiques. Les stratégies (à tour de rôle, au moins de connexions) sont expliquées dans [la répartition de charge](/?c=infrastructure-devops&s=conception-a-grande-echelle&p=autoscaling-et-repartition-de-charge#le-repartiteur-de-charge-load-balancer).

```text
                          +--> 10.0.2.11:3000
 client --> répartiteur --+
            10.0.1.10     +--> 10.0.2.12:3000
```

Il peut décider à deux niveaux.

| Niveau | Ce qu'il lit | Ce qu'il peut faire | Exemple |
|---|---|---|---|
| **Transport** (dit « couche 4 ») | Adresses et [ports](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) | Relayer n'importe quel échange TCP ou UDP | [Module `stream` de nginx](https://nginx.org/en/docs/stream/ngx_stream_proxy_module.html) |
| **Application** (dit « couche 7 ») | La requête [HTTP](/?c=reseau&s=web-et-api-reseau&p=http-requetes-et-reponses) (le protocole du Web) : chemin, en-têtes | Envoyer `/api` à un groupe et `/images` à un autre | [Proxy inverse](/?c=infrastructure-devops&s=serveurs-web&p=proxy-inverse-et-limitation-de-debit#un-exemple-avec-nginx) |

Les numéros de couche sont ceux du [modèle OSI](/?c=reseau&s=bases-et-reseau-local&p=couches-osi-et-tcp-ip), un découpage du réseau en sept niveaux. Une application qui garde en mémoire les données d'un visiteur pose problème dès qu'il change de serveur : voir [les jetons de session](/?c=securite&s=sessions-et-tokens&p=jwt-et-tokens).

## Vérifications de santé

Une **vérification de santé** (*health check*) teste chaque serveur pour ne plus envoyer de demandes à celui qui est en panne.

| Type | Comment la panne est détectée | Exemple |
|---|---|---|
| **Passive** | Les demandes réelles qui échouent | nginx : `max_fails` (1 échec par défaut) sur `fail_timeout` (10 s par défaut) écarte le serveur pour la même durée |
| **Active** | Une demande de test envoyée régulièrement | Selon le logiciel ; dans nginx, réservée à l'offre payante |

Les valeurs de nginx viennent de la documentation du [module `upstream`](https://nginx.org/en/docs/http/ngx_http_upstream_module.html).

Ce programme en montre le principe avec trois « serveurs » sur votre machine (`127.0.0.1`), dont un en panne. Il n'est pas un répartiteur : il affiche seulement le port qui serait choisi. Une [socket](/?c=reseau&s=transport-et-programmation-reseau&p=ports-et-sockets) est la porte par laquelle un programme communique sur le réseau.

```python
import socket                                    # les connexions réseau

# trois serveurs d'application : (adresse, port) ; ici la machine elle-même
serveurs = [("127.0.0.1", 8491), ("127.0.0.1", 8492), ("127.0.0.1", 8493)]


def en_bonne_sante(serveur):
    """
    @brief Teste si une connexion TCP s'ouvre en moins d'une seconde.

    @param serveur couple (adresse, port)

    @returns True si la connexion s'ouvre, False sinon
    """
    try:
        # ouvre la connexion puis la referme aussitôt (bloc with)
        with socket.create_connection(serveur, timeout=1):
            return True
    except OSError:                              # refus, silence, réseau injoignable
        return False


# 8491 et 8493 écoutent (serveurs en marche) ; rien n'écoute sur 8492 (serveur en panne)
ecoutes = [socket.create_server(serveurs[0]), socket.create_server(serveurs[2])]
sains = [s for s in serveurs if en_bonne_sante(s)]
print("sains :", [port for _, port in sains])
for numero in range(1, 5):                       # quatre requêtes à répartir
    # % est le reste de la division : on parcourt les serveurs sains à tour de rôle
    _, port = sains[(numero - 1) % len(sains)]
    print(f"requête {numero} -> port {port}")
ecoutes[0].close()                               # le serveur 8491 tombe à son tour
print("sains :", [port for hote, port in serveurs if en_bonne_sante((hote, port))])
ecoutes[1].close()                               # fin de l'essai
```

```text
sains : [8491, 8493]
requête 1 -> port 8491
requête 2 -> port 8493
requête 3 -> port 8491
requête 4 -> port 8493
sains : [8493]
```

Un port ouvert prouve que le programme accepte des connexions, pas qu'il répond correctement. Une vérification plus fine demande une page dédiée (souvent `/health`) qui contrôle aussi ce dont l'application dépend.

## CDN

Un **CDN** (*Content Delivery Network*, réseau de diffusion de contenu) garde des copies des fichiers dans des serveurs répartis dans le monde, pour les servir près de chaque visiteur. Le principe est détaillé dans [CDN et diffusion adaptative](/?c=infrastructure-devops&s=conception-a-grande-echelle&p=cdn-et-diffusion-adaptative#le-cdn-des-copies-du-contenu-reparties-dans-le-monde-entier).

```text
 visiteur --> nœud CDN proche --(seulement si la copie manque)--> répartiteur --> serveurs
```

| Intermédiaire | Où il se trouve | Ce qu'il apporte |
|---|---|---|
| Proxy inverse | Devant les serveurs du site | Un point d'entrée unique, le chiffrement, un cache |
| Répartiteur de charge | Au même endroit | Le partage des demandes et l'écartement des pannes |
| CDN | Près des visiteurs | Des distances plus courtes et moins de demandes vers l'origine |

Le **serveur d'origine** est celui qui détient la version de référence. La durée de vie d'une copie se règle par les [en-têtes de cache](/?c=infrastructure-devops&s=serveurs-web&p=codes-de-statut-et-en-tetes-de-controle) de la réponse.

## Les pièges

| Piège | Pourquoi | Bonne pratique |
|---|---|---|
| Un seul répartiteur | Sa panne arrête tout | En prévoir au moins deux |
| Vérification de santé trop exigeante | Une dépendance lente fait écarter tous les serveurs à la fois | Tester ce que le serveur peut réparer en étant retiré |
| Mettre en cache une page personnalisée | Un visiteur reçoit la page d'un autre | Ne mettre en cache que les contenus communs |
| Croire que l'origine est cachée derrière un CDN | Si son adresse est connue, on peut la contacter directement | N'accepter à l'origine que les [adresses du CDN](/?c=reseau&s=reseaux-en-production&p=pare-feu-et-segmentation) |

## Bonnes pratiques

- Rendre les serveurs interchangeables, sans donnée de session en mémoire locale.
- Retirer un serveur du répartiteur avant de le mettre à jour, puis le remettre.
- Transmettre l'adresse du client dans un en-tête, et ne le croire que venant du proxy.
- Vérifier régulièrement qu'une panne simulée est bien détectée.

## Ce qu'il faut retenir

| À retenir | Détail |
|---|---|
| Direct ou inverse | Représente les clients, ou les serveurs |
| Répartition | Au niveau transport (ports) ou application (requêtes) |
| Santé | Passive (échecs réels) ou active (tests réguliers) |
| CDN | Des copies près des visiteurs, pour les contenus communs |
