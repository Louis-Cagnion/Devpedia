---
order: 8
---

# Le serveur local : tester une page web sans la mettre en ligne

Ouvrir un fichier `index.html` directement dans le navigateur (double-clic, ou une adresse qui commence par `file://`) fonctionne pour une page très simple. Dès qu'elle charge d'autres fichiers (`fetch`, modules JavaScript, certaines polices), le navigateur bloque silencieusement ces chargements : il manque un **serveur local**, un programme qui sert les fichiers du projet comme le ferait un vrai site en ligne, mais depuis sa propre machine.

## Pourquoi `file://` ne suffit pas

Un navigateur applique des règles de sécurité différentes selon que la page vient d'une adresse `http://`/`https://` (un vrai serveur) ou de `file://` (un fichier local). Plusieurs fonctionnalités courantes sont bridées ou désactivées en `file://` :

| Besoin de la page | En `file://` | Avec un serveur local |
|---|---|---|
| Charger un autre fichier avec `fetch` | Bloqué (erreur CORS) | Fonctionne |
| Charger un module JavaScript (`<script type="module">`) | Bloqué dans la plupart des navigateurs | Fonctionne |
| Recharger la page à chaque modification (live reload) | Impossible | Possible (selon l'outil) |

> **Piège :** voir une erreur `CORS` ou `Failed to fetch` dans la console et chercher le problème dans son propre code. La cause la plus fréquente est simplement l'absence de serveur local : la page est ouverte en `file://`.
>
> **Bonne pratique :** dès qu'une page charge un autre fichier (JSON, module JS...), la tester depuis un serveur local plutôt que directement en double-cliquant dessus.

## Serveur local, serveur de production : même rôle, portée différente

Un serveur local répond aux mêmes types de requêtes qu'un serveur de production (voir [API et HTTP](/?c=infrastructure-devops&s=infrastructure&p=api-et-http) pour le détail du dialogue requête/réponse) : recevoir une adresse, renvoyer le fichier demandé. La différence tient à qui peut y accéder.

```text
Serveur local (localhost)          Serveur de production
      │                                    │
Répond uniquement à cette          Répond à n'importe qui sur
machine (127.0.0.1)                Internet, avec un vrai domaine
      │                                    │
Sert de brouillon pendant   →      Reçoit le résultat fini,
le développement                   une fois prêt
```

> **Piège :** croire qu'un site "tourne" une fois lancé en local, et négliger l'étape de déploiement. `localhost` n'est joignable que depuis la machine qui l'exécute : personne d'autre n'y a accès tant que le site n'est pas déployé sur un vrai serveur.

## Lancer un serveur local

Plusieurs outils rendent le même service ; le choix dépend surtout de ce qui est déjà installé.

| Outil | Commande | Prérequis |
|---|---|---|
| Python (déjà présent sur macOS/Linux) | `python3 -m http.server 8000` | Python installé |
| Node.js | `npx serve` | Node.js installé |
| PHP | `php -S localhost:8000` | PHP installé |
| Live Server (extension VS Code) | Clic droit sur `index.html` → "Open with Live Server" | VS Code |

Une fois lancé, le terminal affiche une adresse (souvent `http://localhost:8000` ou `http://127.0.0.1:5500`) à ouvrir dans le navigateur.

> **Approfondir :** `localhost` et `127.0.0.1` désignent tous les deux "cette machine elle-même" ; le numéro après `:` (le **port**) distingue plusieurs serveurs qui tourneraient en même temps sur la même machine.

## Quelle adresse écoute le serveur

Un serveur **écoute** une adresse de la machine : seules les demandes qui arrivent par elle sont reçues. `127.0.0.1` n'est joignable que depuis la machine elle-même ; `0.0.0.0` désigne toutes ses adresses, donc aussi celles que voient les autres machines du réseau.

`python3 -m http.server`, sans autre précision, écoute **toutes** les adresses. Sur un réseau partagé, on le limite à sa machine :

```bash
python3 -m http.server 8000 --bind 127.0.0.1   # --bind : l'adresse écoutée
```

Dans un [conteneur Docker](/?c=infrastructure-devops&s=docker&p=concepts-de-base) (un programme isolé, avec son propre réseau), c'est l'inverse : un serveur qui n'écoute que `127.0.0.1` ne répond pas sur le port publié vers la machine. Il doit écouter `0.0.0.0`.

## Quel dossier le serveur montre

Une adresse se découpe en quatre morceaux : dans `http://127.0.0.1:8000/pages/a.html`, on lit le **protocole** (`http`, la langue du dialogue), la **machine** (`127.0.0.1`), le **port** (`8000`) et le **chemin** (`/pages/a.html`). Le serveur suit le chemin à partir de son **dossier racine**, celui qu'il a reçu au lancement (à défaut, le dossier courant du terminal).

```bash
python3 -m http.server 8000 --directory pages   # sert le dossier pages
php -S localhost:8000 -t pages                  # même idée avec PHP, option -t
```

| Situation | `python3 -m http.server` | `php -S` avec `-t` |
|---|---|---|
| `/` avec un `index.html` dans le dossier | affiche ce fichier | affiche ce fichier (ou `index.php`) |
| `/` sans fichier d'index | page `Directory listing for /` : la liste des fichiers | `404`, `The requested resource / was not found on this server.` |
| Le dossier donné n'existe pas | démarre, puis répond `404 File not found` | refuse de démarrer : `Directory absent does not exist.` (pour un dossier `absent`) |

`-t` attend un **dossier** : lui donner un fichier arrête PHP au lancement avec `outil.php is not a directory.`.

Le nombre `404` est le [code de statut](/?c=infrastructure-devops&s=infrastructure&p=api-et-http) qui signifie « introuvable ». Une ligne de ce genre est normale dans le terminal du serveur : le navigateur demande de lui-même `/favicon.ico`, la petite icône de l'onglet, même si la page n'en parle pas.

```text
127.0.0.1 - - [28/Dec/2026 09:48:33] "GET /favicon.ico HTTP/1.1" 404 -
```

Ces serveurs sont des outils de développement. La [documentation de Python](https://docs.python.org/3/library/http.server.html) déconseille `http.server` en production, c'est-à-dire pour un site ouvert au public.

## Mémoire de la page ou cache du navigateur

Un jeu écrit en [JavaScript](/?c=langages&s=javascript&p=dom-et-evenements) garde son score et la position de ses personnages dans des variables. Ces variables vivent dans la **mémoire de la page** et disparaissent à chaque rechargement. On peut le constater dans la console du navigateur (l'onglet de ses outils de développement où l'on tape du JavaScript) :

```js
window.test = 42;   // crée une variable dans la page
window.test;        // 42
// recharger la page (F5), puis :
window.test;        // undefined : la variable a disparu avec l'ancienne page
```

| | Mémoire de la page | Cache du navigateur |
|---|---|---|
| Contient | l'état du programme en cours (variables) | des copies de fichiers téléchargés (script, feuille de style) |
| Après un rechargement | vide | peut être conservé |

> **Piège :** appeler « cache » l'état d'un programme en cours. Pour garder un état après un rechargement, il faut l'écrire dans un endroit qui survit : sur un serveur, ou dans le [stockage du navigateur](/?c=langages&s=javascript&p=dom-et-evenements#stockage-persistant-dans-le-navigateur-sessionstorage-et-localstorage).

## Rechargement automatique ou manuel

Certains outils (Live Server) rechargent la page automatiquement à chaque fichier modifié et enregistré ; d'autres (`http.server`, `php -S`) ne le font jamais, il faut recharger soi-même (`F5`).

> **Piège :** un rechargement automatique en plein milieu d'un test qui dépend du temps (une animation, une lecture audio, une connexion en cours) l'interrompt sans prévenir, faussant le test.
>
> **Bonne pratique :** pour un test sensible au temps, préférer un outil sans rechargement automatique (`http.server`, `php -S`) : la page ne bouge que lorsqu'on la recharge soi-même, au moment choisi.

> **Piège :** croire qu'un simple F5, voire un rechargement complet (`Ctrl+Maj+R`, ou `Cmd+Maj+R` sur macOS), vide toujours le **cache** du navigateur (sa copie de certains fichiers, gardée pour éviter de les redemander à chaque fois). Avec `python3 -m http.server` ou `php -S`, qui ne précisent pas combien de temps garder ces copies, il peut resservir une ancienne version d'un fichier chargé par `fetch` ou par un module JS malgré un rechargement complet, voire après avoir "effacé les données du site" depuis le cadenas de la barre d'adresse (qui ne vide pas toujours ce cache-là selon le navigateur).
>
> **Bonne pratique :** le moyen le plus simple et le plus fiable reste de changer le port du serveur local (`python3 -m http.server 8001` au lieu de `8000`) : un port différent est une adresse différente pour le navigateur, donc un cache vide d'office, sans rien à nettoyer. Sinon, vider le cache depuis les réglages du navigateur plutôt que depuis le cadenas (dans Chrome : `chrome://settings/clearBrowserData`, période "Toutes les périodes", case "Images et fichiers en cache").

---

## 📋 Récapitulatif

| | |
|---|---|
| **À retenir** | Un fichier ouvert en `file://` n'a pas accès à `fetch`, aux modules JS, ni au rechargement automatique : un **serveur local** lève ces restrictions en servant les fichiers comme le ferait un vrai serveur. Limité à `127.0.0.1` (`localhost`), il n'est accessible que depuis sa propre machine ; `python3 -m http.server` écoute toutes les adresses tant qu'on ne précise pas `--bind 127.0.0.1`. |
| **Outils utilisables** | `python3 -m http.server`, `npx serve`, `php -S`, l'extension Live Server de VS Code. |
| **Pièges à éviter** | Chercher un bug de code face à une erreur CORS/`Failed to fetch` alors que la page tourne en `file://`. Utiliser un outil à rechargement automatique pour un test sensible au temps (audio, animation) : le rechargement peut l'interrompre en plein milieu. Croire qu'un F5, voire un rechargement complet, vide toujours le cache du navigateur. |
| **Bonnes pratiques** | Toujours tester depuis un serveur local dès que la page charge un autre fichier. Choisir un outil sans rechargement automatique pour un test sensible au temps. Si une modification ne se voit toujours pas, changer le port du serveur local (cache vide d'office) plutôt que de s'acharner à vider le cache existant. |
