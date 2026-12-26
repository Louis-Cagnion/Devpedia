import { appState } from "./state.js";
import { createTag } from "./tags.js";
import {
    loadCategory,
    navigateToSubject,
    navigateToChapter,
    openGraphPage,
} from "./router.js";
import { GRAPH_PAGE_ID, GRAPH_URL, buildNavUrl } from "./nav-url.js";
import { createReaderControl } from "./reader-control.js";
import { t, tEntityLabel } from "./i18n.js";
import { CATEGORIES, UNKNOWN_COLOR } from "./category-identity.js";
import { createIcon } from "./icons.js";
import { createNavLink } from "./page-parts.js";
import { findCategory } from "./utils.js";

const SVG_NS = "http://www.w3.org/2000/svg";
// The switch of the dot marker: from the parent line down to the point of the path, 22px.
const SWITCH_SIZE = "22";
const SWITCH_PATH = "M1 0C1 11 21 11 21 22";

let categories = [];
let currentOutline = [];
let leftSidebarDiv = null;
let rightSidebarDiv = null;
let mobileMenuDiv = null;
let menuButton = null;

const desktopOpenState = { categoryId: null, subjectId: null };
const mobileOpenState = { categoryId: null, subjectId: null };

/**
 * @brief Returns a category's subjects, or its own chapters if it has none.
 *
 * @param {Object} category
 *
 * @returns {Array}
 */
function childrenOf(category) {
    return category.subjects ?? category.chapters ?? [];
}

/**
 * @brief Reports whether `entry` is a subject rather than a chapter.
 *
 * @param {Object} entry a subject or a chapter
 *
 * @returns {boolean}
 */
function isSubject(entry) {
    return Array.isArray(entry.chapters);
}

/**
 * @brief Builds an entry of the tree, a real link to its page.
 *
 * @param {string} className
 * @param {string} href
 * @param {string} label
 * @param {Object} state "shown": its page is the one displayed; "onPath": that page is under
 *   it; "isOpen": whether its list is unfolded, undefined without a list
 * @param {function()} onOpen
 *
 * @returns {HTMLAnchorElement}
 */
function createEntryLink(className, href, label, { shown, onPath, isOpen }, onOpen) {
    const link = createNavLink(href, onOpen, { class: className });
    link.append(createTag("span", { class: "sidebarLabel" }, { textContent: label }));
    if (shown) link.setAttribute("aria-current", "page");
    else if (onPath) link.setAttribute("aria-current", "true");
    if (isOpen !== undefined) link.setAttribute("aria-expanded", String(isOpen));
    return link;
}

/** @brief Builds the S which leads from a parent line to the point below and after it. */
function createSwitch() {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "sidebarSwitch");
    svg.setAttribute("width", SWITCH_SIZE);
    svg.setAttribute("height", SWITCH_SIZE);
    svg.setAttribute("viewBox", `0 0 ${SWITCH_SIZE} ${SWITCH_SIZE}`);
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", SWITCH_PATH);
    svg.append(path);
    return svg;
}

/**
 * @brief Builds the list of one level of the dot marker. The entry of the path gets the
 * switch, the ones above it carry the parent line down to it.
 *
 * @param {Array} entries subjects or chapters
 * @param {number} pathAt index of the entry of the path, -1 without one
 * @param {function(Object, number): HTMLElement[]} build gives an entry's link and, if it is
 *   unfolded, its own list
 *
 * @returns {HTMLUListElement}
 */
function createPointList(entries, pathAt, build) {
    const list = createTag("ul", { class: "sidebarPoints" });
    entries.forEach((entry, at) => {
        const item = createTag("li");
        item.append(...build(entry, at));
        if (at < pathAt)
            item.className = "feeds";
        if (at === pathAt) {
            item.className = "onPath";
            // Before the entry: the switches then read from the outer level inwards.
            item.prepend(createSwitch());
        }
        list.append(item);
    });
    return list;
}

/**
 * @brief Follows the link of a category or subject: shows its page, its list unfolded. On the
 * page already shown, there is nowhere to go: the list folds or unfolds instead.
 *
 * @param {{categoryId: string|null, subjectId: string|null}} openState
 * @param {"categoryId"|"subjectId"} key
 * @param {string} id
 * @param {Boolean} shown
 * @param {function()} navigate
 */
function followBranch(openState, key, id, shown, navigate) {
    if (shown) {
        openState[key] = openState[key] === id ? null : id;
        return;
    }
    openState[key] = id;
    navigate();
}

/** @brief Reports whether a chapter's page is the one displayed. */
function isChapterShown(categoryId, subjectId, chapter) {
    return appState.curCategory === categoryId
        && appState.curSubject === subjectId
        && appState.curPageId === chapter.id;
}

