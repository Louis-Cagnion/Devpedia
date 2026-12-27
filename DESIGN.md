---
name: Devpedia
description: A programming reference read like an engraved book, at night.
colors:
  bg: "#04181d"
  bg-deep: "#020f13"
  bg-elevated: "#0a252b"
  bg-elevated-2: "#12353c"
  bg-hover: "#1a444c"
  border: "#6f8f8a"
  text: "#f3ead7"
  text-muted: "#c3bba9"
  accent: "#7cc7b2"
  accent-strong: "#8fdcc8"
  accent-contrast: "#04181d"
  accent-fill: "#17544c"
  gold: "#f0b866"
  gold-line: "#b98d4f"
  gold-strong: "#f2b705"
typography:
  display:
    fontFamily: "Devpedia Serif, Georgia, serif"
    fontSize: "clamp(2.5rem, 1.5rem + 4vw, 4.5rem)"
    lineHeight: 1.1
  title:
    fontFamily: "Devpedia Serif, Georgia, serif"
    fontSize: "clamp(2rem, 1.5rem + 1.5vw, 2.625rem)"
    lineHeight: 1.15
  section:
    fontFamily: "Devpedia Serif, Georgia, serif"
    fontSize: "1.75rem"
    lineHeight: 1.25
  body:
    fontFamily: "Devpedia Serif, Georgia, serif"
    fontSize: "1.125rem"
    lineHeight: 1.6
  code:
    fontFamily: "JetBrains Mono, SFMono-Regular, Consolas, Liberation Mono, monospace"
    fontSize: "1rem"
    lineHeight: "normal"
rounded:
  default: "6px"
  inline-code: "4px"
components:
  button:
    backgroundColor: "{colors.bg-deep}"
    textColor: "{colors.text-muted}"
    rounded: "{rounded.default}"
    padding: "0.5rem 0.9rem"
  button-hover:
    textColor: "{colors.accent}"
  field:
    backgroundColor: "{colors.bg-elevated-2}"
    textColor: "{colors.text}"
    rounded: "{rounded.default}"
    height: "44px"
  menu-current:
    backgroundColor: "{colors.accent-fill}"
    textColor: "{colors.text}"
    rounded: "{rounded.default}"
  inline-code:
    backgroundColor: "{colors.bg-elevated-2}"
    textColor: "{colors.accent-strong}"
    rounded: "{rounded.inline-code}"
    padding: "0.1em 0.35em"
---

# Design System: Devpedia

## Overview

A dark reference book: a woven petrol ground, ivory serif text, a gilded frame around the page and thin gilded lines between things. Turquoise marks what can be acted on; gold marks structure.

**Key Characteristics:**

- One dark theme.
- One serif family for titles and text, a monospace for code only.
- Lines and space part the entries of an index, not boxes.
- Each category and subject has its own colour and icon.

## Colors

The tokens are declared once, in `:root` of `css/base.css`.

### Primary

- **Turquoise** (`accent`): links, focus rings, hover, the book of the logo and "pedia". `accent-strong` is for inline code, emphasis and breadcrumb links.
- **Deep turquoise** (`accent-fill`): the current entry of a menu, under ivory text.

### Secondary

- **Gold** (`gold`): the frame and list markers. `gold-line` draws the separators, `gold-strong` the thick segment before a section title. `--accent-warm` has the same value as `gold` and colours the graph.

### Neutral

- **Grounds**: `bg` for the page, `bg-deep` for bars, code blocks, charts and floating menus, `bg-elevated` for quotes, table headers and hovered menu entries, `bg-elevated-2` for fields, `bg-hover` under a pointed result or option.
- **Ink**: `text` (ivory) and `text-muted`.
- **Outline** (`border`): fields, buttons and column edges.

### Identity

`js/category-identity.js` is the only table of the colour, icon and groups of each category and subject. A script passes the colour to the CSS as `--identity-color` or `--category-color`. A missing category takes `--text-muted` and the `generic` icon. Code colours come from `css/vendor/hljs-theme.css`, adjusted in `css/code.css`.

### Named Rules

**The Hex Rule.** `--bg-deep`, `--text`, `--text-muted`, `--accent` and `--accent-warm` stay written as `#rrggbb`: the graph canvas reads and mixes them channel by channel.

## Typography

**Text and titles:** Source Serif 4 (variable, roman and italic), falling back to Georgia. The site hosts a subset of it, weights 400 to 900, under the name `Devpedia Serif`: its licence reserves the word “Source” for the unmodified font.
**Code:** JetBrains Mono 400 and 500, whose box-drawing glyphs keep ASCII diagrams aligned. No ligatures.

Both are hosted in `assets/fonts/`, with `font-display: swap`. Until a serif file arrives, `Serif fallback Georgia` or `Serif fallback Noto` stands in: a local font scaled by `size-adjust` so that lines break at about the same places.

### Hierarchy

