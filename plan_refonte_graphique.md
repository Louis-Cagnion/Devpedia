
# Refonte graphique complète de Devpedia

.cf Devpedia-maquettes.png

## 1. Objectif

Je souhaite moderniser l'intégralité de l'interface de Devpedia en reproduisant le plus fidèlement possible la direction artistique des cinq maquettes jointes dans `Devpedia-maquettes-v2.png`.

Le projet doit évoluer d'une documentation à l'esthétique principalement spatiale vers une bibliothèque numérique de connaissances informatiques, associant une identité éditoriale, des illustrations dessinées et une interface moderne, fonctionnelle et cohérente.

La refonte doit préserver l'ensemble des fonctionnalités existantes, l'architecture du projet et son contenu.

**Pour le moment, réalise uniquement un audit et un plan détaillé d'implémentation. Ne modifie pas encore le code. Attends ma validation du plan.**

## 2. Analyse préalable

Avant de proposer le plan :

- Analyse l'intégralité de l'architecture actuelle de Devpedia.
- Consulte le README, les consignes du dépôt, le suivi des tâches et les conventions existantes.
- Examine les fichiers HTML, CSS et JavaScript concernés.
- Identifie les composants et mécanismes réutilisables.
- Analyse le fonctionnement du responsive, du système multilingue, du parseur Markdown, de la navigation, du lecteur audio, de la recherche et du graphe des connaissances.
- Compare les cinq maquettes à l'interface actuelle.
- Identifie les risques de régression et les fonctionnalités qui nécessitent une attention particulière.

Privilégie l'amélioration de l'existant plutôt qu'une réécriture complète.

Conserve le fonctionnement en JavaScript natif et le déploiement statique sur GitHub Pages. N'introduis pas de framework supplémentaire sans nécessité démontrée et validation préalable.

## 3. Direction artistique générale

L'identité graphique doit évoquer une bibliothèque numérique moderne, spécialisée dans la transmission des connaissances informatiques.

### Palette générale

- Fond bleu nuit légèrement teinté de vert pétrole.
- Texte principal ivoire ou blanc cassé.
- Turquoise doux pour les interactions et certains éléments de navigation.
- Doré ou ocre pour les ornements, les séparateurs et les accents éditoriaux.
- Couleurs propres aux catégories et sous-catégories.

Conserve une texture de fond discrète rappelant le papier ou une gravure ancienne, sans gêner la lecture.

La palette exacte devra être centralisée dans des variables CSS réutilisables.

### Logo

Reproduis le principe du logo validé dans les maquettes :

- « Dev » en ivoire.
- « pedia » en turquoise.
- Symbole de livre ouvert dans un style dessiné.
- Identité identique sur l'ensemble du site.

### Typographie

Reprends l'esprit éditorial des maquettes :

- Titres avec empattements, rappelant un ouvrage ou une bibliothèque.
- Texte courant choisi pour son confort de lecture, notamment sur les chapitres longs.
- Police monospace pour les contenus techniques et les exemples de code.
- Hiérarchie claire entre les différents niveaux de titres.

La lisibilité doit rester prioritaire sur les effets stylistiques.

## 4. Éviter l'esthétique générique des interfaces générées par IA

Évite notamment :

- Les dégradés bleus et violets excessifs.
- Les effets néon et les halos lumineux.
- Le glassmorphism.
- Les grandes cartes arrondies systématiques.
- Les grilles de cartes toutes identiques sans justification fonctionnelle.
- Les badges purement décoratifs.
- Les illustrations abstraites sans rapport avec le contenu.
- Les textes promotionnels génériques.
- La surcharge d'icônes, d'animations et d'effets visuels.

Chaque élément doit avoir une utilité fonctionnelle ou contribuer précisément à l'identité de Devpedia.

Le résultat doit évoquer un site conçu avec une direction artistique réfléchie et personnalisée, et non un modèle générique de tableau de bord.

## 5. Liseré décoratif commun

Le liseré de la page **Langages** est la référence graphique définitive.

Il doit être reproduit à l'identique sur toutes les pages du site :

- Trait fin doré.
- Quatre ornements d'angle légers et symétriques.
- Même épaisseur.
- Même couleur.
- Mêmes marges.
- Même motif.

Ne crée pas de variantes florales, grecques ou géométriques différentes selon les pages.

Le liseré doit entourer **uniquement la zone principale de contenu**.

Il ne doit pas englober :

- La barre de navigation latérale gauche.
- Le sommaire de droite.
- Le lecteur audio.
- Les panneaux de navigation secondaires.

Les quatre ornements doivent toujours être présents, notamment celui situé en haut à gauche, indépendamment de la présence du logo ou d'un autre élément.