/**
 * @brief Builds a chapter's link, the current one with its position among its neighbours.
 *
 * @param {string} categoryId
 * @param {string|null} subjectId
 * @param {{id: string, label: string}} chapter
 * @param {number} at index of the chapter
 * @param {number} total chapters of its list
 *
 * @returns {HTMLAnchorElement}
 */
function createChapterLink(categoryId, subjectId, chapter, at, total) {
    const shown = isChapterShown(categoryId, subjectId, chapter);
    const link = createEntryLink(
        "sidebarChapterLink",
        buildNavUrl(categoryId, subjectId, chapter.id),
        chapter.label,
        { shown },
        () => navigateToChapter(categoryId, subjectId, chapter.id),
    );
    if (shown) {
        const position = t("sidebarPosition").replace("{n}", at + 1).replace("{total}", total);
        link.append(
            createTag("span", { class: "sidebarPosition" }, { textContent: position }));
    }
    return link;
}

/**
 * @brief Builds a subject's link and, if it is unfolded, the list of its chapters.
 *
 * @param {string} categoryId
 * @param {Object} subject
 * @param {{categoryId: string|null, subjectId: string|null}} openState
 * @param {function()} redraw rebuilds the tree
 *
 * @returns {HTMLElement[]}
 */
function createSubjectParts(categoryId, subject, openState, redraw) {
    const { id, chapters } = subject;
    const onPath = appState.curCategory === categoryId && appState.curSubject === id;
    const shown = onPath && appState.curPageId === id;
    const isOpen = chapters.length ? openState.subjectId === id : undefined;
    const link = createEntryLink(
        "sidebarSubjectLink",
        buildNavUrl(categoryId, id, id),
        tEntityLabel("subjectLabels", id, subject.label),
        { shown, onPath, isOpen },
        () => {
            followBranch(openState, "subjectId", id, shown,
                () => navigateToSubject(categoryId, id));
            redraw();
        },
    );
    if (!isOpen)
        return [link];
    const pathAt = chapters.findIndex(chapter => isChapterShown(categoryId, id, chapter));
    const list = createPointList(chapters, pathAt,
        (chapter, at) => [createChapterLink(categoryId, id, chapter, at, chapters.length)]);
    return [link, list];
}

/**
 * @brief Builds a category of the tree: its icon in its colour, its link and, if it is
 * unfolded, its subjects or chapters.
 *
 * @param {Object} category
 * @param {{categoryId: string|null, subjectId: string|null}} openState
 * @param {function()} redraw rebuilds the tree
 *
 * @returns {HTMLLIElement}
 */
function createCategoryItem(category, openState, redraw) {
    const { id } = category;
    const identity = CATEGORIES[id];
    const entries = childrenOf(category);
    const onPath = appState.curCategory === id;
    const shown = onPath && appState.curPageId === id;
    const isOpen = entries.length ? openState.categoryId === id : undefined;
    const link = createEntryLink(
        "sidebarCategoryLink",
        buildNavUrl(id, null, id),
        tEntityLabel("categoryLabels", id, category.label),
        { shown, onPath, isOpen },
        () => {
            followBranch(openState, "categoryId", id, shown, () => {
                openState.subjectId = null;
                loadCategory(id);
            });
            redraw();
        },
    );
    link.prepend(createIcon(identity?.icon ?? "generic"));
    if (entries.length) {
        const chevron = createIcon("chevron-right");
        chevron.classList.add("sidebarChevron");
        link.append(chevron);
    }
    const item = createTag("li", {
        class: "sidebarCategoryItem",
        style: `--category-color: ${identity?.color ?? UNKNOWN_COLOR}`,
    });
    item.append(link);
    if (!isOpen)
        return item;
    const pathAt = entries.findIndex(entry => isSubject(entry)
        ? onPath && appState.curSubject === entry.id
        : isChapterShown(id, null, entry));
    item.append(createPointList(entries, pathAt, (entry, at) => isSubject(entry)
        ? createSubjectParts(id, entry, openState, redraw)
        : [createChapterLink(id, null, entry, at, entries.length)]));
    return item;
}

/**
 * @brief Builds the category/subject/chapter tree into `container`, one category and one
 * subject unfolded at a time. The focus stays on the entry it was on.
 *
 * @param {HTMLElement} container
 * @param {{categoryId: string|null, subjectId: string|null}} openState
 */
function renderTree(container, openState) {
    const active = document.activeElement;
    const focused = active && container.contains(active) ? active.getAttribute("href") : null;
    const tree = createTag("ul", { class: "sidebarTree" });
    const redraw = () => renderTree(container, openState);
    categories
        .filter(category => category.id !== "acceuil")
        .forEach(category => tree.append(createCategoryItem(category, openState, redraw)));
    container.replaceChildren(tree);
    if (focused)
        [...tree.querySelectorAll("a")]
            .find(link => link.getAttribute("href") === focused)
            ?.focus({ preventScroll: true });
}

