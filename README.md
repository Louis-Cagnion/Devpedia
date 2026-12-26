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
- **Infrastructure & DevOps**: data exchange between systems (APIs, HTTP, WebSocket, JSON, the cloud), containers (Docker: images, Dockerfiles, volumes/networking, Compose, security), Kubernetes (core concepts, services/ingress, ConfigMaps/Secrets, autoscaling/rolling updates), server administration, operating system internals (building one step by step), workflow automation (n8n), and CI/CD (the concept, Azure DevOps, pipeline YAML, vs. GitHub Actions)
- **Networks** covers IP addressing and routing, sockets and non-blocking I/O, peer-to-peer protocols, SSH tunnels and port forwarding.
- **Code Quality, Performance & Tools**: single responsibility and low coupling, avoiding repetition via indexed/dispatch structures, single source of truth (*Qualité et architecture du code*); language-agnostic optimization: profiling, avoiding fixed delays, cutting round trips, parallelism, cache locality/SIMD, never recomputing a result nothing could have changed (*Performance*); and Git, from everyday commands to its internal object model
- **AI**: neural network fundamentals through production LLM systems (gradient descent, CNN/RNN/Transformer architectures, PyTorch, prompt engineering, agents, RAG, monitoring, EU AI Act, chatbots), vision (OCR, document understanding, layout detection), voice synthesis, and game AI by imitation
- **UI-UX**: interface design fundamentals for absolute beginners (visual hierarchy, color and contrast, typography, spacing/grid, Nielsen's heuristics, UX-level accessibility); each chapter redirects to the relevant CSS/HTML chapter for implementation
- **Project Management & Organization**: the human side of a software project, covering team roles, a project's lifecycle, writing an actionable ticket (*Organisation en entreprise*), and Agile/Scrum/Kanban methodologies (*Gestion de projet*)

Each chapter is a plain Markdown file, its title given by a regular `# Heading` at the top of the file (an optional `---`-fenced frontmatter block above it can carry build-time metadata, currently just `order`, used to sort chapters pedagogically). Markdown is rendered by a parser I wrote myself for this project (`js/parser.js`), rather than an existing library.

Security isn't confined to the Security category alone: it's also woven into whichever language chapter it concretely applies to (PHP's `securite.md` for the web attack taxonomy: CSRF, XSS, SQL injection, MITM, session hijacking...; command injection in Bash; buffer overflows in C; least-privilege database accounts in SQL), each cross-referencing the others rather than repeating the same explanation.

## Translations

`content/` is the French source of truth, translated by hand into `content-<lang>/`. `scripts/apply-variable-glossary.mjs` retrofits `scripts/variable-glossary.json`'s identifier renaming onto translated files with zero API calls, reusing the text-segmentation logic in `scripts/markdown-segmenter.mjs` (which splits a chapter into natural-language vs. code/markdown-syntax pieces so only the former ever gets rewritten). Currently translated (see `structure/languages.json`): English, Spanish, Portuguese (Brazil). The language switcher lives in the navbar (`js/lang.js`).

## Running locally

Devpedia is a static site: no build step, and no dependency to install in the browser (the few libraries are vendored in `js/vendor/`). Because the app loads content as ES modules and fetches Markdown files at runtime, opening `index.html` directly (`file://`) won't work: serve the folder instead.

`scripts/dev.sh` regenerates `structure/struct.json` from `content/` (via `scripts/generate-struct.js`, see below) and the [knowledge graph](#knowledge-graph) data, then starts a local server, so the navigation is always in sync with whatever is on disk before you start working:

```bash
./scripts/dev.sh
```

then open `http://localhost:8000`. Node is only needed for that regeneration step; the site itself still runs on plain static files. To skip it and serve as-is, use `python3 -m http.server` directly.

## Content structure

`structure/struct.json` describes the navigation tree (categories → subjects → chapters) and is generated from `content/`, not hand-edited. After adding, removing, or renaming a chapter/subject/category folder, regenerate it:

```bash
node scripts/generate-struct.js
```

A subject's own description page is the `.md` file inside its folder whose title (its `# Heading`) matches the folder name (e.g. `cpp.md` titled "C++" inside `content/Langages/C++/`); every other `.md` file in that folder becomes one of its chapters. A category with no subject subfolders, such as UI-UX or Networks, lists its `.md` files as chapters directly and takes its intro text from `description.md`. Nesting stops at exactly these 2 levels (category → subject → chapters): a subfolder inside a subject's own folder is silently ignored rather than erroring, see the comment above `buildCategory()` in `scripts/generate-struct.js`.

Ids are slugified from folder and file names, with diacritics transliterated: an accented folder name like `Représentation des données` yields `representation-des-donnees`, so it can be linked to from other chapters (`js/text.js`'s `slugify()`, shared between the browser and this script). Cross-chapter links are plain query strings (`?c=<category>&s=<subject>&p=<chapter>`, the `&s=` part only for categories that have subjects). Running `node scripts/generate-struct.js` validates every such link found in `content/` against the freshly built structure and throws (listing each broken link) if a rename left any dangling, so there is no silent breakage; a link to a category folded away by a past reorganization resolves against `js/legacy-category-redirects.js` first (see "Interface" below) instead of being reported broken.

A `[label](url)` written in a chapter renders as a real link: `js/parser.js` turns it into an `<a>` (external URLs open in a new tab; internal ones get a `contentLink` class), and `js/router.js` makes it actually navigate, reading `?c=&s=&p=` from the URL at startup, and intercepting a plain click on a `contentLink` to route through the SPA instead of reloading the page.

## Knowledge graph

A chapter's links to other chapters make a map of related notions, shown in two places:

- **On a chapter**, the folded "related notions" block draws its neighbours as one named cloud per category around it, with a second level on demand (60 chapters drawn at most) and the same links as a list, each chapter with its short description. Nothing is downloaded while it stays folded.
- **On its own page** (`?view=graph`, the "Graph" link of the navbar), every chapter with one color per category: search, category filters, depth around the selected chapter, its description and an equivalent list.

Inside a graph's frame the mouse wheel zooms and dragging moves; on a touch screen, one finger still scrolls a chapter page and two fingers move its graph.

**Data**: `scripts/generate-graph.js` reads the links of the French chapters and writes `structure/graph.json` (chapters, linked pairs, positions computed with `d3-force`) and one `graph-desc-<lang>.json` per language (first paragraph of each chapter). Run it after any change to `content*/`, once every chapter exists in the four languages (`npm install` first):

```bash
node scripts/generate-graph.js
```

**Code**: `js/graph-*.js` (drawing on a canvas with the vendored D3 selection and zoom modules), `css/graph.css`, `css/graph-page.css`.

**Tests**: `node --test tests/*.test.js`; one of them fails when the committed graph files are older than the content. The deployment does not run them.

## Interface

Besides Markdown rendering, the site includes a few hand-built pieces worth knowing about if you're navigating the code:

- `js/sidebar.js`: left sidebar (category → subject → chapter tree) and right sidebar (on-page outline), merged into a single mobile menu below a breakpoint
- `js/search.js`: navbar search over every category/subject/chapter title, accent-insensitive
- `js/lang.js`: language switcher, keeps you on the equivalent page after reloading in a new language
- `js/router.js`: besides SPA routing, a chapter page gets a return button plus, when applicable, previous/next chapter buttons (stacked, arrow pinned to the outer edge, label wrapping instead of truncating); ArrowLeft/ArrowRight trigger the same previous/next navigation from the keyboard, mirroring the on-screen arrows (including in RTL), and so does a single-finger horizontal swipe on touch devices (swipe left for next, ignored inside a code block/table/chart/graph or with a second finger down), both in `js/router-chapter-shortcuts.js`. A target (from a URL, a language switch, or a stale bookmark) that doesn't exist in the active language is resolved against English then French (`resolveAcrossLanguages`) instead of failing: the page renders in whichever language actually has it, with a translated notice, while the rest of the site (chrome, other pages) stays in the language the reader picked
- `js/legacy-category-redirects.js`: when a top-level category is folded into another as a subject (a "Content" reorganization), its old id is added here (`LEGACY_CATEGORY_REDIRECTS`) so a link still using it (an old bookmark, an external link, an unrewritten cross-chapter link) keeps resolving to the new location, following the chain if that location was itself folded away again later. Shared as-is between the browser router and `scripts/generate-struct.js`'s link validation
- `manifest.json` + `icons/` + the `apple-touch-icon`/`apple-mobile-web-app-*` tags in `index.html`: lets the site be added to a phone's home screen and launched in standalone mode (no browser chrome), notably needed on iOS for the lock-screen/Bluetooth media controls in `js/reader.js` to target the site instead of falling through to another app
- `js/i18n.js`: fixed UI chrome (sidebar labels, search placeholder, return button, reader controls...) is looked up by key from `structure/ui-strings.json` (one table per language) via `t(key)`, instead of being hardcoded per language in each file; content translation (Markdown files) is unrelated and lives under `content-<lang>/`. A category's or subject's `label` in `struct-*.json` is always its raw folder name (in French, see "Content structure" above), since a folder name must stay identical across languages; `tEntityLabel(kind, id, fallback)` looks up a translated display label from `ui-strings.json`'s `categoryLabels`/`subjectLabels` tables and falls back to that raw name if none exists yet for the active language, so a category/subject can show a translated name in the sidebar, navbar, breadcrumb and search before every chapter under it is translated

## Design

`css/` is one file per concern: `init.css` (browser resets), `base.css` (`:root` design tokens, see below), `navbar.css`/`sidebar.css`/`content.css`/`reader.css` (per-area rules), `responsive.css` (breakpoints, kept separate rather than interleaved so a component's mobile/desktop variants aren't split across files), `charts.css` and `graph.css`. Fonts (Inter for body text, JetBrains Mono for code, Orbitron for the display accents below) load from Google Fonts via a single `<link>` in `index.html`.

The palette is Nord-derived (`--bg`, `--bg-elevated`, `--bg-elevated-2`, `--accent`, `--accent-strong`...), extended with `--bg-deep` (a near-black tone for the navbar/both sidebars, visually distinct from page content), `--accent-warm` (Nord's own Aurora orange, paired with the existing cyan `--accent` for a warm-to-cool accent) and `--font-display` (Orbitron, reserved for short labels and markers: never body text, which stays on Inter for legibility at length). Every page (home, category, subject, chapter alike) gets the same stylized treatment: a tiled starfield + warm/cool radial-gradient wash spanning the full viewport width behind the content (`body::before`, fixed), paragraphs/list items as a parallelogram panel (`clip-path`) rather than a plain rectangle, and a diamond marker (echoing the sidebar's own numbered category markers) that shrinks with heading depth on titles and with tree depth in the sidebar/outline.

## AI usage

This project is developed in close collaboration with Claude Code (Anthropic's AI coding assistant): writing and reviewing content chapters in all four languages, implementing and refactoring site features, debugging build/audio-generation pipelines, and maintaining this README and the project's internal tracking files. Every AI-authored change is reviewed before being committed.

## Contributors

- Louis Cagnion ([@Louis-Cagnion](https://github.com/Louis-Cagnion))
