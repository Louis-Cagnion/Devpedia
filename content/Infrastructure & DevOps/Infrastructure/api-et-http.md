---
order: 1
---

# Les échanges de données : API et HTTP

Deux programmes qui tournent sur des machines différentes (un téléphone et un serveur distant, par exemple) ne partagent ni mémoire ni fichiers : pour échanger une information, ils doivent envoyer des messages sur un réseau, selon des règles communes que les deux comprennent. **HTTP** (*HyperText Transfer Protocol*) est l'ensemble de règles le plus utilisé pour ces échanges.

> **Analogie :** commander dans un restaurant. Le client (la salle) envoie une commande précise à la cuisine ; la cuisine répond avec un plat, ou avec un message si la commande ne peut pas être honorée ("rupture de stock"). Aucune des deux parties n'a besoin de savoir comment l'autre fonctionne en interne, seulement comment formuler la commande et lire la réponse.

## Client et serveur : qui demande, qui répond

```text
Client (navigateur, application, script...)          Serveur (machine distante)

        ------------- requete ------------->
        <------------ reponse --------------
```

Le **client** est celui qui initie l'échange (une requête) ; le **serveur** est celui qui la reçoit et y répond. Un même programme peut être client dans un échange et serveur dans un autre.

## Une requête : une méthode, une adresse, parfois des données

Chaque requête HTTP précise une **méthode** (ce qu'on veut faire) et une adresse (la ressource concernée) :

| Méthode | Rôle | Exemple |
|---|---|---|
| `GET` | Récupérer une information, sans la modifier | Charger une page web, lire la liste des produits d'une boutique |
| `POST` | Envoyer une nouvelle donnée, généralement pour la créer | Envoyer un formulaire, créer un compte utilisateur |
| `PUT` | Remplacer une donnée existante | Mettre à jour les informations d'un profil |
| `DELETE` | Supprimer une donnée | Supprimer un message |

> **Piège :** utiliser `GET` pour une action qui modifie une donnée (par exemple, supprimer un élément via une simple adresse cliquable). Un `GET` est censé pouvoir être répété sans conséquence (recharger une page ne devrait rien changer) ; de nombreux outils (aspirateurs de site, prévisualisations de liens) déclenchent des `GET` automatiquement, sans intention de l'utilisateur.
>
> **Bonne pratique :** réserver `GET` à la seule lecture, et utiliser `POST`/`PUT`/`DELETE` pour toute action qui modifie réellement une donnée.

## La réponse : un code de statut, parfois des données

Le serveur répond toujours avec un **code de statut** (un nombre qui indique si la requête a réussi, et sinon pourquoi) :

| Code | Catégorie | Exemple |
|---|---|---|
| `200` | Succès | La requête a été traitée correctement |
| `301` / `302` | Redirection | La ressource demandée se trouve à une autre adresse |
| `404` | Erreur côté client | La ressource demandée n'existe pas |
| `500` | Erreur côté serveur | Le serveur a rencontré un problème interne en traitant la requête |

> **Piège :** ignorer le code de statut et supposer qu'une requête a réussi simplement parce qu'une réponse est arrivée. Un serveur en erreur (`500`) renvoie tout de même une réponse, souvent avec un contenu qui ressemble à s'y méprendre à une réponse normale si le code n'est pas vérifié.
>
> **Bonne pratique :** toujours vérifier le code de statut d'une réponse avant d'utiliser son contenu, et prévoir explicitement un traitement pour les cas d'erreur plutôt que de ne coder que le chemin de succès.

## Une API : un serveur pensé pour un programme, pas pour un humain

Une **API** (*Application Programming Interface*) désigne, dans ce contexte, un serveur qui répond avec des données structurées destinées à être lues par un programme, plutôt qu'avec une page web destinée à être affichée dans un navigateur (voir le format le plus courant pour ces données, [JSON](/?c=infrastructure&p=json)) :

```text
Requete :  GET https://api.exemple.com/meteo?ville=Lyon

Reponse (statut 200) :
{
  "ville": "Lyon",
  "temperature": 18,
  "conditions": "nuageux"
}
```

Un programme peut alors lire directement `temperature` ou `conditions`, sans avoir à extraire ces informations d'une page web conçue pour l'affichage.

> **Piège :** confondre "le serveur ne répond pas" (délai dépassé, réseau coupé) et "le serveur répond avec une erreur" (code `4xx`/`5xx`) ; les deux nécessitent un traitement différent, mais ressemblent à un échec similaire du point de vue de l'appelant si les deux cas ne sont pas distingués explicitement dans le code.
>
> **Bonne pratique :** distinguer explicitement, dans le code qui appelle une API, l'absence de réponse (timeout) du refus explicite de la requête (code d'erreur) ; les deux appellent des réactions différentes (réessayer, ou corriger la requête).