Prévois un composant visuel CSS commun, réutilisable par tous les gabarits de pages. Adapte ses dimensions aux petits écrans sans modifier son identité.

## 6. Séparateurs dorés

Reprends les lignes horizontales dorées présentes dans les sommaires et les groupes de la page Langages.

Cette règle concerne particulièrement :

- Les séparations entre les entrées des sommaires.
- Les listes de chapitres.
- Les groupes de sous-catégories.
- Les grandes sections de la page d'accueil.
- Les séparations pertinentes au sein des chapitres.

Les lignes horizontales des sommaires doivent être dorées, et non grises ou blanches.

Conserve également le principe du petit segment doré plus épais au début de certains séparateurs principaux, lorsque cela correspond à la maquette.

Les séparateurs doivent structurer le contenu et apporter de la couleur sans provoquer de surcharge visuelle.

## 7. Identité des catégories et sous-catégories

### Catégories principales

Réutilise les couleurs exactes déjà définies dans le graphe des connaissances.

Chaque catégorie doit posséder :

- Sa propre couleur.
- Son propre symbole.
- Une identité reconnaissable sur l'accueil, dans la navigation et dans le graphe.

Centralise l'association entre catégories et couleurs afin d'éviter les duplications et les incohérences.

### Sous-catégories

Les sous-catégories doivent pouvoir être distinguées visuellement les unes des autres.

Ne leur applique pas systématiquement la couleur de leur catégorie parente.

Par exemple, dans Langages :

- La catégorie Langages conserve son identité verte.
- Python utilise ses couleurs habituelles.
- HTML conserve son identité orange.
- CSS conserve son identité bleue.
- JavaScript conserve son identité jaune.
- PHP, C, C++, Bash et les autres langages possèdent leurs propres repères visuels.

Utilise les couleurs et symboles habituels des technologies lorsqu'ils sont reconnaissables. Pour les sous-catégories sans identité graphique préexistante, définis des repères cohérents avec la charte.

La couleur de la catégorie parente reste visible dans son titre, son icône, le fil d'Ariane ou le menu actif.

## 8. Illustrations

Les illustrations doivent reprendre le style dessiné et gravé des maquettes.

Elles doivent évoquer :

- Les livres.
- La lecture.
- Les bibliothèques.
- La transmission des connaissances.
- Les concepts informatiques abordés.

Prévois des illustrations adaptées aux catégories, aux sous-catégories et, lorsque cela apporte une réelle valeur, aux chapitres.

Évite de rendre obligatoire une illustration unique pour chacun des centaines de chapitres existants. Prévois un système évolutif avec des illustrations génériques réutilisables et la possibilité d'associer une illustration spécifique à un chapitre.

### Compatibilité multilingue impérative

Les illustrations décoratives ne doivent contenir aucun texte linguistique incrusté.

Par exemple, le mot « Compilateur » ne doit pas apparaître directement dans l'image de la catégorie Langages.

Les schémas techniques nécessitant des légendes doivent utiliser des textes traduisibles indépendamment de l'image, notamment via HTML ou SVG lorsque cela est pertinent.

Les mêmes illustrations décoratives doivent pouvoir être utilisées dans toutes les langues prises en charge.

Ne transforme pas les captures des maquettes en arrière-plans du site. Recrée les éléments d'interface en HTML et CSS, et produis les illustrations comme des ressources graphiques indépendantes.

## 9. Gabarit de la page d'accueil

Reproduis la première maquette validée :

- Présentation de Devpedia avec le logo bicolore.
- Illustration de bibliothèque dessinée.
- Barre de recherche clairement identifiable.
- Accès rapides pertinents.
- Présentation des catégories sous forme d'index organisé.
- Icônes de catégories individuellement colorées.
- Séparateurs dorés.
- Liseré commun autour du contenu principal.

Le nombre de catégories et de chapitres doit être calculé automatiquement depuis les données du projet.

Ne code pas en dur les valeurs présentes dans les maquettes.

## 10. Gabarit des catégories

Reproduis la deuxième maquette, représentée par Langages :

- Fil d'Ariane.
- Titre et icône reprenant la couleur de la catégorie.
- Introduction.
- Illustration thématique.
- Nombre de chapitres dynamique.
- Présentation organisée des sous-catégories.
- Icônes et couleurs distinctes des sous-catégories.
- Séparateurs horizontaux dorés.
- Liseré commun au contenu principal.

Le regroupement proposé dans les maquettes est une référence visuelle. Ne modifie pas l'arborescence réelle des connaissances sans justification et validation préalable.

Prends également en compte les catégories qui contiennent directement des chapitres, sans sous-catégories intermédiaires.

