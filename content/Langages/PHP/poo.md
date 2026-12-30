---
order: 8
---

# La programmation orientée objet (POO)

La **programmation orientée objet** (POO) organise le code autour d'objets qui regroupent à la fois des données (propriétés) et des comportements (méthodes), plutôt que de manipuler des tableaux et des fonctions séparément. Une classe joue le rôle de "moule" : elle décrit quelles propriétés existeront et quelles méthodes seront disponibles, et chaque `new` produit une instance indépendante de ce moule.

## Déclarer une classe et des propriétés typées

```php
<?php
class Vehicule
{
    private string $marque;
    private string $modele;
    private int $annee;

    public function __construct(string $marque, string $modele, int $annee)
    {
        $this->marque = $marque;
        $this->modele = $modele;
        $this->annee  = $annee;
    }

    public function description(): string
    {
        return "{$this->marque} {$this->modele} ({$this->annee})";
    }
}

$v = new Vehicule("Peugeot", "308", 2022);
echo $v->description(); // "Peugeot 308 (2022)"
?>
```

- `__construct` est le nom réservé de la méthode appelée automatiquement par `new`.
- `$this` fait toujours référence à l'instance courante, et s'utilise **toujours** avec `->`, y compris pour lire une propriété (`$this->marque`) ou appeler une méthode (`$this->description()`). La seule différence visuelle entre les deux est la présence de `()`.
- `private` = accessible uniquement depuis l'intérieur de la classe ; `public` = accessible aussi depuis l'extérieur.

> **Note :** contrairement à un tableau, où l'on peut créer une nouvelle clé à la volée (`$arr['nouvelle_cle'] = 5;`, sans aucune déclaration), une propriété d'objet **typée** refuse une valeur du mauvais type : assigner un `int` à une propriété déclarée `string` déclenche un `TypeError`. Les propriétés typées définissent un vrai contrat : elles fixent quelles propriétés existent et quel type chacune doit toujours contenir.

## Méthodes statiques et classes utilitaires

Une méthode statique s'appelle directement sur la classe, sans passer par une instance (`new`) :

```php
<?php
class Calculs
{
    public static function moyenne(array $notes): float
    {
        return array_sum($notes) / count($notes);
    }
}

echo Calculs::moyenne([12, 15, 9]); // pas de "new Calculs()"
?>
```

Une classe qui n'a que des méthodes statiques ne sert jamais à faire un `new` : c'est un simple regroupement de fonctions liées entre elles, avec un namespace pour éviter les collisions de noms entre modules ou librairies (voir section suivante).

## `static` en variable locale : un second sens du même mot-clé

Le mot-clé `static` a un second usage, sans rapport avec les méthodes statiques ci-dessus : placé devant une variable **locale** d'une fonction, il fait que cette variable garde sa valeur d'un appel à l'autre, au lieu d'être réinitialisée à chaque exécution.

```php
<?php
function libelleMoisFrancais(DateTimeImmutable $date): string
{
    static $mois = [
        1 => 'Janvier', 2 => 'Février',   3 => 'Mars',     4 => 'Avril',
        5 => 'Mai',     6 => 'Juin',      7 => 'Juillet',  8 => 'Août',
        9 => 'Septembre', 10 => 'Octobre', 11 => 'Novembre', 12 => 'Décembre',
    ];

    return $mois[(int) $date->format('n')] . ' ' . $date->format('Y');
}

echo libelleMoisFrancais(new DateTimeImmutable('2026-09-15')); // "Septembre 2026"
?>
```

- Sans `static`, `$mois` serait reconstruit en mémoire à chaque appel de `libelleMoisFrancais()`, alors que son contenu ne change jamais.
- Avec `static`, PHP initialise `$mois` une seule fois, à la toute première exécution de la fonction ; les appels suivants réutilisent directement la valeur déjà en mémoire.

> **Note :** ne pas confondre avec `public static function` vu plus haut : ici `static` porte sur une **variable**, pas sur une méthode, le mot-clé change de sens selon ce qu'il précède. Une variable statique n'est pas partagée entre plusieurs requêtes HTTP simultanées : chaque processus PHP repart avec sa propre valeur, réinitialisée à zéro.

## Namespaces et `use`

Un **namespace** évite qu'une classe `Repository` d'un module n'entre en collision avec une classe `Repository` d'un autre :

```php
<?php
namespace App\Facturation;

class Repository
{
    public static function trouver(int $id): ?array
    {
        // ...
    }
}
?>
```

