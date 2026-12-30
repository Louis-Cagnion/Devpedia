---
order: 11
---

# HTMLElements

An `HTMLElement` is the JavaScript representation of an [HTML](/?c=langages-de-balisage&s=html&p=html) tag in the DOM. Every tag (`<div>`, `<p>`, `<a>`...) becomes an `HTMLElement` object that can be accessed and manipulated in JavaScript.

```javascript
const div = document.querySelector('div');
// div is now an HTMLElement object
```

---

## Creating and inserting elements

**`document.createElement`** creates a new HTML element without inserting it into the page.
```javascript
const p = document.createElement('p');
```

**`append`** inserts one or more elements (or text) at the end of a parent element's content.
```javascript
document.body.append(p);
document.body.append('plain text', p, otherElement);
```

**`prepend`** inserts one or more elements (or text) at the **start** of a parent element's content.
```javascript
parent.prepend(p);
parent.prepend('plain text', p, otherElement);
```

**`insertAdjacentHTML`** inserts raw HTML at a precise position around an element, without overwriting existing content.
```javascript
element.insertAdjacentHTML('beforebegin', "<p>before the element</p>");
element.insertAdjacentHTML('afterbegin',  "<p>at the start of the content</p>");
element.insertAdjacentHTML('beforeend',   "<p>at the end of the content</p>");
element.insertAdjacentHTML('afterend',    "<p>after the element</p>");
```

> **Pitfall (security):** like `innerHTML` (see below), `insertAdjacentHTML` interprets its argument as HTML: inserting user-provided data into it without escaping it opens an XSS flaw (see [Security](/?c=langages-de-programmation&s=php&p=securite), same principle).
>
> **Best practice:** never pass unescaped user data to `insertAdjacentHTML`/`innerHTML`; use `createElement` + `textContent` when the content comes from the user.

**`remove`** removes the element from the DOM.
```javascript
p.remove();
```

**`replaceWith`** replaces the element with one or more other elements.
```javascript
p.replaceWith(otherElement);
```

---

## Accessing existing elements

**`querySelector`** returns the first element matching the given [CSS](/?c=langages-de-balisage&s=css&p=css) selector, or `null` if none exists.
```javascript
const title = document.querySelector('h1');
const div = document.querySelector('.my-class');
const link = document.querySelector('#my-id a');
```

**`querySelectorAll`** returns every matching element as a `NodeList` (array-like).
```javascript
const paragraphs = document.querySelectorAll('p');
paragraphs.forEach(p => console.log(p.textContent));
```

**`getElementById`**, **`getElementsByClassName`**, **`getElementsByTagName`** are older, less flexible alternatives to `querySelector`.
```javascript
document.getElementById('my-id');
document.getElementsByClassName('my-class');  // HTMLCollection (live)
document.getElementsByTagName('p');           // HTMLCollection (live)
```

> **Pitfall:** an `HTMLCollection` (returned by `getElementsByClassName`/`getElementsByTagName`) is **live**: it updates automatically as the DOM changes, unlike the `NodeList` returned by `querySelectorAll` (frozen at the time of the call). Modifying the DOM (adding/removing matching elements) **while** iterating over a live collection can therefore skip or revisit elements unexpectedly.
>
> **Best practice:** prefer `querySelectorAll` whenever you plan to modify the page while iterating over the collection.

---

## Attributes

**`setAttribute`** adds or modifies an attribute.
```javascript
element.setAttribute('class', 'my-class');
element.setAttribute('href', 'https://example.com');
```

**`getAttribute`** returns an attribute's value, or `null` if it doesn't exist.
```javascript
element.getAttribute('class'); // 'my-class'
```

**`removeAttribute`** removes an attribute.
```javascript
element.removeAttribute('class');
```

**`hasAttribute`** checks whether an attribute exists on the element.
```javascript
element.hasAttribute('class'); // true or false
```

---

## CSS classes

**`classList`** is an object dedicated to managing an element's CSS classes, more reliable than `className` for manipulating classes individually.

```javascript
element.classList.add('new-class');       // adds
element.classList.remove('old-class');    // removes
element.classList.toggle('active');       // adds if absent, removes if present
element.classList.contains('my-class');   // true or false
element.classList.replace('old', 'new');  // replaces
```