## 11. Gabarit des sous-catégories

Reproduis la troisième maquette, représentée par le langage C :

- Fil d'Ariane.
- Introduction de la sous-catégorie.
- Illustration thématique.
- Présentation du contenu Markdown existant.
- Sommaire clair des chapitres.
- Séparateurs horizontaux dorés entre les entrées.
- Navigation précédent et suivant.
- Liseré autour du contenu central uniquement.

Intègre le repère vertical composé de points reliés, visible dans la maquette.

Il doit permettre de visualiser la position du chapitre actif au sein du parcours ordonné de la sous-catégorie.

Ce mécanisme constitue un repère de position et de navigation, et ne doit pas prétendre mesurer les connaissances acquises ou la progression réelle de l'utilisateur.

## 12. Gabarit des chapitres

Reproduis la quatrième maquette, représentée par Les pointeurs.

### Priorité au confort de lecture

Devpedia contient des chapitres parfois longs et techniques. Évite absolument l'effet de gros pavé de texte peu engageant.

Travaille particulièrement :

- La largeur de la colonne de lecture.
- L'interligne.
- L'espacement entre les paragraphes.
- Les marges autour des exemples.
- La hiérarchie des titres.
- La distinction entre texte, code, tableaux, citations et schémas.
- La lisibilité du sommaire.

Les illustrations et motifs de fond ne doivent jamais nuire à la visibilité du texte.

### Code inline

Le code inline doit être clairement distingué du texte courant :

- Police monospace.
- Fond bleu ardoise discret.
- Couleur turquoise ou équivalente, suffisamment contrastée.
- Espacement léger autour du contenu.

### Blocs de code

Les blocs de code doivent posséder :

- Un fond distinct, plus sombre que celui de la page.
- Une bordure discrète.
- Une coloration syntaxique contrastée.
- Des espacements adaptés.
- Un défilement horizontal lorsque nécessaire.
- Un bouton permettant de copier le code exact, sans éléments d'interface ni numéros de ligne éventuels.

### Navigation au curseur

Préserve impérativement le mécanisme de navigation au curseur déjà présent dans Devpedia.

L'utilisateur doit toujours pouvoir :

- Cliquer dans le texte pour positionner sa tête de lecture.
- Déplacer le curseur avec les flèches du clavier.
- Sélectionner du texte.
- Lire le contenu sans pouvoir le modifier.

Vérifie les interactions entre cette fonctionnalité, les raccourcis clavier, les blocs de code, la recherche et la navigation précédent/suivant.

Ne supprime pas cette fonctionnalité au profit du bouton de copie.

### Autres fonctionnalités

Préserve également :

- Le sommaire de droite.
- Le lecteur audio et ses commandes.
- Les liens entre chapitres.
- La navigation précédente et suivante.
- Le bloc des notions liées.
- Le graphe local des connaissances lorsqu'il est disponible.

## 13. Graphe des connaissances

Reproduis la cinquième maquette, dans sa version épurée.

Le graphe doit occuper la majeure partie de l'espace disponible.

Préserve ses fonctionnalités actuelles, mais organise leur affichage de manière progressive :

- Barre de recherche toujours accessible.
- Filtres de catégories et légende réunis dans un même menu repliable.
- Liste des chapitres repliée par défaut.
- Profondeur des liens visible uniquement lorsqu'un chapitre est sélectionné.
- Commandes de zoom et de recentrage regroupées dans un coin du graphe.
- Couleurs cohérentes avec celles des catégories dans le reste du site.

Évite de dupliquer la légende ou d'afficher simultanément tous les panneaux et contrôles.

Préserve le fonctionnement du graphe existant, ses données réelles, ses contrôles au clavier et ses interactions tactiles.

Ne remplace pas le graphe dynamique par une illustration statique.

## 14. Navigation et structure commune

Harmonise les composants présents sur les différentes pages :

- Menu principal.
- Navigation latérale.
- Fil d'Ariane.
- Recherche globale.
- Sélecteur de langue.
- Sommaires.
- Navigation précédent et suivant.
- Lecteur audio.

Évite les doublons de navigation inutiles.

L'utilisateur doit toujours pouvoir identifier :

1. La catégorie dans laquelle il se trouve.
2. La sous-catégorie active.
3. Le chapitre actif.
4. Les possibilités de navigation vers les autres contenus.

Toutes les informations doivent provenir des données existantes de Devpedia.

Ne reproduis pas les chapitres fictifs, les nombres approximatifs ou les fonctionnalités illustratives éventuellement présents sur les maquettes.

## 15. Responsive design

Prévois explicitement les versions suivantes :

- Grand écran.
- Ordinateur portable.
- Tablette en portrait et en paysage.
- Téléphone.

