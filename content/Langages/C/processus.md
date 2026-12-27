---
order: 18
---

# La gestion des processus

Un **processus** est une instance d'un programme en cours d'exécution, avec son propre espace mémoire, isolé de celui des autres processus. En C, la bibliothèque standard POSIX (`unistd.h`, `sys/wait.h`) permet de créer de nouveaux processus, de lancer d'autres programmes, et d'attendre leur fin. La norme **POSIX** est présentée dans le chapitre [Écrire un script](/?c=shells&s=bash&p=scripts-et-shebang) de [Bash](/?c=shells&s=bash&p=bash).

> **Note :** `fork()`, `execve()` (utilisé par `execlp()` et les autres fonctions de la famille `exec`) et `wait()`/`waitpid()` sont des **appels système** : voir le chapitre dédié aux appels système et aux descripteurs de fichiers pour ce que ça implique concrètement (passage en espace noyau, gestion des erreurs via `errno`).

## `fork()` : dupliquer le processus courant

`fork()` crée une copie quasi-identique du processus appelant. Après l'appel, **deux** processus existent et continuent tous les deux l'exécution juste après le `fork()` : la seule différence est la valeur renvoyée :

```c
#include <unistd.h>
#include <stdio.h>

int main(void)
{
    pid_t pid = fork();

    if (pid < 0) {
        printf("Erreur : fork a échoué\n");
    } else if (pid == 0) {
        printf("Je suis l'enfant, mon PID est %d\n", getpid());
    } else {
        printf("Je suis le parent, le PID de mon enfant est %d\n", pid);
    }

    return 0;
}
```

| Valeur de retour | Dans quel processus ? | Signification |
|---|---|---|
| `< 0` | Le parent uniquement | Le `fork()` a échoué, aucun enfant créé |
| `0` | L'enfant | Reçoit toujours `0` |
| `> 0` | Le parent | Reçoit le PID (*process ID*) du processus enfant nouvellement créé |

> **Note :** `pid_t` est le type dédié aux identifiants de processus. `getpid()` renvoie le PID du processus courant, `getppid()` celui de son parent.

## Remplacer le programme en cours : la famille `exec`

`fork()` duplique le processus courant, mais ne change pas le programme exécuté. Pour lancer un **autre** programme dans le processus enfant, on utilise une fonction de la famille `exec` (ex. `execve`, `execlp`) : elle remplace entièrement le code du processus courant par celui d'un nouveau programme :

```c
#include <stdio.h>
#include <unistd.h>

int main(void)
{
    pid_t pid = fork();

    if (pid == 0) {
        execlp("ls", "ls", "-l", NULL); // remplace le processus enfant par le programme "ls"
        printf("Cette ligne ne s'exécute jamais si execlp réussit\n");
    }

    return 0;
}
```

> **Note :** si `execlp()` réussit, il ne "revient" jamais : le code du processus enfant est intégralement remplacé, la ligne suivante n'est donc atteinte qu'en cas d'échec de `execlp()` lui-même.

## Attendre la fin d'un enfant : `wait()` / `waitpid()`

Sans synchronisation, le parent continue son exécution indépendamment de l'enfant. `wait()` bloque le parent jusqu'à ce qu'**un** de ses enfants se termine.