**`className`** gives access to all classes as a string. Use with caution: assigning to it replaces **all** existing classes.
```javascript
element.className;               // 'class1 class2'
element.className = 'new';       // ⚠️ overwrites everything
```

---

## Content

**`textContent`** accesses an element's text content (all child tags ignored). Assigning a value replaces the entire content with plain text: any HTML tags present are escaped and displayed as-is, never interpreted.
```javascript
element.textContent;              // 'My text'
element.textContent = 'New';      // replaces all content with text
```

**`innerHTML`** accesses the element's inner HTML content as a string. Assigning a value **replaces** the entire existing content and interprets HTML tags.
```javascript
element.innerHTML;                        // '<strong>My text</strong>'
element.innerHTML = '<em>New</em>';       // ⚠️ overwrites everything, interprets HTML
```

> **Pitfall (security):** assigning untrusted user data to `innerHTML` is a classic XSS flaw: the content is interpreted as real, executable HTML/JavaScript, not as text.
>
> **Best practice:** prefer `textContent` over `innerHTML` whenever the expected content is plain text; it stays safe by default, since it never interprets its content.

---

## Style

**`style`** gives access to the element's inline styles. CSS properties are written in **camelCase** (no hyphen).
```javascript
element.style.color = 'red';
element.style.backgroundColor = 'blue';  // background-color in CSS
element.style.fontSize = '1.2rem';       // font-size in CSS
element.style.borderLeft = '2px solid grey'; // border-left in CSS
```

---

## Navigating the DOM

From an element, you can access its neighbors and its hierarchy.

**`parentElement`** returns the direct parent element.
```javascript
element.parentElement;
```

**`children`** returns the direct child elements (not text nodes) as an `HTMLCollection`.
```javascript
element.children;       // [div, p, span...]
element.children[0];    // first child
```

**`firstElementChild`** and **`lastElementChild`** return the first and last child element.
```javascript
element.firstElementChild;
element.lastElementChild;
```

**`nextElementSibling`** and **`previousElementSibling`** return the next or previous sibling.
```javascript
element.nextElementSibling;
element.previousElementSibling;
```

---

## Checking an element's type

**`tagName`** returns the tag name in uppercase.
```javascript
element.tagName; // 'DIV', 'P', 'SPAN'...
```

**`instanceof`** checks whether the element belongs to a specific DOM interface.
```javascript
element instanceof HTMLAnchorElement;  // true if it's an <a>
element instanceof HTMLImageElement;   // true if it's an <img>
```

---

## Dimensions and position

An element is a **box** made of the content, the `padding` (inner margin), the border, then the `margin` (outer margin): see [the box model](/?c=langages&s=css&p=box-model). All the measurements below are in pixels.

| Property | Returns |
|---|---|
| `clientWidth` / `clientHeight` | Inner size: content + padding, without the border or the element's scrollbar |
| `offsetWidth` / `offsetHeight` | Outer size: content + padding + border + the element's scrollbar |
| `clientLeft` / `clientTop` | Thickness of the left / top border |
| `offsetLeft` / `offsetTop` | Distance from the element's outer edge to the nearest [positioned](/?c=langages&s=css&p=positionnement) ancestor; without such an ancestor, to the corner of the page |
| `getBoundingClientRect()` | An object `{ width, height, top, left, right, ... }`: size and position relative to the window |

The following example measures a 50-pixel block surrounded by a 1-pixel border, alone at the start of a page.

```html
<div id="box"></div>  <!-- an empty block -->
```

```css
#box {
    width: 50px;          /* content width */
    height: 20px;         /* content height */
    border: 1px solid;    /* 1-pixel border on all four sides */
}
```

```javascript
const box = document.querySelector("#box");     // the element to measure

box.clientWidth;                   // 50: without the border
box.offsetWidth;                   // 52: 50 + 1 on the left + 1 on the right
box.clientLeft;                    // 1: thickness of the left border
box.offsetLeft;                    // 8: the default margin of <body>
box.getBoundingClientRect().left;  // 8: distance to the left edge of the window
```

These measurements hold a few surprises.

