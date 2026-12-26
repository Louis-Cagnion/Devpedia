/*
 * Outline of the page shown: its list in the right panel, its folding block under the title
 * below 1100px (css/sidebar.css), and the mark of the section on screen in both.
 */
import { createTag } from "./tags.js";
import { t } from "./i18n.js";
import { createIcon } from "./icons.js";
import { scrollBehavior } from "./motion.js";

// Room kept between the marked entry and the edge of the panel which scrolls to show it.
const PANEL_MARGIN = 16;
// Top margin of the observed area, large enough to hold every heading already passed.
const PASSED_MARGIN = 1000000;

let observers = [];
let watched = null;
// Entry chosen last: it stays marked at the end of the page, where its heading stops short.
let chosenId = null;

/**
 * @brief Scrolls the right panel, and it alone, just enough to show `link`. scrollIntoView()
 * would stop the page's own smooth scroll.
 *
 * @param {HTMLAnchorElement} link
 */
function keepInPanelView(link) {
    const panel = link.closest(".rightSidebar");
    if (!panel) return;
    const bounds = panel.getBoundingClientRect();
    const { top, bottom } = link.getBoundingClientRect();
    if (top < bounds.top)
        panel.scrollTop -= bounds.top - top + PANEL_MARGIN;
    else if (bottom > bounds.bottom)
        panel.scrollTop += bottom - bounds.bottom + PANEL_MARGIN;
}

/**
 * @brief Marks the entries of one heading, and no other, as the current location.
 *
 * @param {string|null} id of the heading, null to mark nothing
 */
function mark(id) {
    for (const link of document.querySelectorAll(".pageOutlineList a")) {
        if (link.getAttribute("href") !== `#${id}`)
            link.removeAttribute("aria-current");
        else if (link.getAttribute("aria-current") !== "location") {
            link.setAttribute("aria-current", "location");
            keepInPanelView(link);
        }
    }
}

/**
 * @brief Goes to a heading on a plain click on its entry, folding the block it was chosen in.
 * The browser's own jump to a fragment never fires on this page: scrolled explicitly.
 *
 * @param {MouseEvent} event
 * @param {string} id of the heading
 */
function followEntry(event, id) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    const block = event.target.closest("details");
    if (block) {
        block.open = false;
        block.querySelector("summary").focus({ preventScroll: true });
    }
    target.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
    history.pushState(null, "", `#${id}`);
    chosenId = id;
    mark(id);
}

/**
 * @brief Builds the list of links to the headings.
 *
 * @param {Array<{level: number, id: string, text: string}>} outline
 *
 * @returns {HTMLUListElement}
 */
function createOutlineList(outline) {
    const list = createTag("ul", { class: "pageOutlineList" });
    outline.forEach(({ level, id, text }) => {
        const link = createTag("a", { href: `#${id}` }, { textContent: text });
        link.addEventListener("click", event => followEntry(event, id));
        const item = createTag("li", { class: `outline-h${level}` });
        item.append(link);
        list.append(item);
    });
    return list;
}

/**
 * @brief Fills the outline of the right panel, left empty for a page without subheading.
 *
 * @param {HTMLElement} container
 * @param {Array<{level: number, id: string, text: string}>} outline
 */
export function renderOutline(container, outline) {
    container.replaceChildren();
    if (!outline.length) return;
    container.append(
        createTag("div", { class: "sidebarSectionTitle" }, { textContent: t("onThisPage") }),
        createOutlineList(outline),
    );
}

/**
 * @brief Puts the folding outline right under the title of the page, closed. Not editable: the
 * reading caret of the text steps over it.
 *
 * @param {HTMLElement} pageDiv
 * @param {Array<{level: number, id: string, text: string}>} outline
 */
function insertOutlineBlock(pageDiv, outline) {
    const block = createTag(
        "details",
        { class: "pageOutlineBlock", contenteditable: "false" },
    );
    const summary = createTag("summary");
    summary.append(
        createIcon("chevron-right"),
        createTag("span", {}, { textContent: t("onThisPage") }),
    );
    block.append(summary, createOutlineList(outline));
    const title = pageDiv.querySelector(".pageTitle");
    if (title) title.after(block);
    else pageDiv.querySelector(".pageBody").prepend(block);
}

/**
 * @brief Watches which section is on screen: the last one whose heading passed the upper
 * quarter of the window, or the last of all once the end of the page is reached.
 */
function watch() {
    observers.forEach(observer => observer.disconnect());
    observers = [];
    if (!watched) return;
    const { headings, end } = watched;
    const navbar = parseFloat(
        document.documentElement.style?.getPropertyValue("--navbar-height")) || 0;
    const line = navbar + (window.innerHeight - navbar) / 4;
    const passed = new Set();
    let atEnd = false;
    const update = () => {
        // A page which fits in the window shows its end without having been scrolled.
        const last = atEnd && window.scrollY > 0;
        const current = headings.filter(heading => passed.has(heading)).at(-1);
        mark(last ? chosenId ?? headings.at(-1).id : current?.id ?? null);
    };
    const onHeadings = new IntersectionObserver(entries => {
        for (const { target, isIntersecting } of entries) {
            if (isIntersecting) passed.add(target);
            else passed.delete(target);
        }
        update();
    }, { rootMargin: `${PASSED_MARGIN}px 0px ${line - window.innerHeight}px 0px` });
    headings.forEach(heading => onHeadings.observe(heading));
    const onEnd = new IntersectionObserver(entries => {
        atEnd = entries.at(-1).isIntersecting;
        if (!atEnd) chosenId = null;
        update();
    });
    onEnd.observe(end);
    observers = [onHeadings, onEnd];
}

/**
 * @brief Shows the outline of the page just rendered and follows the reader's place in it,
 * after forgetting the previous page. Call once the page is in the document.
 *
 * @param {HTMLElement} pageDiv
 * @param {Array<{level: number, id: string, text: string}>} outline empty for none
 */
export function showPageOutline(pageDiv, outline) {
    document.querySelector(".outlineEnd")?.remove();
    watched = null;
    chosenId = null;
    if (outline.length) {
        insertOutlineBlock(pageDiv, outline);
        // After the page, which lists and related notions still extend.
        const end = createTag("div", { class: "outlineEnd", "aria-hidden": "true" });
        pageDiv.after(end);
        const headings = outline.map(({ id }) => document.getElementById(id));
        if (typeof IntersectionObserver !== "undefined")
            watched = { headings, end };
    }
    watch();
}

// The line the headings are compared with moves with the height of the window.
window.addEventListener("resize", watch);