Depuis un autre fichier, deux façons d'appeler cette classe :

```php
<?php
// 1) chemin complet, absolu depuis la racine (le \ initial est optionnel mais explicite)
\App\Facturation\Repository::trouver(1);

// 2) import en haut de fichier, puis nom court
use App\Facturation\Repository;

Repository::trouver(1);
?>
```

`use` ne charge pas le fichier lui-même : il indique seulement au moteur PHP à quel nom complet correspond le nom court utilisé plus bas. C'est un mécanisme d'[autoloading](/?c=langages-de-programmation&s=php&p=autoloading) qui se charge de retrouver et charger le fichier correspondant, au moment où la classe est réellement utilisée.

> **Note :** `Classe::methode()` (avec `::`) ressemble à `Classe->methode()` mais ne s'utilise jamais avec une instance : c'est l'équivalent quasi direct d'un namespace + méthode statique en [C++](/?c=langages-de-programmation&s=cpp&p=cpp).

## L'héritage : `extends`, redéfinition et `parent::`

Une classe peut **hériter** d'une autre avec `extends` : la classe fille récupère toutes les propriétés et méthodes de sa classe mère, et peut en ajouter ou en **redéfinir** (écrire sa propre version d'une méthode déjà présente dans la mère). L'héritage exprime une relation « est un » : une voiture *est un* véhicule. PHP n'autorise qu'une seule classe mère ([Object Inheritance](https://www.php.net/manual/en/language.oop5.inheritance.php)).

```php
<?php
class Vehicule
{
    protected int $roues;
    protected string $moteur = "essence";

    public function __construct(int $roues)
    {
        $this->roues = $roues;
    }

    public function decrire(): string
    {
        return "{$this->roues} roues, moteur {$this->moteur}";
    }
}

class Voiture extends Vehicule
{
    public function __construct()
    {
        // appelle le constructeur de la classe mère
        parent::__construct(4);
    }

    // redéfinit decrire() en réutilisant la version de la mère
    public function decrire(): string
    {
        return "Voiture : " . parent::decrire();
    }
}

echo (new Voiture())->decrire(); // "Voiture : 4 roues, moteur essence"
?>
```

`parent::` désigne la classe mère : `parent::decrire()` appelle sa version de la méthode, même quand la fille l'a redéfinie. Sans cet appel, le constructeur de la mère ne s'exécute pas quand la fille déclare le sien.

La visibilité décide qui peut accéder à un membre, y compris depuis une classe fille :

| Visibilité | Depuis la classe elle-même | Depuis une classe fille | Depuis l'extérieur |
|---|---|---|---|
| `public` | Oui | Oui | Oui |
| `protected` | Oui | Oui | Non |
| `private` | Oui | Non | Non |

Une classe fille qui redéclare une propriété ou une méthode héritée peut garder sa visibilité ou l'**élargir** (`protected` vers `public`), jamais la **restreindre** (`protected` vers `private`). PHP refuse alors la classe dès son chargement, par une erreur fatale qu'aucun `try`/`catch` ne peut intercepter :

```php
<?php
class Voiture extends Vehicule
{
    // Fatal error: Access level to Voiture::$moteur must be protected
    // (as in class Vehicule) or weaker
    private string $moteur = "diesel";
}
?>
```

> **Piège :** redéclarer dans une classe fille une propriété héritée pour lui changer sa valeur, en la passant en `private` par habitude. Toute page qui charge cette classe plante, quel que soit l'environnement.
>
> **Bonne pratique :** pour changer la valeur d'une propriété héritée, la redéclarer avec la même visibilité, ou l'affecter dans le constructeur de la fille ; pour réutiliser le comportement de la mère, appeler `parent::` plutôt que recopier son code.

## Les traits : partager du code sans héritage

