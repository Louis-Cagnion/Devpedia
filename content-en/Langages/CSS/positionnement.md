---
order: 4
---

# Positioning (position, z-index)

The `position` property fundamentally changes how an element is placed on the page: beyond the normal flow (each element one after another) already handled by [Flexbox](/?c=langages-de-balisage&s=css&p=flexbox) and [Grid](/?c=langages-de-balisage&s=css&p=grid).

## `static`: the default behavior

```css
div {
    position: static;   /* default value: follows the document's normal flow */
}
```

A `static` element completely ignores `top`/`left`/`right`/`bottom`: these properties only take effect on the other `position` values.

## `relative`: shifted from its original position

```css
div {
    position: relative;
    top: 10px;   /* shifted 10px DOWN from its normal position */
    left: 20px;  /* shifted 20px to the RIGHT */
}
```

> **Note:** the element keeps its original position **reserved** in the flow (the other elements don't move to compensate); only its visual display is shifted. `position: relative` is also very often used for a second purpose: defining a reference point for a child in `position: absolute` (see below).

## `absolute`: positioned relative to a positioned ancestor

```css
.conteneur {
    position: relative;   /* becomes the reference point */
}
.badge {
    position: absolute;
    top: 0;
    right: 0;                /* positioned in the top-right corner OF .conteneur */
}
```

An `absolute` element is removed from the normal flow (the other elements behave as if it no longer existed), and positioned relative to its nearest positioned ancestor (`relative`, `absolute`, `fixed`, or `sticky`); if there is none, relative to the **initial containing block**: a rectangle the size of the window, placed at the very top of the page, which scrolls with it.

> **Note (classic pitfall):** a `.badge { position: absolute; }` with **no** positioned ancestor is positioned relative to the initial containing block, not its apparent visual container: that's why `.conteneur { position: relative; }` almost systematically accompanies a child in `absolute`, even with no offset (`top`/`left`) on the container itself.

## `fixed`: positioned relative to the window, still while scrolling

```css
.bandeau-cookies {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
}
```

Stays in the same visual position **even while scrolling the page**, used for an always-visible menu, a notification banner, etc. Positioned relative to the browser window (*viewport*), not relative to an ancestor.

## `sticky`: a hybrid between `relative` and `fixed`

```css
.entete-tableau {
    position: sticky;
    top: 0;
}
```

Behaves like `relative` as long as the element is visible in its normal spot, then becomes `fixed` (stuck to the specified edge, here `top: 0`) as soon as scrolling would carry it out of view, typically used for a table header that stays visible while the content scrolls.

### A common styling touch for a `sticky` element: `backdrop-filter`

A semi-transparent `sticky` (or `fixed`) element stays on top of content that keeps scrolling underneath it; `backdrop-filter: blur(...)` blurs that content **behind** the element (never the element itself, unlike `filter: blur(...)`):

```css
.form-footer {
    position: sticky;
    bottom: 0;
    background-color: rgba(255, 255, 255, 0.7);   /* semi-transparent */
    /* blurs what scrolls BEHIND it, not the footer itself */
    backdrop-filter: blur(8px);
}
```

The result (called *glassmorphism*) lets the scrolling content underneath show through faintly, while keeping the footer's own text readable on top.

## `z-index`: managing overlap

```css
.modale {
    position: absolute;
    z-index: 100;    /* displayed ABOVE elements with a lower z-index */
}
.overlay {
    position: fixed;
    z-index: 50;
}
```

> **Note:** `z-index` only takes effect on an element that's **already positioned** (`relative`, `absolute`, `fixed`, or `sticky`): on a `static` element, `z-index` is simply ignored. A higher `z-index` value displays over a lower one, but only when compared to elements that share the same "stacking context" (a group of elements compared against each other for overlap; a positioned element with a `z-index`, an opacity below 1, or a transform creates a new context for its own children: their `z-index`es are compared among themselves there, never directly to those outside it); a detail that explains certain cases where a very high `z-index` isn't enough to get above an apparently lower-priority element.

## An ancestor with `transform`/`filter` also redefines a `fixed` descendant's reference

The note on `z-index` above mentions that an ancestor with `transform` (or `filter`/`will-change`) creates a new stacking context. That same ancestor has a second, independent effect: it also becomes the geometric reference point (*containing block*) for its `position: fixed` descendants, which then stop being positioned relative to the window.

```css
.animated-ancestor {
    transform: translateX(0);   /* even a "neutral" transform triggers this */
}
.menu {
    position: fixed;
    top: 0;
    right: 0;   /* expected: the top-right corner of the WINDOW... */
    /* ...but becomes the top-right corner of .animated-ancestor instead */
}
```

> **Pitfall:** forgetting that `transform`/`filter`/`will-change` on an ancestor breaks a descendant's usual `fixed` positioning, tying it to that ancestor instead of the window: a distinct effect from the stacking-context change already seen above, which affects the same CSS property but for a different reason.
>
> **Best practice:** if a `fixed` menu/panel needs to stay positioned relative to the window despite an animated ancestor, reparent it directly under `<body>` (via JavaScript, or by placing it there in the HTML) rather than leaving it under that ancestor.

---

## 📋 Summary

| | |
|---|---|
| **Key Points** | `position` changes how an element is placed: `static` (default, normal flow), `relative` (shifted, spot reserved), `absolute` (removed from flow, relative to a positioned ancestor), `fixed` (relative to the window), `sticky` (relative/fixed hybrid). `z-index` manages overlap, but only between positioned elements. |
| **Available Tools** | `position`, `top`/`right`/`bottom`/`left`, `z-index`, `backdrop-filter: blur()` for a semi-transparent `sticky`/`fixed` element. |
| **Pitfalls to Avoid** | An `absolute` with no `relative` ancestor is positioned relative to the initial containing block (the size of the window), not the expected visual container; `z-index` is ignored on a `static` element; an ancestor with `transform`/`filter` breaks a descendant's usual `fixed` positioning. |
| **Best Practices** | Always set `position: relative` on the container of an `absolute` child, even with no offset of its own on that container. Reparent under `<body>` a `fixed` panel that needs to stay relative to the window despite an animated ancestor. |