## Le même contrat qu'une API en C

Une API n'est pas réservée au web. Une **bibliothèque** (un ensemble de fonctions déjà écrites, réutilisables par d'autres programmes) a elle aussi une API : ce que l'on peut appeler, et comment. Une **fonction** est un morceau de programme que l'on appelle par son nom, avec des valeurs d'entrée (les arguments), et qui rend un résultat.

Le contrat est le même des deux côtés, seul le canal change. Ici une fonction `triple`, qui multiplie un nombre par 3 :

| Contrat | [API en C](/?c=langages&s=c&p=api-abi-et-lecture-d-un-binaire) | API web |
|---|---|---|
| Canal | appel de fonction, dans le même programme en cours d'exécution | requête HTTP, à travers le réseau |
| Nom | `triple` | le chemin `/triple` |
| Argument | `triple(14)` | `GET /triple?n=14` |
| Résultat | la valeur `42` | `{"resultat": 42}` en JSON, statut `200` |
| Cas d'erreur | une valeur ou un signal convenu | statut `400` (requête mal formée), avec un message |

Ce qui suit le `?` dans l'adresse est un **paramètre** : un nom et une valeur (`n=14`).

Voici ce serveur en Python, avec son module [`http.server`](https://docs.python.org/3/library/http.server.html), dans un fichier `serveur.py` :

```python
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs, urlparse


def triple(n):
    """La fonction que l'API met à disposition."""
    return 3 * n


class Api(BaseHTTPRequestHandler):
    def do_GET(self):                                # appelée à chaque requête GET
        adresse = urlparse(self.path)                # sépare le chemin des paramètres
        n = parse_qs(adresse.query).get("n", [""])[0]
        if adresse.path != "/triple":
            self.repondre(404, {"erreur": "chemin inconnu"})
        elif not n.isdecimal():
            self.repondre(400, {"erreur": "n doit être un nombre entier positif"})
        else:
            self.repondre(200, {"resultat": triple(int(n))})

    def repondre(self, statut, donnees):
        self.send_response(statut)                   # le code de statut
        self.send_header("Content-Type", "application/json")   # le format du corps
        self.end_headers()                           # fin des en-têtes
        texte = json.dumps(donnees, ensure_ascii=False) + "\n"
        self.wfile.write(texte.encode())             # le corps de la réponse


# écoute cette machine seulement, sur le port 8000
HTTPServer(("127.0.0.1", 8000), Api).serve_forever()
```

Un **en-tête** est une ligne d'information placée avant le contenu de la réponse (le **corps**). On lance `python3 serveur.py`, puis, dans un second terminal, on interroge le serveur avec [`curl`](https://curl.se), un outil qui envoie des requêtes depuis la ligne de commande :

```bash
curl -i 'http://127.0.0.1:8000/triple?n=14'   # -i : affiche aussi statut et en-têtes
curl -i 'http://127.0.0.1:8000/triple'        # sans paramètre : statut 400
```

La première réponse est la suivante (les lignes `Server` et `Date` varient) :

```text
HTTP/1.0 200 OK
Server: BaseHTTP/0.6 Python/3.12.3
Date: Mon, 28 Dec 2026 08:49:20 GMT
Content-Type: application/json

{"resultat": 42}
```

### Où lire le contrat

| API | Documentation |
|---|---|
| Fonction C, par exemple `atoi` | la page de manuel `man 3 atoi` et le [fichier d'en-tête](/?c=langages&s=c&p=headers) `.h` |
| API web | le site de son fournisseur, un fichier [OpenAPI](/?c=ia&s=nlp-llm&p=openapi) (description lisible par un programme), parfois l'adresse racine de l'API |

### Deux API l'une sur l'autre

[libcurl](https://curl.se/libcurl/) est la bibliothèque C sur laquelle repose `curl`. Un programme C appelle son API (`curl_easy_init`, `curl_easy_setopt`, `curl_easy_perform`), et libcurl appelle à son tour l'API web du serveur. Voici `client.c` :

```c
#include <curl/curl.h>   /* l'API C de libcurl */
#include <stdio.h>       /* pour printf */

int main(void)
{
    CURL *requete = curl_easy_init();                 /* prépare une requête */
    long statut = 0;

    if (requete == NULL)                              /* préparation impossible */
        return 1;
    curl_easy_setopt(requete, CURLOPT_URL, "http://127.0.0.1:8000/triple?n=14");
    CURLcode resultat = curl_easy_perform(requete);   /* envoie ; affiche le corps */
    if (resultat == CURLE_OK)                         /* une réponse est arrivée */
    {
        curl_easy_getinfo(requete, CURLINFO_RESPONSE_CODE, &statut);
        printf("statut HTTP : %ld\n", statut);
    }
    else                                              /* aucune réponse */
        printf("pas de réponse : %s\n", curl_easy_strerror(resultat));
    curl_easy_cleanup(requete);                       /* libère la requête */
    return resultat == CURLE_OK ? 0 : 1;
}
```

La compilation demande les fichiers de développement de libcurl (paquet `libcurl4-openssl-dev` sous Ubuntu). L'option `-lcurl` relie le programme à la [bibliothèque partagée](/?c=langages&s=c&p=bibliotheques) `libcurl.so`.

```bash
gcc -Wall -Wextra client.c -o client -lcurl   # compile et relie à libcurl
./client                                      # le serveur doit tourner
```

```text
{"resultat": 42}
statut HTTP : 200
```

Serveur arrêté, le même programme affiche `pas de réponse : Couldn't connect to server`.

### Casser le contrat

Si le serveur renomme le champ `resultat` en `valeur`, il répond toujours `200`, mais un client qui lit `resultat` échoue : en Python, avec `KeyError: 'resultat'`. C'est l'équivalent web d'une rupture d'[ABI](/?c=langages&s=c&p=bibliotheques#api-et-abi-ce-qui-peut-casser-a-la-mise-a-jour) (le contrat entre programmes déjà compilés) : ceux qui dépendaient de l'ancienne forme ne fonctionnent plus. La protection d'une API web contre les abus est traitée dans [la sécurité des API](/?c=securite&s=cybersecurite&p=securite-api-web).

## Router une requête vers la bonne règle : la correspondance de préfixe le plus long

Un serveur web configure souvent plusieurs règles selon le chemin de la requête (`/`, `/api`, `/uploads`...) pour une même adresse. Pour choisir laquelle s'applique à une requête donnée, le serveur compare son chemin au début de chaque règle configurée, et retient celle dont le préfixe correspondant est le **plus long** :

```text
Regles configurees : "/", "/uploads", "/uploads/images"
Requete : "/uploads/images/photo.png"

Toutes les regles correspondent en debut de chemin ("/" correspond a tout),
mais "/uploads/images" est la plus longue -> c'est elle qui s'applique.
```

Cette **correspondance de préfixe le plus long** (*longest prefix match*) est le même principe algorithmique qu'une [table de routage IP](/?c=reseau&s=ip-et-trajet-des-paquets&p=fondamentaux-reseau) choisissant la route la plus spécifique parmi plusieurs qui correspondent à une même adresse : ici appliqué à des chemins d'URL plutôt qu'à des sous-réseaux.

> **Bonne pratique :** trier ou comparer les règles par longueur de préfixe (ou une structure dédiée comme un *trie*) plutôt que de s'arrêter à la première règle qui correspond dans l'ordre où elle a été déclarée : l'ordre de déclaration ne devrait jamais influencer quelle règle s'applique.

## Ce qu'il faut retenir

| | |
|---|---|
| **À retenir** | HTTP est le protocole le plus courant pour échanger des données entre un client et un serveur. Une requête précise une méthode (`GET`/`POST`/`PUT`/`DELETE`) ; une réponse porte toujours un code de statut. Une API est un serveur pensé pour être utilisé par un programme plutôt qu'un humain ; comme celle d'une bibliothèque C, c'est un contrat (nom, arguments, résultat, erreurs). |
| **Outils utilisables** | Un navigateur (pour un `GET` simple), ou un outil dédié ([`curl`](https://curl.se), [Postman](https://www.postman.com), une bibliothèque HTTP dans le langage de son choix) pour construire une requête complète. La correspondance de préfixe le plus long pour router une requête vers la bonne règle configurée. |
| **Pièges à éviter** | Utiliser `GET` pour une action qui modifie une donnée. Ignorer le code de statut d'une réponse. Confondre une absence de réponse et une réponse d'erreur explicite. Renommer un champ d'une réponse sans prévenir les clients. |
| **Bonnes pratiques** | Réserver `GET` à la lecture seule. Vérifier systématiquement le code de statut avant d'utiliser le contenu d'une réponse. Traiter explicitement les cas d'erreur, pas seulement le cas de succès. |
