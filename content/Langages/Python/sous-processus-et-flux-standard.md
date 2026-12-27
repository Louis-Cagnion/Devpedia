---
order: 17
---

# Sous-processus et redirection des flux standard

Un programme Python peut lancer un AUTRE programme (module `subprocess`) et changer la destination de son propre affichage (`sys.stdout`/`sys.stderr`). Un **[processus](/?c=langages&s=bash&p=gestion-des-processus)** est un programme en cours d'exécution ; celui qu'un processus lance est son **sous-processus**, ou **enfant**, et lui-même en est le **parent**.

Chaque processus dispose de trois **flux standard**, des canaux par où le texte entre et sort :

| Flux | Nom en Python | Rôle | Par défaut |
|---|---|---|---|
| Entrée standard | `sys.stdin` | Ce que le programme lit | Le clavier |
| Sortie standard | `sys.stdout` | Ce que le programme affiche (`print`) | L'écran |
| Sortie d'erreur | `sys.stderr` | Les messages d'erreur | L'écran |

## Lancer un programme externe : `subprocess`

[`subprocess.run()`](https://docs.python.org/3/library/subprocess.html) lance un programme et attend sa fin : l'appel est **bloquant**. L'exemple utilise `ls -la`, la commande Linux et macOS qui liste un dossier.

```python
import subprocess  # le module qui lance d'autres programmes

# capture_output : récupère l'affichage ; text : le donne en texte, non en octets
resultat = subprocess.run(["ls", "-la"], capture_output=True, text=True)  # BLOQUANT
print(resultat.returncode)  # code de sortie : 0 = succès, autre valeur = échec
print(resultat.stdout)      # ce que le programme a affiché
```

`subprocess.Popen()` lance le programme et rend la main immédiatement (**non bloquant**) :

```python
import subprocess  # le module qui lance d'autres programmes

processus = subprocess.Popen(["ls", "-la"])  # démarre sans attendre
# ... faire autre chose pendant que "processus" s'exécute ...
processus.poll()  # None si toujours en cours, sinon le code de sortie
processus.wait()  # attend la fin
```

| Fonction | Attend la fin ? | Usage |
|---|---|---|
| `subprocess.run()` | Oui | Le cas courant : un programme, puis la suite |
| `subprocess.Popen()` | Non | Lancer PLUSIEURS programmes sans attendre chacun |

> **Piège :** un enfant terminé dont le parent n'a pas lu le code de sortie reste un **zombie** : il ne tourne plus, mais son entrée reste dans la liste des [processus](/?c=langages&s=c&p=processus) du système tant que le parent vit. Appeler `.wait()` (ou `.poll()` après la fin) le libère.

### La liste : un élément par mot

Quand on passe une liste, chaque élément devient un mot reçu par le programme lancé. Un script Python les retrouve dans son [`sys.argv`](/?c=langages&s=python&p=cli-avec-argparse), sans le nom de l'interpréteur (`python3`).

```python
# serveur.py
import sys  # donne accès aux mots reçus

print(sys.argv)  # affiche la liste des mots reçus
```

Un drapeau (`--port`) et sa valeur sont deux mots, donc deux éléments :

```python
import subprocess  # le module qui lance d'autres programmes

# affiche : ['serveur.py', '--port', '8001']
subprocess.run(["python3", "serveur.py", "--port", "8001"])
# affiche : ['serveur.py', '--port 8001'] (un seul mot, espace comprise)
subprocess.run(["python3", "serveur.py", "--port 8001"])
# str() convertit un nombre en texte
subprocess.run(["python3", "serveur.py", "--port", str(8002)])
```

| Ce qu'on met dans la liste | Effet |
|---|---|
| `"--port", "8001"` | Deux mots : correct |
| `"--port 8001"` | Un seul mot : un script qui utilise `argparse` avec `--port` répond `unrecognized arguments: --port 8001` |
| `8001` (un nombre) | `TypeError: expected str, bytes or os.PathLike object, not int` |

Pour donner une valeur différente à chaque enfant, on écrit une liste par enfant (8001 pour l'un, 8002 pour l'autre).

### La chaîne de commande et `shell=True`

Un **[shell](/?c=langages&s=bash&p=architecture-dun-shell)** est le programme qui interprète les commandes tapées dans un terminal. Avec `shell=True`, `subprocess` confie une chaîne à un shell (sous Linux, `/bin/sh`), et c'est le shell, pas Python, qui la découpe en mots.

```python
import subprocess  # le module qui lance d'autres programmes

# le shell découpe : ['serveur.py', '--port', '8001']
subprocess.run("python3 serveur.py --port 8001", shell=True)
# sans shell=True, la chaîne ENTIÈRE est cherchée comme un nom de programme :
# FileNotFoundError
subprocess.run("python3 serveur.py --port 8001")
```

Un nom de fichier qui contient une espace montre la différence :

```python
import subprocess  # le module qui lance d'autres programmes

# le shell coupe en deux : python3 ne trouve pas le fichier "mon"
subprocess.run("python3 mon serveur.py", shell=True)
# la liste garde le nom entier : le fichier "mon serveur.py" est lancé
subprocess.run(["python3", "mon serveur.py"])
```

| Forme | Avantage | Inconvénient |
|---|---|---|
| Liste | Chaque valeur reste un seul mot | Plus longue à écrire |
| Chaîne avec `shell=True` | Courte ; [tubes et redirections](/?c=langages&s=bash&p=redirections-et-pipes) du shell | Découpage par le shell, injection possible |

Un **tube** (`|`) envoie la sortie d'un programme vers l'entrée d'un autre ; une **redirection** (`>`) l'envoie vers un fichier. L'**[injection de commande](/?c=securite&s=cybersecurite&p=injections-au-dela-du-sql)** survient quand une valeur venue de l'extérieur, placée dans la chaîne, est exécutée comme une commande : avec `"echo " + valeur` et la valeur `a; echo INJECTE`, le shell lance deux commandes.

## `sys.executable` : le chemin de l'interpréteur en cours

`sys.executable` contient le chemin complet de l'**interpréteur**, le programme qui exécute le code Python en cours.

```python
import subprocess  # le module qui lance d'autres programmes
import sys         # donne sys.executable

print(sys.executable)  # ex. /usr/bin/python3 ou C:\...\python.exe
# relance un script avec le MÊME interpréteur ("autre_script.py" : votre fichier)
subprocess.run([sys.executable, "autre_script.py"])
```

> **Bonne pratique :** utiliser `sys.executable` plutôt que `"python"` écrit en dur : ce nom peut désigner une autre installation (mauvaise version, mauvais [environnement virtuel](/?c=langages&s=python&p=modules-et-environnements)) selon la machine.

## Rediriger `sys.stdout`/`sys.stderr` : le motif « Tee »

**Tee** désigne ici la duplication d'un flux vers deux destinations, comme la commande Unix [`tee`](/?c=langages&s=bash&p=redirections-et-pipes) (ou [son équivalent PowerShell](/?c=langages&s=powershell&p=redirections-et-pipes)). En Python, on remplace `sys.stderr` par un objet d'une [classe](/?c=langages&s=python&p=poo) qui écrit à deux endroits.

```python
import sys  # donne sys.stderr

class FluxDouble:  # duplique chaque écriture vers deux destinations
    def __init__(self, original, fichier_log):  # appelée à la création de l'objet
        self.original = original        # le flux de départ (l'écran)
        self.fichier_log = fichier_log  # le fichier journal

    def write(self, texte):  # appelée par print pour écrire
        self.original.write(texte)     # écrit toujours à l'écran
        self.fichier_log.write(texte)  # ET dans le fichier

    def flush(self):  # vide les tampons (le texte en attente d'écriture)
        self.original.flush()
        self.fichier_log.flush()

# ouvre le journal en ajout ("a") ; with le referme à la fin du bloc
with open("execution.log", "a", encoding="utf-8") as log:
    flux_double = FluxDouble(sys.stderr, log)  # construit le double
    sys.stderr = flux_double  # remplace le flux d'erreur
    try:  # finally s'exécute même si le bloc échoue
        print("Erreur", file=sys.stderr)  # à l'écran ET dans execution.log
    finally:
        sys.stderr = flux_double.original  # restaure le flux d'origine
```

`sys.stdout`/`sys.stderr` sont de simples objets, remplaçables : un objet qui propose `.write()` et `.flush()` intercepte tous les `print(..., file=sys.stderr)` du programme (et `print()` seul pour `sys.stdout`).

> **Piège :** le remplacement vaut pour TOUT le programme, code de bibliothèques comprises. Restaurer l'objet d'origine évite qu'il persiste, par exemple quand le fichier est importé par un autre.
>
> **Piège :** un sous-processus n'utilise pas cet objet Python : ce qu'il affiche n'arrive pas dans le journal. Et `subprocess.run(..., stderr=sys.stderr)` échoue avec `AttributeError`, car `FluxDouble` n'a pas la méthode `fileno()` qui donne le numéro du flux au système. Pour journaliser un enfant, capturer sa sortie (`capture_output=True`) puis l'écrire.

## Lancer plusieurs programmes en parallèle, avec un budget de temps

Pour chronométrer un programme externe sur de nombreux cas (un banc de mesure), deux besoins reviennent : **arrêter** un cas qui dépasse son budget, et en **lancer plusieurs à la fois**. Un **thread** est un fil d'exécution à l'intérieur d'un programme : plusieurs threads avancent en même temps.

| Besoin | Outil |
|---|---|
| Arrêter un programme trop long | `subprocess.run(..., timeout=secondes)` : au-delà, le programme est tué et l'exception `subprocess.TimeoutExpired` est levée |
| Lancer plusieurs programmes en même temps | [`concurrent.futures.ThreadPoolExecutor`](https://docs.python.org/3/library/concurrent.futures.html) : un groupe de threads qui exécutent chacun une fonction |
| Chronométrer | `time.perf_counter()`, une horloge qui ne recule jamais |

Des **threads** suffisent ici, alors que Python n'exécute qu'un thread de code Python à la fois (le [GIL](https://docs.python.org/3/glossary.html#term-global-interpreter-lock), verrou global de l'interpréteur) : pendant que le programme externe tourne, le thread ne fait qu'attendre, et l'attente n'occupe pas le GIL. Pour un calcul fait en Python lui-même, il faudrait des processus (voir [Le parallélisme](/?c=qualite-performance-et-outils&s=performance&p=parallelisme)).

```python
import subprocess  # lance les programmes
import time        # chronomètre
from concurrent.futures import ThreadPoolExecutor  # le groupe de threads

def lancer(duree):
    """Lance `sleep duree` avec un budget de 1 s ; renvoie (durée, temps réel, statut)."""
    debut = time.perf_counter()  # heure de départ
    try:  # tente le lancement
        # sleep attend `duree` secondes ; check=True : exception si le code n'est pas 0
        subprocess.run(["sleep", str(duree)], timeout=1, check=True)
        statut = "OK"
    except subprocess.TimeoutExpired:  # budget dépassé
        statut = "TROP LONG"  # sleep a été tué au bout d'une seconde
    return duree, time.perf_counter() - debut, statut

debut = time.perf_counter()  # départ de l'ensemble
with ThreadPoolExecutor(max_workers=4) as pool:  # 4 threads au plus
    # map appelle lancer une fois par valeur de la liste
    for duree, temps, statut in pool.map(lancer, [0.5, 2, 0.2, 0.8]):
        print(f"sleep {duree} : {temps:.1f} s {statut}")  # .1f : une décimale
print(f"total : {time.perf_counter() - debut:.1f} s")  # durée totale
```

Sortie mesurée : les quatre commandes tournent en même temps, le total vaut 1,0 s, et `pool.map` rend les résultats **dans l'ordre des entrées**, quel que soit l'ordre dans lequel les commandes finissent :

```
sleep 0.5 : 0.5 s OK
sleep 2 : 1.0 s TROP LONG
sleep 0.2 : 0.2 s OK
sleep 0.8 : 0.8 s OK
total : 1.0 s
```

> **Piège :** en cas de dépassement, `subprocess.run` ne tue que le programme lancé, **pas les processus que ce programme a lui-même créés**. Pour un programme qui lance des sous-processus, il faut les regrouper (`start_new_session=True` avec `subprocess.Popen`) et tuer tout le groupe (`os.killpg`). Côté C, voir [les processus orphelins](/?c=langages&s=c&p=processus#quand-le-parent-meurt-avant-ses-enfants-les-processus-orphelins).

## Les pièges

| Piège | Conséquence | À faire |
|---|---|---|
| `Popen()` jamais attendu | Un enfant terminé reste zombie tant que le parent vit | Appeler `.wait()` |
| Drapeau et valeur dans un même élément | Le programme reçoit un seul mot | Un élément par mot |
| Nombre dans la liste | `TypeError` | `str()` |
| Chaîne de commande sans `shell=True` | `FileNotFoundError` | Passer une liste |
| `shell=True` avec une valeur extérieure | Injection de commande ; espaces qui coupent les noms | Passer une liste |
| `sys.stderr` remplacé sans le restaurer | Tout le code exécuté ensuite est affecté | Restaurer avec `try`/`finally` |
| Tee et sous-processus | L'affichage de l'enfant manque au journal | Capturer puis écrire |
| `timeout` sur un programme qui en lance d'autres | Les petits-enfants survivent | Grouper puis `os.killpg` |

## Bonnes pratiques

- Passer les commandes sous forme de liste.
- Utiliser `sys.executable` plutôt que `"python"` pour relancer un script.
- Restaurer `sys.stdout`/`sys.stderr` après un Tee.
- Donner un `timeout` à un programme qui risque de ne pas finir.

## Ce qu'il faut retenir

| Notion | À retenir |
|---|---|
| `subprocess.run()` | Lance et attend ; `.returncode`, `.stdout` |
| `subprocess.Popen()` | Lance sans attendre ; `.poll()`, `.wait()` |
| Liste ou chaîne | Liste : un élément par mot ; chaîne : découpée par le shell avec `shell=True` |
| `sys.executable` | Chemin de l'interpréteur en cours |
| Motif Tee | Un objet `write()`/`flush()` assigné à `sys.stdout`/`sys.stderr` |
| Budget et parallélisme | `timeout`, `subprocess.TimeoutExpired`, `ThreadPoolExecutor` |