| Situation | Effect on the measurement |
|---|---|
| `padding: 5px` added to the block | `clientWidth` is 60 and `offsetWidth` 62 |
| `box-sizing: border-box` (the border is included in `width`) | `clientWidth` is 48 and `offsetWidth` 50 |
| Element with `display: none` (not displayed) | `clientWidth` and `offsetWidth` are 0 |
| Inline element, such as a `<span>` | `clientWidth` is 0 |
| `transform: scale(2)` (visual enlargement) | `offsetWidth` stays at 52, `getBoundingClientRect().width` is 104 |

### The window width and the scrollbar

| Expression | Width returned |
|---|---|
| `window.innerWidth` | The window, **vertical scrollbar included** when there is one |
| `document.documentElement.clientWidth` | The space actually visible, without that bar (`documentElement` is the `<html>` element) |

### Keeping an `absolute` element inside the window

For an element with [`position: absolute`](/?c=langages&s=css&p=positionnement), `left` is counted from its positioned ancestor, not from the window. Capping `left` at the window width alone therefore lets it overflow by the value of that offset, and a horizontal scrollbar appears.

```javascript
// "area": ancestor with position: relative, no border; "pawn": absolute child
const area = document.querySelector("#area");
const pawn = document.querySelector("#pawn");

const width = document.documentElement.clientWidth;    // visible space
const offset = area.getBoundingClientRect().left;      // left edge of the area
const maximum = width - offset - pawn.offsetWidth;     // largest left allowed

// Math.min keeps the smallest value: the wanted position (here 5000) is capped
pawn.style.left = `${Math.min(5000, maximum)}px`;
```

With an 800-pixel window, an area starting at 38 pixels and a 50-pixel pawn, capping at `800 - 50` places the right edge of the pawn at 838 pixels. Subtracting the offset too places it at 800.

## Pitfalls

| Pitfall | Why it is a problem | What to do |
|---|---|---|
| Assigning unescaped user data to `innerHTML`/`insertAdjacentHTML` | XSS flaw | `textContent`, or `createElement` + `textContent` |
| Modifying a live `HTMLCollection` while iterating over it | Elements are skipped or revisited | `querySelectorAll` |
| Taking `offsetWidth` for the inner width | The border is counted too | `clientWidth` |
| Measuring an element with `display: none` | The measurement is 0 | Measure once the element is displayed |
| Capping an `absolute` element at the window width | The offset of the positioned ancestor makes it overflow | Subtract that offset |
| Taking `window.innerWidth` for the visible space | The scrollbar is included | `document.documentElement.clientWidth` |

## Best practices

| Best practice | Why |
|---|---|
| Prefer `textContent` to `innerHTML` whenever the content is plain text | The content is never interpreted |
| Prefer `querySelectorAll` (frozen) to `getElementsByClassName`/`getElementsByTagName` (live) if the DOM is modified during iteration | The list does not change under the loop |
| Choose the measurement according to the need: `clientWidth` inside, `offsetWidth` border included, `getBoundingClientRect` on screen | Each counts different parts of the box |

## Key Takeaways

| | |
|---|---|
| **Key takeaways** | An `HTMLElement` represents an [HTML](/?c=langages-de-balisage&s=html&p=html) tag that can be manipulated in JavaScript: create it (`createElement`), select it (`querySelector`), modify its content (`textContent`/`innerHTML`), its attributes, its classes or its style, and measure its box (`clientWidth` without the border, `offsetWidth` with it). |
| **Tools you can use** | `querySelector`/`querySelectorAll`, `classList`, `setAttribute`/`getAttribute`, `clientWidth`/`offsetWidth`, `getBoundingClientRect`. |

## Resources

- [MDN (*Mozilla Developer Network*, the web's reference documentation): HTMLElement](https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement)
- [MDN: Document.querySelector](https://developer.mozilla.org/en-US/docs/Web/API/Document/querySelector)
- [MDN: Element.classList](https://developer.mozilla.org/en-US/docs/Web/API/Element/classList)
- [MDN: Element.setAttribute](https://developer.mozilla.org/en-US/docs/Web/API/Element/setAttribute)
- [MDN: insertAdjacentHTML](https://developer.mozilla.org/en-US/docs/Web/API/Element/insertAdjacentHTML)