`waitpid(pid, &statut, 0)` fait la même chose que `wait(&statut)` (qui attend n'importe quel enfant), mais permet d'attendre un enfant **précis** (utile quand un processus a plusieurs enfants). L'exemple suivant l'utilise :

```c
#include <signal.h>
#include <stdio.h>
#include <sys/wait.h>
#include <unistd.h>

// Attend l'enfant donné et affiche la façon dont il s'est terminé.
static void attendre(pid_t enfant)
{
    int statut;                                  // état de fin, à décoder par les macros

    if (waitpid(enfant, &statut, 0) == -1)       // bloque jusqu'à la fin de l'enfant
        return;
    if (WIFEXITED(statut))                       // fin par return ou exit
        printf("code de sortie %d\n", WEXITSTATUS(statut));
    else if (WIFSIGNALED(statut))                // tué par un signal
        printf("tué par le signal %d, code shell %d\n",
               WTERMSIG(statut),                 // numéro du signal
               128 + WTERMSIG(statut));          // convention du shell
}

int main(void)
{
    pid_t enfant = fork();                       // premier enfant

    if (enfant == -1)                            // échec : aucun enfant créé
        return 1;
    if (enfant == 0)
        _exit(42);                               // il choisit son code de sortie
    attendre(enfant);                            // le parent décode le statut

    enfant = fork();                             // second enfant
    if (enfant == -1)
        return 1;
    if (enfant == 0) {
        pause();                                 // il attend un signal
        _exit(0);                                // jamais atteint ici
    }
    kill(enfant, SIGTERM);                       // le parent le tue
    attendre(enfant);                            // puis décode le statut
    return 0;
}
```

Sortie observée :

```
code de sortie 42
tué par le signal 15, code shell 143
```

`waitpid(enfant, &statut, 0)` remplit `statut`, un entier qui mêle plusieurs informations : il se lit uniquement avec des **macros** (des noms que le compilateur remplace par un calcul) de `<sys/wait.h>`. Leur `W` initial vient de *wait*.

| Macro | Signification du nom | Ce qu'elle donne |
|---|---|---|
| `WIFEXITED(statut)` | *wait, if exited* | Vrai si l'enfant s'est terminé par `return` ou `exit()` |
| `WEXITSTATUS(statut)` | *wait, exit status* | Son code de sortie (0 à 255) ; à lire seulement si `WIFEXITED` est vrai |
| `WIFSIGNALED(statut)` | *wait, if signaled* | Vrai si un [signal](/?c=langages&s=c&p=signaux-unix) l'a tué |
| `WTERMSIG(statut)` | *wait, termination signal* | Le numéro de ce signal ; à lire seulement si `WIFSIGNALED` est vrai |

Le shell résume ces deux cas en un seul nombre : le code de sortie, ou `128 + signal` pour un enfant tué (143 pour `SIGTERM`, qui vaut 15). Un programme qui lance une commande à la place du shell reprend souvent cette convention.

> **Note :** un processus enfant terminé mais jamais "récupéré" par un `wait()` du parent reste un **processus zombie** dans la table des processus du système, jusqu'à ce que son parent appelle `wait()` (ou se termine lui-même).

### Borner la durée d'un enfant avec `alarm()`

La commande `timeout` (voir [fichiers temporaires, `trap` et `timeout`](/?c=langages&s=bash&p=fichiers-temporaires-trap-et-timeout)) arrête un programme trop long. On peut en écrire une version minimale : [`alarm()` et `SIGALRM`](/?c=langages&s=c&p=signaux-unix#se-reveiller-soi-meme-alarm-et-sigalrm) interrompent `waitpid()`, qui renvoie `-1` avec `errno` à [`EINTR`](/?c=langages&s=c&p=appel-systeme-interrompu-eintr) (« interrompu par un signal »).

```c
#include <errno.h>
#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

static void sur_alarme(int sig)
{
    (void)sig;                                   // interrompre waitpid suffit
}

int main(void)
{
    struct sigaction sa;                         // comportement voulu pour SIGALRM
    pid_t            enfant;                     // PID de la commande surveillée
    int              statut;                     // état de fin de l'enfant

    memset(&sa, 0, sizeof sa);                   // met tous les champs à zéro
    sa.sa_handler = sur_alarme;                  // remplace la mort par défaut
    sigemptyset(&sa.sa_mask);                    // ne bloque aucun autre signal
    sigaction(SIGALRM, &sa, NULL);               // sans SA_RESTART : waitpid interrompu

    enfant = fork();                             // crée l'enfant
    if (enfant == -1)                            // ne jamais passer -1 à kill()
        return 1;
    if (enfant == 0) {
        execlp("sleep", "sleep", "5", NULL);     // commande trop longue
        _exit(127);                              // atteint seulement si execlp échoue
    }
    alarm(1);                                    // budget : 1 seconde
    if (waitpid(enfant, &statut, 0) == -1) {     // attend, ou est interrompu
        if (errno != EINTR)                      // vraie erreur
            return 1;
        printf("temps écoulé\n");
        kill(enfant, SIGKILL);                   // tue l'enfant
        if (waitpid(enfant, &statut, 0) == -1)   // le récupère : pas de zombie
            return 1;
    }
    alarm(0);                                    // annule l'alarme encore en attente
    if (WIFSIGNALED(statut))                     // tué par un signal
        return 128 + WTERMSIG(statut);           // même code que le shell
    return WEXITSTATUS(statut);                  // sinon, le code de l'enfant
}
```

Lancé tel quel, il affiche `temps écoulé` et sort avec le code 137 (128 + 9, le numéro de `SIGKILL`). La commande `timeout` du système choisit une autre convention : le code 124 quand le délai est dépassé.

Voir aussi [Les threads](/?c=langages-de-programmation&s=c&p=threads), une alternative plus légère à `fork()` quand les tâches doivent partager la même mémoire.

## Quand le parent meurt avant ses enfants : les processus orphelins

Un **processus orphelin** est un enfant dont le parent s'est terminé avant lui. Contrairement à un zombie, il **continue de tourner** : le système lui donne un nouveau parent (le premier processus du système, `init`, ou un processus de service désigné pour cela, comme `systemd`), qui le récupérera à sa fin. Tuer un programme ne tue donc **pas** les enfants qu'il a créés avec `fork()`.

Vécu : un script de mesure arrêtait au bout de 90 s un programme qui calculait avec 4 enfants ; les 4 enfants tournaient encore 30 minutes plus tard, occupaient le processeur et faussaient toutes les mesures suivantes.

| Côté | Moyen | Effet |
|---|---|---|
| Enfant | [`prctl(PR_SET_PDEATHSIG, SIGKILL)`](https://man7.org/linux/man-pages/man2/prctl.2.html), Linux uniquement | Le noyau envoie le [signal](/?c=langages&s=c&p=signaux-unix) `SIGKILL` à l'enfant dès que son parent meurt |
| Lanceur | Démarrer le programme dans son propre **groupe de processus** (`setsid()`, voir [le contrôle de tâches d'un shell](/?c=langages&s=bash&p=architecture-dun-shell#le-controle-de-taches-jobs-ctrl-z-fg-bg)), puis [tuer tout le groupe](#les-groupes-de-processus-atteindre-aussi-les-petits-enfants) : `kill(-groupe, SIGKILL)` | Le programme et tous ses descendants reçoivent le signal ; en Python, voir [le budget de temps de `subprocess`](/?c=langages&s=python&p=sous-processus-et-flux-standard#lancer-plusieurs-programmes-en-parallele-avec-un-budget-de-temps) |

Deux enfants, l'un protégé par `PR_SET_PDEATHSIG`, l'autre non ; le parent se termine au bout d'une seconde sans les attendre. Sortie de `./orphelins; sleep 3` (le `sleep` laisse aux enfants le temps d'écrire) :

```c
#include <signal.h>
#include <stdio.h>
#include <sys/prctl.h>
#include <unistd.h>

static void enfant(int protege, pid_t parent)
{
    if (protege) {
        prctl(PR_SET_PDEATHSIG, SIGKILL);            /* tué à la mort du parent */
        if (getppid() != parent)                     /* parent mort avant l'appel ? */
            _exit(0);
    }
    sleep(2);                                        /* le parent meurt pendant ce temps */
    printf("enfant %s : toujours vivant, parent %s\n",
           protege ? "protégé" : "non protégé",
           getppid() == parent ? "inchangé" : "remplacé");
    fflush(stdout);                                  /* _exit ne vide pas les tampons */
    _exit(0);
}

int main(void)
{
    pid_t parent = getpid();

    for (int protege = 0; protege <= 1; protege++)
        if (fork() == 0)
            enfant(protege, parent);                 /* l'enfant ne revient jamais ici */
    sleep(1);
    printf("parent : je me termine sans attendre mes enfants\n");
    return 0;
}
```

```
parent : je me termine sans attendre mes enfants
enfant non protégé : toujours vivant, parent remplacé
```

L'enfant protégé a été tué à la mort du parent et n'écrit rien ; l'autre tourne toujours, rattaché à un nouveau parent. Le test `getppid() != parent` couvre le cas où le parent meurt entre `fork()` et `prctl()` : l'enfant ne serait alors jamais prévenu.

> **Piège :** un programme qui se relance lui-même avec `execv("/proc/self/exe", ...)` (le chemin spécial de son propre exécutable, voir [la famille `exec`](/?c=langages&s=c&p=processus#remplacer-le-programme-en-cours-la-famille-exec)) apparaît ensuite sous le nom `exe` dans `ps` ou `pgrep`. Vécu : un orphelin ainsi renommé a d'abord été pris pour une application de l'utilisateur. Relancer par le vrai chemin, obtenu avec `readlink("/proc/self/exe", ...)`.

## Les groupes de processus : atteindre aussi les petits-enfants

Chaque processus appartient à un **groupe de processus**, identifié par un numéro, le **PGID** (*process group ID*). Un enfant **hérite** du groupe de son parent et le garde après `exec`. `kill()` envoie à un seul processus ou à tout un groupe selon le signe de son premier argument ([`kill`](https://man7.org/linux/man-pages/man2/kill.2.html)).

| Appel | Effet |
|---|---|
| `getpgrp()` | Renvoie le PGID du processus courant |
| `setpgid(0, 0)` | Place le processus courant dans un nouveau groupe, dont le PGID est son propre PID |
| `setpgid(pid, pid)` | La même chose, demandée par le parent pour son enfant `pid` |
| `kill(pid, sig)`, `pid` positif | Signal au seul processus `pid` |
| `kill(-pgid, sig)` | Signal à **tous** les processus du groupe `pgid` |
| `kill(0, sig)` | Signal à tout le groupe de l'appelant, lui compris |

Envoyer un signal à l'enfant seul ne touche pas ce que cet enfant a créé : le **petit-enfant** (l'enfant de l'enfant) devient orphelin et continue. Le programme suivant compare les deux envois.

```c
#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

int main(int argc, char **argv)
{
    int   grouper = argc > 1 && strcmp(argv[1], "groupe") == 0;   // option "groupe"
    pid_t enfant = fork();                       // crée l'enfant

    if (enfant == -1)                            // ne jamais passer -1 à kill()
        return 1;
    if (enfant == 0) {
        if (grouper)
            setpgid(0, 0);                       // l'enfant ouvre son propre groupe
        if (fork() == 0) {                       // crée le petit-enfant
            sleep(2);                            // il travaille 2 secondes
            printf("petit-enfant : toujours vivant\n");
            return 0;
        }
        pause();                                 // l'enfant attend d'être tué
        _exit(0);
    }
    if (grouper)
        setpgid(enfant, enfant);                 // même demande, côté parent
    sleep(1);                                    // laisse naître le petit-enfant
    if (grouper)
        kill(-enfant, SIGKILL);                  // négatif : tout le groupe
    else
        kill(enfant, SIGKILL);                   // positif : l'enfant seul
    waitpid(enfant, NULL, 0);                    // récupère l'enfant
    sleep(2);                                    // laisse le temps au petit-enfant
    printf("parent : fin\n");
    return 0;
}
```

| Lancement | Sortie observée | Explication |
|---|---|---|
| `./groupe` | `petit-enfant : toujours vivant` puis `parent : fin` | Seul l'enfant a reçu le signal |
| `./groupe groupe` | `parent : fin` | Le signal a atteint tout le groupe |

`setpgid()` est appelé des deux côtés parce que l'ordre d'exécution après `fork()` n'est pas connu : le groupe existe ainsi avant le `kill()`, quel que soit le processus qui s'exécute le premier. Si l'enfant a déjà fait `exec`, l'appel du parent échoue (`EACCES`), sans conséquence puisque l'enfant a fait le sien.

Changer de groupe a un coût dans un terminal : Ctrl-C n'envoie `SIGINT` qu'au groupe **au premier plan** (celui que le terminal sert en ce moment). L'enfant placé à part ne le reçoit plus, et s'il tente de lire au clavier, il est suspendu par `SIGTTIN` ([`setpgid`](https://man7.org/linux/man-pages/man2/setpgid.2.html)). Le programme qui surveille doit donc intercepter `SIGINT` et le transmettre au groupe.

## Les pièges

| Piège | Pourquoi | Parade |
|---|---|---|
| Oublier d'appeler `wait()` sur un enfant terminé | Il reste « zombie » jusqu'à ce que le parent le récupère ou se termine | Toujours attendre ses enfants |
| Croire que tuer un programme tue aussi ses enfants | Ils deviennent orphelins et continuent | `PR_SET_PDEATHSIG` ou signal au groupe |
| Lire `WEXITSTATUS` d'un enfant tué par un signal | La valeur n'a pas de sens | Tester `WIFEXITED` et `WIFSIGNALED` d'abord |
| Passer à `kill()` le `-1` d'un `fork()` échoué | `kill(-1, sig)` vise tous les processus qu'on a le droit de signaler | Tester `fork()` avant tout `kill()` |
| Compter sur `alarm()` pour un délai très court face à une machine chargée | Si l'alarme sonne avant l'entrée dans `waitpid()`, celui-ci n'est plus interrompu | Garder ce cas en tête ; `timeout` existe déjà |

## Bonnes pratiques

| Bonne pratique | Pourquoi |
|---|---|
| Vérifier la valeur de retour de `fork()` (`< 0` = échec) avant de brancher parent et enfant | Un échec serait pris pour le cas parent |
| Récupérer un enfant tué avec `waitpid()` | Évite le zombie et donne son état de fin |
| Créer un groupe pour une commande qui peut lancer d'autres programmes | Un seul `kill()` les atteint tous |

## Ce qu'il faut retenir

| | |
|---|---|
| **À retenir** | `fork()` duplique le processus courant (deux processus continuent après l'appel) ; `exec*()` remplace le programme du processus courant ; `wait()`/`waitpid()` attendent qu'un enfant se termine. Un enfant dont le parent meurt devient orphelin et continue de tourner. L'état de fin se lit par `WIFEXITED` ou `WIFSIGNALED` ; le shell code un signal en `128 + signal`. Un enfant hérite du groupe de son parent, et `kill(-pgid, sig)` atteint tout un groupe. |
| **Outils utilisables** | `fork()`, `execlp()`/`execve()`, `wait()`/`waitpid()`, `WIFEXITED`/`WEXITSTATUS`, `WIFSIGNALED`/`WTERMSIG`, `alarm()`, `setpgid()` ; `prctl(PR_SET_PDEATHSIG, SIGKILL)`, `setsid()` et `kill(-groupe, SIGKILL)` contre les orphelins. |