/**
 * @brief Builds the "on this page" outline (the current chapter's `##`-`######` headings) into
 * `container`.
 *
 * @param {HTMLElement} container
 */
function renderOutline(container) {
    container.innerHTML = "";
    if (!currentOutline.length)
        return;
    container.append(createTag("div", { class: "sidebarSectionTitle" }, { textContent: t("onThisPage") }));
    const ul = createTag("ul", { class: "pageOutlineList" });
    currentOutline.forEach(({ level, id, text }) => {
        const li = createTag("li", { class: `outline-h${level}` });
        const link = createTag("a", { href: `#${id}` }, { textContent: text });
        /* The browser's own "jump to fragment on click" never fires here (confirmed: even a
           bare `location.hash = id` assignment, with no click/router involved, doesn't scroll
           on this page) -- scrolled explicitly instead of relying on it. */
        link.addEventListener("click", (e) => {
            const target = document.getElementById(id);
            if (!target) return;
            e.preventDefault();
            target.scrollIntoView({ behavior: "smooth", block: "start" });
            history.pushState(null, "", `#${id}`);
        });
        li.append(link);
        ul.append(li);
    });
    container.append(ul);
}

/**
 * @brief Scrolls the desktop sidebar just enough to show the current page's entry (a long
 * subject's chapter list otherwise leaves it out of sight after a prev/next navigation).
 */
function scrollCurrentEntryIntoView() {
    leftSidebarDiv.querySelector('.sidebarTree [aria-current="page"]')
        ?.scrollIntoView({ block: "nearest" });
}

/**
 * @brief Builds the entries above the categories: home, the index of the site (on the home
 * page) and the global graph.
 *
 * @param {string} graphClass classes of the link to the graph
 *
 * @returns {HTMLUListElement}
 */
function createMenu(graphClass) {
    const openHome = () => loadCategory("acceuil");
    const list = createTag("ul", { class: "sidebarMenu" });
    [
        ["homeLink", "house", "home", "./", openHome],
        ["exploreLink", "layers", "exploreKnowledge", "./", openHome],
        [graphClass, "network", "graphPageTitle", GRAPH_URL, openGraphPage],
    ].forEach(([className, icon, textKey, href, onOpen]) => {
        const link = createNavLink(href, onOpen, { class: className });
        link.append(createIcon(icon), createTag("span", {}, { textContent: t(textKey) }));
        const item = createTag("li");
        item.append(link);
        list.append(item);
    });
    return list;
}

/** @brief Marks the menu entry of the page displayed; on a category's page, "Explorer". */
function markMenuLinks() {
    const page = appState.curPageId;
    const onCategory = page !== "acceuil"
        && appState.curCategory === page
        && Boolean(findCategory({ id: page }));
    const marks = {
        homeLink: page === "acceuil" ? "page" : null,
        exploreLink: onCategory ? "true" : null,
        graphLink: page === GRAPH_PAGE_ID ? "page" : null,
    };
    for (const root of [leftSidebarDiv, mobileMenuDiv]) {
        for (const [className, mark] of Object.entries(marks)) {
            const link = root.querySelector(`.sidebarMenu .${className}`);
            if (mark) link.setAttribute("aria-current", mark);
            else link.removeAttribute("aria-current");
        }
    }
}

function renderAll() {
    markMenuLinks();
    renderTree(leftSidebarDiv.querySelector(".sidebarTreeContainer"), desktopOpenState);
    scrollCurrentEntryIntoView();
    // Fonts that arrive afterwards move the entries down.
    document.fonts?.ready.then(scrollCurrentEntryIntoView);
    renderOutline(rightSidebarDiv.querySelector(".sidebarOutlineContainer"));
    renderTree(mobileMenuDiv.querySelector(".sidebarTreeContainer"), mobileOpenState);
    renderOutline(mobileMenuDiv.querySelector(".sidebarOutlineContainer"));
}

/**
 * @brief Opens or closes the drawer. Opened, it gets the focus on the entry of the page
 * displayed; closed with the focus inside, it gives it back to its button.
 *
 * @param {Boolean} open
 */
export function setMenuOpen(open) {
    const hadFocus = mobileMenuDiv.contains(document.activeElement);
    mobileMenuDiv.classList.toggle("visible", open);
    menuButton?.setAttribute("aria-expanded", String(open));
    if (open) {
        const entry = mobileMenuDiv.querySelector('[aria-current="page"]')
            ?? mobileMenuDiv.querySelector("a");
        entry.focus();
    } else if (hadFocus)
        menuButton?.focus();
}