Le design ne doit pas simplement être réduit proportionnellement.

Adapte notamment :

- Le nombre de colonnes des index.
- L'affichage des illustrations.
- La navigation latérale.
- Le sommaire.
- Le lecteur audio.
- Les dimensions du liseré.
- Les blocs de code.
- Les tableaux.
- Les interactions du graphe.

Sur téléphone, privilégie la lisibilité et la facilité de navigation. Les panneaux secondaires peuvent être repliables afin de libérer l'espace.

Aucun débordement horizontal non intentionnel ne doit apparaître.

## 16. Internationalisation

Préserve les quatre langues actuellement prises en charge :

- Français.
- Anglais.
- Espagnol.
- Portugais brésilien.

Tous les nouveaux textes de l'interface doivent intégrer le système de traduction existant.

Teste les variations de longueur des textes selon les langues, notamment dans les menus, les boutons, les titres et les sommaires.

Ne code pas en dur de textes français dans les nouveaux composants communs.

## 17. Architecture et bonnes pratiques

Respecte les principes de développement suivants :

- Single Source of Truth.
- DRY.
- Séparation des responsabilités.
- Composants réutilisables.
- Variables CSS centralisées.
- Maintenabilité.
- Accessibilité.
- Performance.
- Compatibilité avec l'architecture existante.

Évite la duplication des styles entre les différents gabarits.

Prévois notamment des mécanismes communs pour :

- Le liseré.
- Les séparateurs dorés.
- Les palettes de couleurs.
- Les icônes.
- Les en-têtes illustrés.
- Les index et listes.
- Les blocs de contenu technique.

Les ornements purement décoratifs ne doivent pas intercepter les interactions de la souris ou bloquer la sélection du texte.

Limite le poids des ressources graphiques et privilégie leur chargement différé lorsque c'est pertinent.

## 18. Tests et critères de validation

Le plan doit prévoir des vérifications portant sur :

- Les cinq types de pages représentés.
- L'homogénéité du liseré et de ses quatre coins.
- La fidélité visuelle aux maquettes.
- Les couleurs des catégories et sous-catégories.
- Les quatre langues.
- La recherche.
- Le parseur Markdown.
- La navigation au clavier et au curseur.
- La sélection et la copie du code.
- Le lecteur audio.
- Les liens internes et les anciens liens.
- Le graphe global et les graphes locaux.
- Le responsive.
- L'accessibilité et les contrastes.
- Les performances.
- Le déploiement sur GitHub Pages.

Exécute les tests existants lors de l'implémentation et propose les tests supplémentaires nécessaires.

Prévois des vérifications visuelles sur Chrome, Firefox et Safari, ainsi que sur les différents formats d'écran. Distingue clairement les tests réellement effectués de ceux qui restent à réaliser, notamment sur de véritables appareils.

## 19. Livrable attendu : plan détaillé

À ce stade, fournis uniquement un plan d'implémentation structuré comprenant :

1. L'état des lieux de l'interface et de l'architecture actuelles.
2. Les éléments existants à conserver, modifier ou supprimer.
3. Les composants communs à créer ou refactoriser.
4. La stratégie de gestion des couleurs, de la typographie, des icônes et des illustrations.
5. Les modifications prévues pour chacun des cinq gabarits.
6. La stratégie responsive.
7. La stratégie multilingue.
8. La liste des fichiers concernés et leur rôle dans la refonte.
9. Le découpage du travail en étapes cohérentes et vérifiables.
10. Les dépendances entre les étapes.
11. Les risques techniques et les moyens de les limiter.
12. La stratégie de tests et de comparaison visuelle.
13. Les décisions nécessitant ma validation avant implémentation.

Les cinq maquettes jointes constituent la référence visuelle. Cependant, les règles écrites dans ce prompt sont prioritaires en cas d'incohérence entre les images, particulièrement concernant le liseré commun, les séparateurs horizontaux dorés, le multilingue et les fonctionnalités existantes.

Ne lance pas l'implémentation, ne fusionne aucune branche et ne publie aucune modification avant ma validation du plan.

## 20. Décisions de Louis (25/12/2026)

- Illustrations : générées par ChatGPT, demandées à travers Codex. Codex est près de sa limite (dit le 25/12/2026) : en tenir compte pour décider de générer ou non chaque lot d'images.
- Éléments des maquettes absents du site (« Derniers chapitres », « Parcours d'apprentissage », « Aide », « Préférences ») : ignorés pour l'instant, à garder comme ajouts potentiels.
- Pages de catégorie : découpées en groupes (ex. Langages généralistes, Développement web) pour clarifier des notions qui ne se suivent pas forcément.
