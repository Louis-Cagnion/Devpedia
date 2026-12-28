# Devpedia

Devpedia is a website created to document, explain, and share my knowledge of various software development topics. The project helps me deepen my understanding through research and teaching, practice building modern web interfaces, and make this knowledge accessible to anyone interested in learning about the concepts and technologies I have explored.

Live at: https://louis-cagnion.github.io/Devpedia/

GitHub Pages serves the site files. The reader loads pre-generated audio on demand from the same commit in the GitHub repository. Local development serves audio from the checkout.

Deployed to GitHub Pages by `.github/workflows/pages.yml` on every push to `main`: a static-file deploy (`upload-pages-artifact` + `deploy-pages`), where `scripts/version-assets.js` adds `?v=<commit>` to the css, js and `structure/` addresses of the published copy (with an import map) so that a browser cache never mixes two deployments, with no Jekyll build step: the site is a JS SPA that fetches Markdown at runtime, so a Jekyll build isn't just unnecessary, it actively breaks on any file with the wrong Liquid-looking syntax.

## Table of contents

- [Content](#content)
- [Translations](#translations)
- [Running locally](#running-locally)
- [Content structure](#content-structure)
- [Knowledge graph](#knowledge-graph)
- [Interface](#interface)
- [Design](#design)
- [AI usage](#ai-usage)
- [Contributors](#contributors)

## Content

Chapters live under `content/`, grouped into 12 top-level categories, most split further into subjects (e.g. a language, a sub-topic). The full up-to-date tree is `structure/struct.json` (or the site's own sidebar); this section stays at the "what does each category cover" level rather than listing every chapter, so it doesn't go stale every time one is added:

- **Fundamentals**: absolute-beginner groundwork the rest of the site leans on, covering computing vocabulary and tooling (*Bases de l'informatique*: files, the terminal, an editor/IDE, keyboard shortcuts), algorithm analysis independent of implementation (*Algorithmes*: Big-O, comparison sorting), the math vocabulary the AI/Data Science chapters need, starting from zero (*Mathématiques*: functions, vectors, matrices, logarithms, probability, derivatives/gradients), and low-level 3D rendering built from scratch (*Graphisme*: raycasting, OBJ parsing, the Phong model, a GLFW/GLAD render loop, mesh editing)
- **Languages**: general-purpose programming languages: C, C++, PHP, Python, JavaScript, OCaml (functional, contrasted with the imperative style of the others); markup languages: HTML, CSS; shells: Bash (incl. cron scheduling), Zsh, PowerShell; and domain-specific languages: Regex, SQL. Data science/AI tooling for Python lives in its own cross-cutting category below, not under Python itself
- **Data**: data end to end, covering how a value is actually represented in memory (*Représentation des données*: integer overflow, IEEE 754 floats, text encodings, memory layout, pseudo-randomness), organizing it once it outgrows a single table (*Bases de données*: star schema, medallion architecture, bridge tables, warehouses vs. data lakes, indexes, ORMs, high-traffic patterns), the Python tooling for data science and classical ML (*Data Science*: NumPy, pandas, Matplotlib, Jupyter, scikit-learn), and extracting information from existing documents (*Traitement de documents*)
- **Security**: the major vulnerability families and secure development practices (*Cybersécurité*: OWASP Top 10, dependency/API/secrets security, WAF, HashiCorp Vault...), everything about a user's identity (authentication vs. authorization, sessions/tokens, OAuth2/OIDC/SSO, MFA), and offensive security (*Sécurité offensive*: low-level program execution, memory corruption, reverse engineering basics, privilege escalation, CTF)
- **Tests**: testing vocabulary (QA, ISTQB), the test pyramid and suite architecture, unit, integration and end-to-end tests, TDD, coverage, mocks, stubs and fakes, property-based and mutation testing, interface tests in a headless browser, and Node's built-in test runner
- **Infrastructure & DevOps**: data exchange between systems (APIs, HTTP, WebSocket, JSON, the cloud), containers (Docker: images, Dockerfiles, volumes/networking, Compose, security), Kubernetes (core concepts, services/ingress, ConfigMaps/Secrets, autoscaling/rolling updates), server administration, operating system internals (building one step by step), workflow automation (n8n), and CI/CD (the concept, Azure DevOps, pipeline YAML, vs. GitHub Actions)
- **Networks** covers IP addressing and routing, sockets and non-blocking I/O, peer-to-peer protocols, SSH tunnels and port forwarding.
- **Code Quality, Performance & Tools**: single responsibility and low coupling, avoiding repetition via indexed/dispatch structures, single source of truth (*Qualité et architecture du code*); language-agnostic optimization: profiling, avoiding fixed delays, cutting round trips, parallelism, cache locality/SIMD, never recomputing a result nothing could have changed (*Performance*); and Git, from everyday commands to its internal object model
- **AI**: neural network fundamentals through production LLM systems (gradient descent, CNN/RNN/Transformer architectures, PyTorch, prompt engineering, agents, RAG, monitoring, EU AI Act, chatbots), vision (OCR, document understanding, layout detection), voice synthesis, and game AI by imitation
- **Blockchain**: core concepts, Solidity, deploying and calling a smart contract, the blockchain networks, and backends on ICP
- **UI-UX**: interface design fundamentals for absolute beginners (visual hierarchy, color and contrast, typography, spacing/grid, Nielsen's heuristics, UX-level accessibility); each chapter redirects to the relevant CSS/HTML chapter for implementation
- **Project Management & Organization**: the human side of a software project, covering team roles, a project's lifecycle, writing an actionable ticket (*Organisation en entreprise*), and Agile/Scrum/Kanban methodologies (*Gestion de projet*)

Each chapter is a plain Markdown file, its title given by a regular `# Heading` at the top of the file (an optional `---`-fenced frontmatter block above it can carry build-time metadata, currently just `order`, used to sort chapters pedagogically). Markdown is rendered by a parser I wrote myself for this project (`js/parser.js`), rather than an existing library.

Security isn't confined to the Security category alone: it's also woven into whichever language chapter it concretely applies to (PHP's `securite.md` for the web attack taxonomy: CSRF, XSS, SQL injection, MITM, session hijacking...; command injection in Bash; buffer overflows in C; least-privilege database accounts in SQL), each cross-referencing the others rather than repeating the same explanation.

## Translations

`content/` is the French source of truth, translated by hand into `content-<lang>/`. `scripts/apply-variable-glossary.mjs` retrofits `scripts/variable-glossary.json`'s identifier renaming onto translated files with zero API calls, reusing the text-segmentation logic in `scripts/markdown-segmenter.mjs` (which splits a chapter into natural-language vs. code/markdown-syntax pieces so only the former ever gets rewritten). Currently translated (see `structure/languages.json`): English, Spanish, Portuguese (Brazil). The language switcher (`js/lang.js`) sits at the head of the left column from 1100px, on the top bar below.

## Running locally

Devpedia is a static site: no build step, and no dependency to install in the browser (the few libraries are vendored in `js/vendor/`). Because the app loads content as ES modules and fetches Markdown files at runtime, opening `index.html` directly (`file://`) won't work: serve the folder instead.

`scripts/dev.sh` regenerates `structure/struct.json` from `content/` (via `scripts/generate-struct.js`, see below) and the [knowledge graph](#knowledge-graph) data, then starts a local server, so the navigation is always in sync with whatever is on disk before you start working:

```bash
./scripts/dev.sh
```

then open `http://localhost:8000`. Node is only needed for that regeneration step (and the graph data also needs `npm install`, without which the committed files are kept); the site itself runs on plain static files. To skip the regeneration and serve as-is, use `python3 -m http.server` directly.

The tests run on Node's built-in runner, after `npm install`:

```bash
node --test tests/*.test.js
```

`scripts/capture-pages.mjs <output folder outside the repository>` takes reference screenshots of the five page templates, in every language and at five widths (Node 22+ and Chrome or Chromium).

Each category, subject and chapter has its own engraving, drawn by Codex: `python3 scripts/generate-illustrations.py` (Pillow and a logged-in `codex` needed) draws the pages of `scripts/illustrations/scenes.json` not drawn yet into `assets/illustrations/pages/`, and lists them in `structure/illustrations.json`, which the site reads. It stops at the first refusal and resumes where it was.

## Content structure

`structure/struct.json` describes the navigation tree (categories → subjects → chapters) and is generated from `content/`, not hand-edited. After adding, removing, or renaming a chapter/subject/category folder, regenerate it:

```bash
node scripts/generate-struct.js
```

A subject's own description page is the `.md` file inside its folder whose title (its `# Heading`) matches the folder name (e.g. `cpp.md` titled "C++" inside `content/Langages/C++/`); every other `.md` file in that folder becomes one of its chapters. A category with no subject subfolders, such as UI-UX or Blockchain, lists its `.md` files as chapters directly and takes its intro text from `description.md`. Nesting stops at exactly these 2 levels (category → subject → chapters): a subfolder inside a subject's own folder is silently ignored rather than erroring, see the comment above `buildCategory()` in `scripts/generate-struct.js`.

Ids are slugified from folder and file names, with diacritics transliterated: an accented folder name like `Représentation des données` yields `representation-des-donnees`, so it can be linked to from other chapters (`js/text.js`'s `slugify()`, shared between the browser and this script). Cross-chapter links are plain query strings (`?c=<category>&s=<subject>&p=<chapter>`, the `&s=` part only for categories that have subjects). Running `node scripts/generate-struct.js` validates every such link found in `content/` against the freshly built structure and throws (listing each broken link) if a rename leaves any dangling, so there is no silent breakage; a link using a category id listed in `js/legacy-category-redirects.js` (see "Interface" below) resolves to its new location instead of being reported broken.

A `[label](url)` written in a chapter renders as a real link: `js/parser.js` turns it into an `<a>` (external URLs open in a new tab; internal ones get a `contentLink` class), and `js/router.js` makes it actually navigate, reading `?c=&s=&p=` from the URL at startup, and intercepting a plain click on a `contentLink` to route through the SPA instead of reloading the page.

## Knowledge graph

A chapter's links to other chapters make a map of related notions, shown in two places:

- **On a chapter**, the folded "related notions" block draws its neighbours as one named cloud per category around it, with a second level on demand (60 chapters drawn at most) and the same links as a list, each chapter with its short description. Nothing is downloaded while it stays folded.
- **On its own page** (`?view=graph`, the "Knowledge graph" entry of the site menu), every chapter with one color per category: search, category filters, depth around the selected chapter, its description and an equivalent list.

Inside a graph's frame the mouse wheel zooms and dragging moves; on a touch screen, one finger still scrolls a chapter page and two fingers move its graph.

**Data**: `scripts/generate-graph.js` reads the links of the French chapters and writes `structure/graph.json` (chapters, linked pairs, positions computed with `d3-force`) and one `graph-desc-<lang>.json` per language (first paragraph of each chapter). Run it after any change to `content*/`, once every chapter exists in the four languages (`npm install` first):

```bash
node scripts/generate-graph.js
```

**Code**: `js/graph-*.js` (drawing on a canvas with the vendored D3 selection and zoom modules), `css/graph.css`, `css/graph-page.css`.

**Tests**: one test of `tests/generate-graph.test.js` fails when the committed graph files are older than the content. The deployment does not run the tests.

## Interface

Besides Markdown rendering, the site includes a few hand-built pieces worth knowing about if you're navigating the code:

- `js/nav.js`: builds the page. From 1100px, the logo, search and language switcher head the left column and there is no top bar; below, they share one top bar with the menu button
- `js/sidebar.js`: the left column (Home, Explore knowledge and Knowledge graph entries, then the category, subject and chapter tree) and the right column (on-page outline and read-aloud controls). Below 1100px the left column becomes a drawer, the outline folds under the page title (`js/page-outline.js`) and the reading controls move to a bar at the bottom of the window
- `js/page-home.js`, `js/page-section.js` and `js/page-index.js`: the home page (quick access, index of the categories) and the category and subject pages (title, chapter count, index), with the colour, icon and subject groups of `js/category-identity.js`
- `js/search.js`: search over every category, subject and chapter title, accent-insensitive, reached with Ctrl+K (Command+K on a Mac)
- `js/code-copy.js`: line numbers and a copy button on code blocks
- `js/reader.js` and `js/reader-control.js`: read-aloud of a page, from pre-generated audio (`scripts/generate-audio.mjs`) or the browser's speech synthesis. The page is cut into words only once the serif has arrived (3 seconds at most), so that a late font does not move each of them
- `js/page-art.js` and `assets/illustrations/`: the engravings of the home, category and subject pages, made from a generated PNG by `scripts/prepare-illustration.py` (needs Pillow)
- `js/icons.js` and `assets/icons/sprite.svg`: the icons of the interface, taken from Lucide, plus a few logos drawn for this site
- `js/lang.js`: language switcher, keeps you on the equivalent page after reloading in a new language
- `index.html` preloads (`modulepreload`) every module its entry scripts import, so that a slow phone asks for all of them at once; `tests/module-preload.test.js` names the list to keep when an import is added or removed
- `js/router.js`: besides SPA routing, a chapter page gets a breadcrumb and previous/next chapter links, at the top (hidden on a phone) and at the bottom. ArrowLeft/ArrowRight trigger the same previous/next navigation from the keyboard (mirrored in RTL), and so does a single-finger horizontal swipe on touch devices (swipe left for next, ignored inside a code block, table, chart or graph, or with a second finger down), both in `js/router-chapter-shortcuts.js`. A target (from a URL, a language switch, or a bookmark) that doesn't exist in the active language is resolved against English then French (`resolveAcrossLanguages`): the page renders in whichever language has it, with a translated notice, while the rest of the site stays in the language the reader picked
- `js/legacy-category-redirects.js`: when a top-level category is folded into another as a subject, its former id goes in `LEGACY_CATEGORY_REDIRECTS`, so that a link using it (a bookmark, an external link, a cross-chapter link) resolves to the new location, following the chain over several moves. The same file gives a subject to the chapters that the Networks category held before it had subjects. Shared by the browser router and the link validation of `scripts/generate-struct.js`
- `manifest.json` + `icons/` + the `apple-touch-icon`/`apple-mobile-web-app-*` tags in `index.html`: lets the site be added to a phone's home screen and launched in standalone mode (no browser chrome), notably needed on iOS for the lock-screen/Bluetooth media controls in `js/reader.js` to target the site instead of falling through to another app. `scripts/generate-favicon.mjs` and `scripts/generate-pwa-icons.mjs` write the icons from the `book-open` symbol of the sprite
- `js/i18n.js`: fixed interface texts are looked up by key in `structure/ui-strings.json` (one table per language) via `t(key)`; content translation (Markdown files) is separate and lives under `content-<lang>/`. A category's or subject's `label` in `struct-*.json` is its raw folder name (in French, see "Content structure" above), since a folder name must stay identical across languages; `tEntityLabel(kind, id, fallback)` looks up a translated label in the `categoryLabels`/`subjectLabels` tables and falls back to that raw name, so a category or subject can show a translated name before every chapter under it is translated

## Design

[DESIGN.md](DESIGN.md) describes the visual system: a dark petrol ground, ivory serif text, a turquoise accent for what can be acted on and gilded lines for structure.

`css/` is one file per concern: `init.css` (browser resets), `base.css` (fonts and `:root` colour tokens), `ornaments.css` (texture, frame, rules), `layout.css` (page grid), `navbar.css`, `sidebar.css`, `content.css`, `code.css`, `index-list.css`, `home.css`, `section.css`, `page-art.css` (illustrations), `reader.css`, `charts.css`, `graph.css`, `graph-page.css` and `responsive.css` (the bars and drawer below 1100px). The fonts (Source Serif 4 and JetBrains Mono) are hosted in `assets/fonts/` with their licences.

The serif is a subset of Source Serif 4, built by `scripts/subset-fonts.py`. When a text brings a character the subset lacks, `tests/fonts.test.js` fails and names it: put the two original `SourceSerif4Variable-*-4.005.woff2` files in a folder (from the git history of `assets/fonts/`, or from [Adobe's release](https://github.com/adobe-fonts/source-serif/releases) 4.005R), raise `REVISION` in the script, run it in a virtual environment holding `fonttools` and `brotli` with that folder as argument, then carry the new file names to `css/base.css`.

## AI usage

This project is developed in close collaboration with Claude Code (Anthropic's AI coding assistant): writing and reviewing content chapters in all four languages, implementing and refactoring site features, debugging build/audio-generation pipelines, and maintaining this README and the project's internal tracking files. Every AI-authored change is reviewed before being committed.

## Contributors

- Louis Cagnion ([@Louis-Cagnion](https://github.com/Louis-Cagnion))
