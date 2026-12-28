# Arbre : notes de sessions du todo vers les chapitres (feuilles rédigées 56/57)

Statuts : [ ] à faire, [~] en cours, [x] rédigée, [v] validée et commitée, [!] bloquée.
Prochaine feuille prête : M1.
Moniteur : claude-sonnet-5-6, effort high.
Branche `contenu/notes-professor`, dossier `.claude/worktrees/contenu` (sans `audio/`) ; la série d'illustrations tourne sur `main`.

Ordre (`todo.md`) : tout le français, puis anglais, espagnol, portugais, un relecteur entre les langues, puis l'audio ; fusion avec l'accord de Louis. Un agent à la fois. Les numéros `§` sont les sections de `todo.md`, à relire en entier par la feuille (une puce qui vise un fichier peut être dans n'importe quelle section).

## Restrictions et secours (contenu rédigé)
- Aucun fait, chiffre ni comportement sans source : la note datée du todo, une commande rejouée, ou la documentation officielle ; sinon la phrase est marquée « non vérifié » au rapport et absente du chapitre.
- Aucune donnée personnelle ni nom de projet (login, adresses, noms de partitions propres au poste) : exemples neutres.
- Aucun doublon avec un chapitre existant : lien vers lui.
- Aucun tiret cadratin, accents complets, chaque terme défini sur place ou lié.
- Secours : aucune dépendance externe à l'affichage.

## A. Docker
- [x] A1 builder : `Docker/dockerfile.md` (§16, §18, §19, §48, §49) (sonnet/medium, 5 min)
- [x] A2 builder : `Docker/volumes-et-reseaux.md` (§16, §18) (sonnet/medium, 4 min)
- [x] A3 builder : `Docker/concepts-de-base.md`, `commandes-essentielles.md`, `docker-compose.md`, `bonnes-pratiques-et-securite.md` (§16, §18, §19) (sonnet/medium, 4 min)

## B. Bash et Zsh
- [x] B1 builder : `redirections-et-pipes.md`, `conditions.md` (§16, §28) (sonnet/medium, 3 min)
- [x] B2 builder : `commandes-de-base.md` (§12, §20, §33) (sonnet/medium, 3 min)
- [x] B3 builder : `expansion-et-jokers.md` et Zsh `expansion-et-jokers-avances.md` (§12, §15, §33) (sonnet/medium, 3 min)
- [x] B4 builder : `traitement-de-texte.md` (§12, §40, défaut `\|` du §0) (sonnet/medium, 3 min)
- [x] B5 builder : `gestion-des-processus.md`, `variables.md`, `variables-denvironnement.md`, saisie d'une longue commande (§16, §26, §28, §46) (sonnet/medium, 4 min)

## C. Langage C
- [x] C1 builder : `bibliotheques.md` (§35, §46, §53) (sonnet/medium, 3 min)
- [x] C2 builder : nouveau chapitre API contre ABI et lecture d'un binaire (§39) (sonnet/medium, 4 min)
- [x] C3 builder : `compilation.md`, `makefiles.md` (§15, §18, §28, §46, §53) (sonnet/medium, 4 min)
- [x] C4 builder : `variables.md`, `memoire.md`, `pointeurs.md`, `lecture-formatee-scanf.md`, `operateurs-binaires.md` (§35, §39, §56) (sonnet/medium, 4 min)
- [x] C5 builder : signaux et processus (§57) (sonnet/medium, 3 min)

## D. Python
- [x] D1 builder : `fonctions.md`, `manipuler-des-fichiers-et-dossiers.md`, `gestion-des-erreurs.md`, `variables.md` (§28, §38, §55) (sonnet/medium, 3 min)
- [x] D2 builder : `modules-et-environnements.md` (§38, §44, §54) (sonnet/medium, 3 min)
- [x] D3 builder : `cli-avec-argparse.md`, `sous-processus-et-flux-standard.md` (§42) (sonnet/medium, 3 min)

## E. OCaml, CSS, JavaScript
- [x] E1 builder : OCaml chapitres existants (`inference-de-types`, `programmation-fonctionnelle-vs-imperative`, `filtrage-par-motif-et-types-algebriques`, lancer un fichier, priorité de `;`, avertissements) (§43, §48, §50, §51, §52) (sonnet/medium, 3 min)
- [x] E2 builder : nouveaux chapitres OCaml listes et modules (§43, §48) (sonnet/medium, 3 min)
- [x] E3 builder : nouveau chapitre OCaml Lwt et événements (§47, §50, §51, §52) (sonnet/medium, 3 min)
- [x] E4 builder : nouveaux chapitres OCaml documentation, exceptions, client `js_of_ocaml` (§48, §49, §51) (sonnet/medium, 4 min)
- [x] E5 builder : CSS (`positionnement`, cascade, mesures) et JavaScript DOM (§50, §51, §52) (sonnet/medium, 3 min)

## F. Administration, QEMU, SSH
- [x] F1 builder : `partitionnement-et-lvm.md` avec `fstab` et montages (§12, §27, §28, §31) (sonnet/medium, 3 min)
- [x] F2 builder : nouveau chapitre `utilisateurs-droits-et-liens.md` (§12, §15) (sonnet/medium, 3 min)
- [x] F3 builder : `durcissement-ssh-sudo-mots-de-passe.md` (§30, §32) (sonnet/medium, 2 min)
- [x] F4 builder : tunnel SSH et travail dans une VM par SSH, dans le chapitre QEMU (§27, §30, §34) (sonnet/medium, 3 min)
- [x] F5 builder : `qemu-kvm-et-disques-qcow2.md` (§29) (sonnet/medium, 2 min)

## G. Systèmes d'exploitation
- [x] G1 builder : `systemes-d-exploitation.md` noyau, distribution, 32 et 64 bits (§12, §28) (sonnet/medium, 2 min)
- [x] G2 builder : nouveau chapitre FHS (§27) (sonnet/medium, 3 min)
- [x] G3 builder : nouveau chapitre périphériques, `udev` et `debugfs` (§26, §31) (sonnet/medium, 4 min)
- [x] G4 builder : nouveau chapitre System V et gestion centrale (§26, §27) (sonnet/medium, 4 min)
- [x] G5 builder : nouveau chapitre amorçage, `fstab`, noyau, GRUB et secours (§26, §30, §36) (sonnet/medium, 4 min)
- [x] G6 builder : nouveau chapitre modules du noyau (§26, §34, §41) (sonnet/medium, 4 min)
- [x] G7 builder : nouveau chapitre installer depuis les sources, `configure` (§15, §22, §28) (sonnet/medium, 4 min)
- [x] G8 builder : nouveau chapitre compilation croisée (§12, §15, §21) (sonnet/medium, 5 min)
- [x] G9 builder : nouveau chapitre chaîne d'outils, paquets, fichiers `.la` (§20, §22, §23) (sonnet/medium, 4 min)
- [x] G10 builder : `composants-dun-ordinateur-et-demarrage.md`, terminaux `tty`, série et USB (§36) (sonnet/medium, 3 min)

## H. Sécurité
- [x] H1 builder : nouveau chapitre intégrité d'un fichier (§12, §28) (sonnet/medium, 1 min)
- [x] H2 builder : certificats, `desactiver-la-verification-tls.md`, cURL et Git (§28, §32) (sonnet/medium, 3 min)

## I. Données, mathématiques, algorithmes
- [x] I1 builder : nouveau chapitre binaire et hexadécimal (§37) (sonnet/medium, 1 min)
- [x] I2 builder : `encodage-des-textes.md`, `aleatoire-et-generateurs.md`, tirages successifs (§48, §51, §53) (sonnet/medium, 2 min)
- [x] I3 builder : contact de cercles et rectangle (§48, §50) : `Fondamentaux/Algorithmes`, choix de Louis (sonnet/medium, 2 min)

## J. Tests
- [x] J1 builder : nouveau chapitre lire les résultats d'une suite de tests (§24, §25) (sonnet/medium, 4 min)
- [x] J2 builder : nouveau chapitre `unittest` et `mocks` (§55) (sonnet/medium, 3 min)

## K. Outils, Git, qualité, web
- [x] K1 builder : `gitignore.md`, nouveau chapitre factorisation, `sanitizers-et-tests-d-allocation.md` (§51, §52, §54, §56) (sonnet/medium, 4 min)
- [x] K2 builder : `serveurs-web.md`, serveur local, `/etc/hosts`, `api-et-http.md` (§16, §18, §19, §39, §49) (sonnet/medium, 6 min)
- [x] K3 builder : vérifier l'hôte avant de construire (§15) (sonnet/medium, 4 min)

## L. Cours Réseau (§45, §17)
- [x] L0 analyst : inventaire et plan des chapitres du cours, dans `plan-cours-reseau.md` (sonnet/high, 4 min)
- [x] L0b builder : les 8 sous-sections, déplacement des 4 chapitres, redirections et tests (sonnet/high, 14 min)
- [x] L1 builder : cours Réseau, bases et réseau local, 7 chapitres (§45, §17) (sonnet/medium, 6 min)
- [x] L2 builder : cours Réseau, IP et trajet des paquets, 9 chapitres (§45) (sonnet/medium)
- [x] L3 builder : cours Réseau, transport et programmation réseau, 6 chapitres (§45) (sonnet/medium)
- [x] L4 builder : cours Réseau, services réseau, 6 chapitres (§45) (sonnet/medium)
- [x] L5 builder : cours Réseau, web et API, 9 chapitres (§45) (sonnet/medium)
- [x] L6 builder : cours Réseau, accès distant et transferts (§45) (sonnet/medium)
- [x] L7 builder : cours Réseau, réseaux en production (§45) (sonnet/medium)
- [x] L8 builder : cours Réseau, diagnostic et performances (§45) (sonnet/medium)

## M. Défauts de contenu (§0, §16)
- [ ] M1 fixer : coquille, tableaux fondus, `|` non échappé, récapitulatifs doublés, schéma `box-model` ; `$HOME` sans guillemets dans `environnement-propre-d-un-shell.md:182` (4 langues) ; affirmation fausse sur `find_namespace_packages` dans `modules-et-environnements.md`, section `pyproject.toml` ; bloc `absolute` sans ancêtre positionné de `positionnement.md` (référence à la taille de la fenêtre, pas la page entière)

## Ensuite
- Traductions EN, ES, BR (haiku, une feuille par langue et par chapitre), relecteur entre les langues, `structure/struct*.json`, scènes d'illustration des nouveaux chapitres, audio.

## Faits pour la suite
- A1 : sonnet/medium juste du premier coup (399 lignes). `docker` marche sans sudo ; l'agent ne supprime que ce qu'il a créé. Liens au format `c=<catégorie>&s=…` à reporter dans les traductions. `generate-struct.js` valide les liens sans changer `struct.json` quand aucun chapitre n'est ajouté.
- A2 : juste du premier coup. Signalé, hors des notes et non vérifié : Docker contournerait `ufw` pour un port publié (à vérifier avant tout ajout au chapitre pare-feu).
- B1 : pour le correctif des défauts de contenu (M1), `redirections-et-pipes.md`, section du tampon de 4 Ko : deux tableaux fondus qui avalent la citation « Piège » (un paragraphe sans `|` entre les blocs corrige). `js/parser.js` saute les lignes vides : ne jamais poser deux blocs à `|` l'un après l'autre.
- B2 : chaque brief donne à l'agent son sous-dossier du scratchpad.
- B4 : en anglais, espagnol et portugais, le même tableau des codes de retour avale la phrase `&&` / `||` (un paragraphe entre les deux).
- C3 : reste du §28 non écrit, cause liée à GCC 15 (non reproductible ici).

## Non vérifié par les rédacteurs, à contrôler avant la fusion
- Aucun chapitre n'a été affiché dans le site (tableaux avec `\|`, schémas, ancres) ; aucun lien externe n'a été ouvert (pas de réseau côté agents).
- Docker : `CACHED` sous BuildKit, préfixe `sha256:` de GitHub, `ADD`, `ARG` avant `FROM` ; port publié joint depuis une autre machine ; vue d'une machine virtuelle depuis l'hôte.
- Bash et C : `sudo A || B` rejoué avec `env` ; `config.log` sans `configure` réel ; `make -j` sur un même `.o` ; `tty`, `kill -1`, `SIGTTIN` d'après les pages `man` ; `fscanf` en erreur de lecture.
- Python : environnements virtuels sous Windows (repris du todo), `urlretrieve` dite héritée.
- OCaml : événements de souris et `Html.Manip` dans un navigateur ; phrase sur `odoc`.
- Système : montages, `fstab` et GRUB non rejoués (`man` et mémoire) ; sorties 32 bits et Fedora écrites de mémoire.
- Sécurité : collisions SHA-1 de mémoire, avertissement `gpg` non reproduit.
- Traductions : reporter aussi les corrections faites dans l'existant (Zsh, `sscanf`, argparse, tableaux fondus) ; les identifiants d'exemple se traduisent de façon identique dans les blocs et la prose.