/**
 * @brief Makes `button` open and close the drawer, which Escape, a click beside it and the
 * focus leaving it close too.
 *
 * @param {HTMLButtonElement} button
 *
 * @returns {HTMLElement} the scrim, to append right after the drawer
 */
export function initMenuDrawer(button) {
    menuButton = button;
    const isOpen = () => mobileMenuDiv.classList.contains("visible");
    button.setAttribute("aria-controls", mobileMenuDiv.id);
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", () => setMenuOpen(!isOpen()));
    document.addEventListener("keydown", (e) => {
        if (e.key !== "Escape" || !isOpen()) return;
        setMenuOpen(false);
        button.focus();
    });
    document.addEventListener("click", (e) => {
        // The path of the event, not the tree: the entry clicked may have been rebuilt since.
        const path = e.composedPath();
        if (!isOpen() || path.includes(mobileMenuDiv) || path.includes(button)) return;
        setMenuOpen(false);
        // A field or a link clicked beside the drawer keeps the focus it just got.
        if (!e.target.closest("a[href], button, input, label, [tabindex]"))
            button.focus();
    });
    mobileMenuDiv.addEventListener("focusout", (e) => {
        const next = e.relatedTarget;
        if (next && next !== button && !mobileMenuDiv.contains(next))
            setMenuOpen(false);
    });
    return createTag("div", { class: "menuScrim" });
}

/**
 * @brief Called after every page render with that page's heading outline.
 *
 * @param {Array<{level: number, id: string, text: string}>} outline
 */
export function setPageOutline(outline) {
    currentOutline = outline;
}

/**
 * @brief Re-syncs both sidebars (and the mobile menu) with the current page: only its own branch
 * starts expanded, everything else collapsed, and the outline is refreshed.
 */
export function syncSidebars() {
    desktopOpenState.categoryId = appState.curCategory;
    desktopOpenState.subjectId = appState.curSubject;
    mobileOpenState.categoryId = appState.curCategory;
    mobileOpenState.subjectId = appState.curSubject;
    renderAll();
}

/**
 * @brief Builds the desktop left/right sidebars and the mobile menu panel, none of them
 * attached to the document, and keeps `categories` for later re-renders.
 *
 * @param {Object} initialCategories
 *
 * @returns {{leftSidebar: HTMLElement, sidebarHead: HTMLElement, rightSidebar: HTMLElement,
 *   menuDiv: HTMLElement, floatingBar: HTMLElement|null}} "sidebarHead" is the top of the left
 *   column; the mobile read-aloud "floatingBar" is null with no Web Speech API
 */
export function initSidebars(initialCategories) {
    categories = initialCategories;

    leftSidebarDiv = createTag("nav", { class: "leftSidebar", "aria-label": t("mainMenu") });
    // js/nav.js puts the logo, search and language before the menu when the column shows.
    const sidebarHead = createTag("div", { class: "sidebarHead" });
    sidebarHead.append(createMenu("graphLink"));
    const sidebarScroll = createTag("div", { class: "sidebarScroll" });
    sidebarScroll.append(
        createTag("div", { class: "sidebarSectionTitle" }, { textContent: t("categories") }));
    sidebarScroll.append(createTag("div", { class: "sidebarTreeContainer" }));
    leftSidebarDiv.append(sidebarHead, sidebarScroll);

    rightSidebarDiv = createTag("aside", { class: "rightSidebar" });
    rightSidebarDiv.append(createTag("div", { class: "sidebarOutlineContainer" }));
    const desktopReaderControl = createReaderControl();
    if (desktopReaderControl)
        rightSidebarDiv.append(desktopReaderControl);

    mobileMenuDiv = createTag(
        "nav",
        { class: "menuDiv", id: "sidebarDrawer", "aria-label": t("mainMenu") },
    );
    mobileMenuDiv.append(createMenu("graphLink menuGraphLink"));
    mobileMenuDiv.append(createTag("div", { class: "sidebarSectionTitle" }, { textContent: t("categories") }));
    mobileMenuDiv.append(createTag("div", { class: "sidebarTreeContainer" }));
    mobileMenuDiv.append(createTag("div", { class: "sidebarOutlineContainer" }));

    /* Independent of .menuDiv (rather than living inside it): "Continuer après le bloc de
       code" must stay reachable without first reopening the hamburger menu. */
    let floatingBar = null;
    const mobileReaderControl = createReaderControl();
    if (mobileReaderControl) {
        floatingBar = createTag("div", { class: "readerFloatingBar" });
        floatingBar.append(mobileReaderControl);
    }

    return {
        leftSidebar: leftSidebarDiv,
        sidebarHead,
        rightSidebar: rightSidebarDiv,
        menuDiv: mobileMenuDiv,
        floatingBar,
    };
}