Un **trait** regroupe des méthodes réutilisables, importées dans une classe via `use NomDuTrait;` (même mot-clé `use` que pour un [namespace](#namespaces-et-use), mais un rôle différent : ici, on importe du code, pas juste un raccourci de nom). Ce n'est ni de l'héritage (une seule classe mère possible en PHP), ni une interface (un trait fournit une implémentation, pas seulement un contrat de méthodes à respecter).

```php
<?php
trait ResumeVentes
{
    public function totalVentes(): float
    {
        return array_sum($this->ventes);
    }
}

trait DetailVentesParCategorie
{
    public function ventesParCategorie(): array
    {
        return array_count_values(array_column($this->ventes, 'categorie'));
    }
}

class DepotVentes
{
    use ResumeVentes;
    use DetailVentesParCategorie;

    public function __construct(private array $ventes) {}
}

$depot = new DepotVentes([/* ... */]);
$depot->totalVentes();             // methode fournie par ResumeVentes
$depot->ventesParCategorie();      // methode fournie par DetailVentesParCategorie
```

| | Héritage | Interface | Trait |
|---|---|---|---|
| Fournit une implémentation | Oui | Non (contrat seulement) | Oui |
| Nombre utilisable par classe | Un seul parent | Plusieurs interfaces | Plusieurs traits |
| Instanciable seul | Non (mais la classe mère l'est) | Non | Jamais |

Un cas d'usage concret : une classe qui grossit trop (par exemple `DepotVentes` avec à la fois des méthodes de synthèse et des méthodes de détail groupé) peut être scindée par responsabilité en plusieurs traits, sans changer son API publique ni sa hiérarchie de classes : `$depot->totalVentes()` continue de fonctionner exactement pareil pour le code appelant, que la méthode vienne directement de la classe ou d'un trait importé.

> **Note :** contourner ainsi la limite d'héritage simple de PHP (une classe ne peut hériter que d'une seule classe mère) ne fait pas des traits un substitut à l'héritage : un trait ne définit pas de relation "est un" entre deux types, il partage seulement du code entre des classes qui n'ont pas forcément de lien de parenté.

## Injection de dépendances

Plutôt que de créer elle-même les objets dont elle a besoin (`new`), une classe peut les recevoir "de l'extérieur", en paramètres de son constructeur : c'est l'**injection de dépendances**. La classe qui les reçoit n'a pas besoin de savoir comment ces objets sont construits, seulement quel contrat (quelles méthodes) ils respectent.

```php
<?php
class ServiceNotification
{
    private Mailer $mailer;
    private Logger $logger;

    public function __construct(?Mailer $mailer = null, ?Logger $logger = null)
    {
        $this->mailer = $mailer ?? new SmtpMailer();  // valeur par défaut si rien n'est fourni
        $this->logger = $logger ?? new FileLogger();
    }
}

// usage normal : dépendances par défaut
$service = new ServiceNotification();

// pour les tests, ou un besoin ponctuel : dépendances remplacées explicitement
$service = new ServiceNotification(new MailerDeTest(), new LoggerEnMemoire());
```

Les paramètres nullables avec un repli `??` (voir [Les fonctions et méthodes les plus utiles](/?c=langages-de-programmation&s=php&p=methodes)) rendent chaque dépendance **optionnelle** : le code appelant peut soit laisser le comportement par défaut, soit fournir explicitement une implémentation différente, typiquement une version simulée (*mock*) dans un test automatisé, sans jamais toucher au code de `ServiceNotification` lui-même.

> **Note :** cette technique est ce qui rend une classe *testable* sans dépendre d'un vrai service externe (envoi d'email réel, écriture de vrais fichiers de log) à chaque exécution des tests.

---

## 📋 Récapitulatif

| | |
|---|---|
| **À retenir** | Une classe regroupe propriétés et méthodes ; `new` en crée une instance. Un namespace évite les collisions de noms entre modules. `extends` crée une relation « est un » : la fille hérite de la mère, peut redéfinir ses méthodes et appeler leur version d'origine avec `parent::`. Un trait partage du code entre classes sans passer par l'héritage. L'injection de dépendances reçoit les objets nécessaires en paramètre plutôt que de les créer soi-même. |
| **Outils utilisables** | `__construct`, propriétés typées, méthodes `static`, variable locale `static` (valeur mémorisée entre appels), `namespace`/`use`, traits (`trait`/`use`), `extends`/`parent::`, visibilité `protected`. |
| **Pièges à éviter** | Créer directement (`new`) les dépendances d'une classe plutôt que de les recevoir en paramètre : rend la classe difficile à tester isolément. Confondre un trait avec l'héritage : il ne crée aucune relation "est un" entre types. Confondre `static` sur une méthode (pas d'instance requise) et `static` sur une variable locale (valeur mémorisée entre appels) : même mot-clé, deux effets différents. Restreindre dans une classe fille la visibilité d'un membre hérité : erreur fatale au chargement. |
| **Bonnes pratiques** | Typer les propriétés pour qu'elles définissent un vrai contrat ; injecter les dépendances plutôt que de les instancier en dur, pour faciliter les tests ; scinder une classe trop volumineuse en traits par responsabilité, sans changer son API publique ; appeler `parent::` plutôt que recopier le code de la classe mère. |