- **Display**: the home title only.
- **Title**: the `h1` of a page. Lines run to the full width of the column: no `text-wrap: balance`, which leaves a gap on the right.
- **Section**: `h2`; `h3` is 1.4rem, `h4` 1.2rem, `h5` and `h6` 1.125rem.
- **Body**: every text takes the whole frame, without a cap on the length of its lines.
- **Small**: 0.95rem for breadcrumb and summaries, 0.75rem for the search key hint.

## Layout

- **Columns** (from 1100px): left column, framed page, right column, centred beyond 1760px. Both side columns are `min(15rem, 22vw)`; from 1440px they are `min(17rem, 22vw)` on the left and `min(18rem, 22vw)` on the right. The home and graph pages drop the right column.
- **One column** (below 1100px): a top bar (menu, logo, search, language) on one row, the menu in a drawer, the outline folded under the title, the reading controls in a bottom bar.
- **Phone** (below 600px): tables become one card per row, the bottom bar keeps the main action and speed, the rest goes in a menu.
- **Low window** (from 1100px wide, under 40em high): the whole left column scrolls, logo and search staying at its top.
- **Frame**: `--frame-gap` is 8px, 12px from 600px; `--frame-corner` is 28px, 32px, 40px then 48px (from 600, 800 and 1100px) and is also the inner padding.
- **Index grids**: `auto-fit` columns, at most 1, 2 (600px), 3 (800px) and 4 (1440px), gap 1rem, minimum column 9.5rem.

`css/responsive.css` holds the bars and drawer; a component keeps its other breakpoints in its own file. Widths that depend on the room a component has use container queries.

## Elevation & Depth

The page is flat: depth comes from the darker or lighter ground and from lines. What floats over the page casts a shadow.

- **Menus, search results, drawer**: `0 8px 16px rgba(0, 0, 0, 0.4)`, with an outline.
- **Bottom reading bar**: `0 -4px 12px rgba(0, 0, 0, 0.4)`.
- **Graph menus**: `0 2px 4px rgb(0 0 0 / 40%), 0 12px 28px rgb(0 0 0 / 45%)`.

## Shapes

- **Radius**: `--radius` (6px) on fields, buttons, blocks and menus; 4px on inline code and the search key hint.
- **Frame** (`.ornateFrame`): the gilded drawing `assets/ornaments/frame.svg` painted as a border image, over a 2px gold border which shows if the file fails.
- **Rules**: `.rule` is a 1px `gold-line`; `.rule-strong` starts with a 4px `gold-strong` segment (`--rule-segment`, 2.5rem). Every title of a text or of an index (`h2` to `h6`) has the segment before it and the thin line after it; the `h1` of a page has neither.
- **Texture**: `assets/ornaments/grain.png` over the ground of `html`.

## Components

- **Icons**: symbols of `assets/icons/sprite.svg` (Lucide and a few drawn for this site; 24px grid, 2px round strokes, `currentColor`), built by `createIcon()` or `setIconLabel()` of `js/icons.js` and named there or in the identity table. Decorative: the element keeps a text or an `aria-label`. An icon never takes the click.
- **Logo**: the turquoise open book over "Dev" in ivory and "pedia" in turquoise; beside the name in a low window.
- **Buttons**: deep ground, outline, muted text; hover turns text and outline turquoise; the reading buttons are at half opacity when disabled.
- **Search field**: the box is the `<label>`; the ring is turquoise on focus; the key hint leaves when typing.
- **Sidebar tree**: a line joins the points of a level; the path to the current page takes the category colour.
- **Index entry**: icon in its identity colour, name, muted summary; underline on hover, inset focus ring.
- **Page outline**: entries indented by the depth of their heading; a turquoise bar and a raised ground mark the section on screen.
- **Related notions**: a link icon and a chevron on the bar; a round dot in the category colour before each group.
- **Table**: gilded lines between rows; a header with no column name is not shown.
- **Scrollbar**: a plain turquoise thumb on the deep ground.
- **Chapter row**: number outlined in the identity colour, title, chevron, a gilded line below.
- **Illustrations**: engravings in gold and petrol green on pure black, blended by `screen`; gold keeps to the light (lamp, edges, open pages), petrol draws the background, covers and diagrams. Home: the library; categories: its desk; subjects: the computer on a book, absent from a phone like the category band.
- **Code block**: deep ground, copy button over the first line, or above the code when it would hide some of it, line numbers that are never copied.
- **Charts and graph**: deep ground; the graph takes its colours from the tokens and the identity table.

## Do's and Don'ts

### Do:

- **Do** take colours, radius and fonts from the tokens of `css/base.css`.
- **Do** give touch targets 44px (`pointer: coarse`) and a visible 2px turquoise focus ring.
- **Do** keep interface texts in `structure/ui-strings.json`, in the four languages.
- **Do** mirror arrows and chevrons in right-to-left languages.
- **Do** read `scrollBehavior()` of `js/motion.js` before scrolling by script.
- **Do** carry a state by more than colour under `forced-colors: active`.

### Don't:

- **Don't** use a glyph or an emoji as an icon, nor an icon from outside the sprite.
- **Don't** add a row to the top bar, nor let a page scroll sideways.
- **Don't** rely on the `popover` attribute, which iOS 16 lacks.
- **Don't** load a font, a style or a library from another site.
