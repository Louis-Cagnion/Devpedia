---
order: 14
---

# Contact between two circles, then between a disc and a rectangle

In a game or a simulation, you often have to answer the question "are these two objects touching?": one ball against another ball, a round character against a wall. This chapter answers it for two **circles**, then for a **disc** and a **rectangle**, with a few additions and multiplications.

## The vocabulary of shapes and numbers

The examples use the Python language and its [functions](/?c=langages&s=python&p=fonctions) (named blocks of code that receive values and return one).

| Term | Meaning |
|---|---|
| Coordinates `(x, y)` | The two numbers that locate a point: `x` across, `y` in height. On a screen, `y` increases **downward** |
| Pixel (`px`) | The smallest dot of a screen, taken here as the unit of length |
| Circle | All the points at the same distance from one point, the **center** |
| Disc | The circle and its whole inside |
| Radius | The distance between the center and the edge; the **diameter** is two radii |
| Rectangle | A figure with four sides and four right angles; its sides are horizontal and vertical here |
| Square of a number | The number multiplied by itself: the square of 3 is `3 * 3 = 9` |
| Square root | The inverse operation, for a positive result: the square root of 9 is 3 (`math.sqrt` in Python) |
| Distance between two points | The length of the segment (the straight line) joining them |

## The distance between two centers

Let `dx` be the horizontal gap between the two centers (the difference of their `x`) and `dy` the vertical gap. These two gaps form the sides of the right angle of a **right triangle** (a triangle that has a right angle). The third side, the **hypotenuse**, joins the two centers directly.

```
  center A o---------------+
              \     dx     |
                 \         |
                    \      | dy
                   d   \   |
                          \|
                           o center B
```

The **Pythagorean theorem** says that the square of the hypotenuse equals the sum of the squares of the other two sides: `d * d = dx * dx + dy * dy`. The distance is therefore the square root of that sum. It is also the **norm** (the length) of the [vector](/?c=fondamentaux&s=mathematiques&p=vecteurs-et-produit-scalaire) `(dx, dy)`, the arrow going from one center to the other.

## When two circles touch

Two discs touch when the distance between their centers does not exceed the sum of their radii.

| Comparison between `d` and `ar + br` | Situation |
|---|---|
| `d` greater | The two discs are separated by empty space |
| `d` equal | They touch at a single point (counted here as a contact) |
| `d` smaller | They overlap |

A small disc entirely contained in a large one is therefore in contact with it too.

The following program calculates the distance, then compares. `True` and `False` are the two possible answers; the operator `<=` means "less than or equal to".

```python
import math  # the module (file of tools) of mathematical functions


def distance(ax, ay, bx, by):  # center a (ax, ay), center b (bx, by)
    dx = bx - ax               # horizontal gap between the centers
    dy = by - ay               # vertical gap between the centers
    return math.sqrt(dx * dx + dy * dy)  # root of the sum of squares


def circles_touch(ax, ay, ar, bx, by, br):        # ar and br: the radii
    return distance(ax, ay, bx, by) <= ar + br    # True or False


print(distance(0, 0, 30, 40))                     # gaps of 30 and 40
print(circles_touch(0, 0, 24, 30, 40, 24))        # 50 against 48
print(circles_touch(0, 0, 24, 28, 35, 24))        # about 44.8 against 48
```

Output:

```
50.0
False
True
```

### Doing without the square root

When the two numbers compared are positive or zero, comparing their squares gives the same answer as comparing them directly. `d <= total` thus becomes `dx * dx + dy * dy <= total * total`. The square root disappears: the calculation is shorter, and with integer coordinates it stays exact, without rounding.

### The pitfall of separate gaps

It is tempting to judge each gap on its own: "contact if the horizontal gap is small **or** if the vertical gap is small". The **absolute value** of a number, `abs` in Python, is that number without its sign (`abs(-5)` is 5). The `or` operator means "or": a single true condition is enough.

```python
def separate_gaps(dx, dy, total):                # wrong version
    return abs(dx) <= total or abs(dy) <= total  # "or": a single gap is enough


def by_distance(dx, dy, total):                # right version, no root
    return dx * dx + dy * dy <= total * total  # compares the squares


for dx, dy in [(10, 10), (500, 0), (0, 500), (40, 40)]:  # four positions
    print(dx, dy, separate_gaps(dx, dy, 48), by_distance(dx, dy, 48))
```

Output (in order: `dx`, `dy`, wrong answer, right answer):

```
10 10 True True
500 0 True False
0 500 True False
40 40 True False
```

The wrong version does not describe a disc, but two infinite bands crossing each other: an object at the same height and 500 px away is declared in contact. Replacing `or` with `and` (both conditions) is not enough either, because the area becomes a square, which still accepts the position `(40, 40)`, about 57 px away.

| Test | Area it describes around a center |
|---|---|
| Horizontal **or** vertical gap small | A cross |
| Horizontal **and** vertical gaps small | A square |
| Sum of the squared gaps small | A disc |

### The corner is not the center

Many tools locate an object by the **top left** corner of the square surrounding it (in a web page, the `left` and `top` properties), not by its center. To get the center, add half the width to `x` and half the height to `y`. Between two objects of the same size, this offset is identical and cancels out in the difference: the test on the corners then gives the right result. With different sizes, or against a rectangle, it becomes wrong.

