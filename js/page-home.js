/*
 * The home page around the text of acceuil.md: wordmark, in-page reader, quick access and
 * index of the categories, styled by css/home.css. Navigation actions are received as
 * parameters, so that nothing here imports router.js.
 */
import { createTag } from "./tags.js";
import { t } from "./i18n.js";
import { createIcon } from "./icons.js";
import { GRAPH_URL, buildNavUrl } from "./nav-url.js";
import { appendWordmark, createNavLink } from "./page-parts.js";
import { createReaderControl } from "./reader-control.js";
import { scrollBehavior } from "./motion.js";
import {
    countChapters,
    createCategoryGrid,
    formatCategoryCount,
    formatChapterCount,
    listSiteCategories,
} from "./page-index.js";

// Where a beginner starts: category, subject and chapter.
const FIRST_CHAPTER = [
    "fondamentaux",
    "bases-de-l-informatique",
    "code-programmes-et-fichiers",
];

// Built once: each createReaderControl() adds listeners which are never removed.
let inlineReader = null;

/** @brief Scrolls to the index of the categories and puts the focus on its title. */
export function focusHomeIndex() {
    const title = document.querySelector("main .homeIndex h2");
    if (!title) return;
    title.focus({preventScroll: true});
    title.scrollIntoView({behavior: scrollBehavior(), block: "start"});
}

/**
 * @brief Builds the title of the page, the two-coloured name of the site.
 *
 * @param {string} id
 *
 * @returns {HTMLHeadingElement}
 */
function createTitle(id) {
    const title = createTag("h1", {class: "pageTitle homeTitle", id});
    appendWordmark(title);
    return title;
}

/**
 * @brief Builds the links to the first chapter, to the index below and to the graph.
 *
 * @param {{onChapter: function(string, string, string), onGraph: function()}} actions
 *
 * @returns {HTMLElement}
 */
function createQuickAccess({onChapter, onGraph}) {
    const list = createTag("ul", {class: "homeAccessList", role: "list"});
    [
        [
            "graduation-cap",
            "startWithBasics",
            buildNavUrl(...FIRST_CHAPTER),
            () => onChapter(...FIRST_CHAPTER),
        ],
        ["layers", "exploreKnowledge", "./", focusHomeIndex],
        ["network", "graphPageTitle", GRAPH_URL, onGraph],
    ].forEach(([icon, textKey, href, onOpen]) => {
        const link = createNavLink(href, onOpen, {class: "homeAccessLink"});
        link.append(createIcon(icon), createTag("span", {}, {textContent: t(textKey)}));
        const item = createTag("li");
        item.append(link);
        list.append(item);
    });
    const nav = createTag("nav", {class: "homeAccess", "aria-labelledby": "homeAccessTitle"});
    nav.append(
        createTag("h2", {id: "homeAccessTitle"}, {textContent: t("quickAccess")}),
        list,
    );
    return nav;
}

/**
 * @brief Builds the titled index of the categories, with how many there are and how many
 * chapters they hold.
 *
 * @param {function(string)} onCategory takes a category id
 *
 * @returns {HTMLElement}
 */
function createIndexSection(onCategory) {
    const title = createTag(
        "h2",
        {class: "indexTitle", id: "homeIndexTitle", tabindex: "-1"},
    );
    title.append(
        createIcon("layers"),
        createTag("span", {}, {textContent: t("exploreKnowledge")}),
    );
    const header = createTag("div", {class: "homeIndexHeader"});
    header.append(title);
    const categories = listSiteCategories();
    // Without categories, the grid says so: two zeros would add nothing.
    if (categories.length) {
        const chapters = categories.reduce(
            (sum, category) => sum + countChapters(category),
            0,
        );
        const counts = `${formatCategoryCount(categories.length)} · `
            + formatChapterCount(chapters);
        header.append(createTag("p", {class: "homeCounts"}, {textContent: counts}));
    }
    const section = createTag(
        "section",
        {class: "homeIndex", "aria-labelledby": "homeIndexTitle"},
    );
    section.append(header, createCategoryGrid(onCategory));
    return section;
}

/**
 * @brief Turns the rendered text of acceuil.md into the home page. Call before the reading
 * plan is built, since the title is replaced.
 *
 * @param {HTMLElement} pageDiv
 * @param {{onChapter: function(string, string, string), onCategory: function(string),
 *   onGraph: function()}} actions
 */
export function decorateHomePage(pageDiv, actions) {
    const body = pageDiv.querySelector(".pageBody");
    const written = body.querySelector(".pageTitle");
    const title = createTitle(written?.id ?? "devpedia");
    written?.remove();
    body.prepend(title);
    inlineReader ??= createReaderControl();
    if (inlineReader) {
        const slot = createTag("div", {class: "homeReader"});
        slot.append(inlineReader);
        pageDiv.append(slot);
    }
    pageDiv.append(
        createTag("hr", {class: "rule-strong"}),
        createQuickAccess(actions),
        createIndexSection(actions.onCategory),
    );
}