## Disc against rectangle

The idea fits in one sentence: find the point of the rectangle **closest** to the center of the disc, then measure the distance to it.

The rectangle occupies an **interval** (all the values between two ends) in `x`, from `left` to `right`, and another in `y`, from `top` to `bottom`. Each coordinate of the center is handled separately: if it is inside the interval, keep it; otherwise, replace it with the nearest end. This operation is called **clamping** a value. It is written with `min` (the smaller of two numbers) and `max` (the larger).

| Position of the center | Coordinates changed | Point obtained |
|---|---|---|
| Inside the rectangle | None | The center itself, zero distance |
| Left or right | `x` | A point of a vertical side, facing the center |
| Above or below | `y` | A point of a horizontal side, facing the center |
| Diagonal | `x` and `y` | A corner |

All four cases come out of the same calculation, with no condition to write.

```
   center on the right (y kept)     center diagonal (x and y replaced)

   +-----------+                    +-----------+
   |           |                    |           |
   |           *------o             |           |
   |           |                    +-----------*
   +-----------+                                  \
                                                    \
                                                      o

   o: center of the disc    * : closest point of the rectangle
```

```python
def clamp(value, low, high):             # brings value back into [low, high]
    return max(low, min(high, value))    # first below high, then above low


def closest_point(cx, cy, left, top, right, bottom):
    px = clamp(cx, left, right)          # horizontal axis, alone
    py = clamp(cy, top, bottom)          # vertical axis, alone
    return px, py                        # a pair of coordinates


def disc_touches_rectangle(cx, cy, radius, left, top, right, bottom):
    px, py = closest_point(cx, cy, left, top, right, bottom)
    dx = cx - px                         # horizontal gap to the point found
    dy = cy - py                         # vertical gap to the point found
    return dx * dx + dy * dy <= radius * radius  # distance <= radius, squared


# rectangle: x from 100 to 200, y from 100 to 160
for center in [(150, 130), (220, 130), (150, 80), (230, 200)]:
    point = closest_point(*center, 100, 100, 200, 160)  # *: splits x and y
    touches = disc_touches_rectangle(*center, 24, 100, 100, 200, 160)
    print(center, point, touches)
```

Output (center, closest point, contact):

```
(150, 130) (150, 130) True
(220, 130) (200, 130) True
(150, 80) (150, 100) True
(230, 200) (200, 160) False
```

## Measuring the effect of a reference point error

Add the code below to the end of the previous program. It approaches a disc of radius 24 from the right and looks for the largest gap, that is, the space between the edge of the disc and the rectangle, for which a contact is still reported. A text between `"""` under the first line of a function documents it.

```python
RADIUS = 24                              # diameter: 48 px


def largest_gap(offset, reach):
    """Largest gap, in pixels, for which a contact is still reported."""
    gaps = []                            # list of the gaps declared "contact"
    for gap in range(0, 101):            # gap from 0 to 100 px, step of 1
        cx = 200 + RADIUS + gap          # disc to the right of the rectangle
        cy = 130                         # at mid-height
        x, y = cx - offset, cy - offset  # point taken as the center
        if disc_touches_rectangle(x, y, reach, 100, 100, 200, 160):
            gaps.append(gap)             # contact reported at this gap
    return max(gaps)                     # the largest of them


print(largest_gap(RADIUS, 2 * RADIUS))   # corner of the square, against diameter
print(largest_gap(0, 2 * RADIUS))        # exact center, against diameter
print(largest_gap(0, RADIUS))            # exact center, against radius
```

Output added to the previous one:

```
48
24
0
```

| Point taken as the center | Compared with | Contact reported up to a gap of |
|---|---|---|
| Top left corner of the square | Diameter | 48 px |
| Exact center | Diameter | 24 px |
| Exact center | Radius | 0 px: correct |

The two errors add up. A contact area that is too wide causes no error message: a measurement like this one reveals it.

## Many objects

Testing every pair becomes slow when there are many objects. You can first discard the pairs whose **bounding boxes** (the rectangles surrounding each shape) do not overlap, then apply the exact test to the others: see [Sort and sweep](/?c=fondamentaux&s=algorithmes&p=tri-puis-balayage).

## Pitfalls

| Pitfall | Consequence | Remedy |
|---|---|---|
| Gaps judged separately, joined by `or` | Contact declared over a whole cross | Sum of the squared gaps |
| Top left corner taken as the center | Contact area shifted | Add half the size |
| Diameter used instead of the radius | Contact reported at a distance | Check what each variable holds |
| Squared distance compared with a plain distance | Meaningless result | Square both sides |
| Fast movement between two frames | One object can pass through the other undetected | Split the movement into small steps |

## Best practices

| Practice | Reason |
|---|---|
| Convert to center and radius before any test | The formulas assume these two data |
| Compare squares | Shorter calculation, no root |
| Decide whether contact at a point counts (`<=` or `<`) | The same choice then applies everywhere |
| Test the edge cases: side, corner, center inside, object far away on one axis | They are the ones that reveal errors |

## Key Takeaways

- The distance between two centers is the square root of `dx * dx + dy * dy`.
- Two circles touch when this distance does not exceed the sum of the radii.
- For a rectangle, clamp each coordinate of the center to the rectangle's interval, then compare the distance to this point with the radius.
- Judging the gaps one by one describes a cross or a square, never a disc.
