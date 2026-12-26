/*
 * The index of a page: grids of categories and subjects, numbered list of chapters, styled by
 * css/index-list.css. Navigation actions are received as parameters, so that nothing here
 * imports router.js.
 */
import { appState } from "./state.js";
import { createTag } from "./tags.js";
import { t, tEntityLabel } from "./i18n.js";
import { createIcon } from "./icons.js";
import { buildNavUrl } from "./nav-url.js";
import { createNavLink } from "./page-parts.js";
import { CATEGORIES, SUBJECTS, UNKNOWN_COLOR } from "./category-identity.js";

// The home page is an entry of the struct, but no category.
const HOME_ID = "acceuil";
// Below this number of subjects, a group of one would tell nothing.
const GROUPED_FROM = 4;

/**
 * @brief Lists the categories of the site in the active struct.
 *
 * @returns {Object[]} appState.categories without the home page
 */
export function listSiteCategories() {
    return appState.categories.filter(category => category.id !== HOME_ID);
}

/**
 * @brief Counts the chapters of a category or subject.
 *
 * @param {{chapters?: Object[], subjects?: Object[]}} entry
 *
 * @returns {number} its own chapters and those of its subjects, description pages excluded
 */
export function countChapters(entry) {
    return (entry.subjects ?? []).reduce(
        (sum, subject) => sum + countChapters(subject),
        entry.chapters?.length ?? 0,
    );
}

/**
 * @brief Words a number of things in the active language, in the singular or the plural.
 *
 * @param {number} count a whole number, 0 or more
 * @param {string} keyStem of structure/ui-strings.json, before "One" or "Other"
 *
 * @returns {string}
 */
export function formatCount(count, keyStem) {
    // <html lang> is a BCP-47 tag, set by lang.js: 0 is singular in "fr" and "pt-BR".
    const rules = new Intl.PluralRules(document.documentElement.lang || "fr");
    const form = rules.select(count) === "one" ? "One" : "Other";
    return t(keyStem + form).replace("{n}", count);
}

/**
 * @brief Words a number of chapters in the active language.
 *
 * @param {number} count a whole number, 0 or more
 *
 * @returns {string} "1 chapitre", "168 chapitres"...
 */
export function formatChapterCount(count) {
    return formatCount(count, "chapterCount");
}

/**
 * @brief Words a number of categories in the active language.
 *
 * @param {number} count a whole number, 0 or more
 *
 * @returns {string} "1 catégorie", "12 catégories"...
 */
export function formatCategoryCount(count) {
    return formatCount(count, "categoryCount");
}

/**
 * @brief Builds the inline style which hands an entry's colours to the stylesheet.
 *
 * @param {{color?: string, accent?: string}|undefined} identity
 *
 * @returns {string}
 */
export function identityStyle(identity) {
    const accent = identity?.accent ? `; --icon-accent: ${identity.accent}` : "";
    return `--identity-color: ${identity?.color ?? UNKNOWN_COLOR}${accent}`;
}

/**
 * @brief Builds a grid of entries, each one a link: icon, name and short description.
 *
 * @param {{href: string, label: string, summary: string|undefined,
 *   identity: {color: string, accent?: string, icon: string}|undefined,
 *   onOpen: function()}[]} entries
 *
 * @returns {HTMLUListElement}
 */
function createGrid(entries) {
    // role: Safari drops the list semantics of a list without markers.
    const grid = createTag("ul", {class: "indexGrid", role: "list"});
    for (const { href, label, summary, identity, onOpen } of entries) {
        const link = createNavLink(href, onOpen, {class: "indexLink"});
        const text = createTag("span", {class: "indexText"});
        text.append(createTag("span", {class: "indexName"}, {textContent: label}));
        if (summary)
            text.append(createTag("span", {class: "indexSummary"}, {textContent: summary}));
        link.append(createIcon(identity?.icon ?? "generic"), text);
        const item = createTag("li", {class: "indexItem", style: identityStyle(identity)});
        item.append(link);
        grid.append(item);
    }
    return grid;
}

/**
 * @brief Builds the text which takes the place of an empty list.
 *
 * @param {string} key of structure/ui-strings.json
 *
 * @returns {HTMLParagraphElement}
 */
function createEmptyNotice(key) {
    return createTag("p", {class: "indexEmpty"}, {textContent: t(key)});
}

/**
 * @brief Builds the grid of the categories of the site, for the home page.
 *
 * @param {function(string)} onCategory takes a category id
 *
 * @returns {HTMLDivElement}
 */
export function createCategoryGrid(onCategory) {
    const index = createTag("div", {class: "pageIndex"});
    const categories = listSiteCategories();
    if (!categories.length) {
        index.append(createEmptyNotice("noResults"));
        return index;
    }
    // t() and not tEntityLabel(), which never reads the French tables.
    const summaries = t("categorySummaries");
    index.append(createGrid(categories.map(({ id, label }) => ({
        href: buildNavUrl(id, null, id),
        label: tEntityLabel("categoryLabels", id, label),
        summary: summaries[id],
        identity: CATEGORIES[id],
        onOpen: () => onCategory(id),
    }))));
    return index;
}

/**
 * @brief Splits a category's subjects into the groups of the identity table.
 *
 * @param {{id: string, subjects: Object[]}} category
 *
 * @returns {{title: string|null, subjects: Object[]}[]} a single group without title for a
 *   category without groups or with fewer than 4 subjects; no empty group
 */
function groupSubjects({ id, subjects }) {
    const groups = CATEGORIES[id]?.groups;
    if (!groups || subjects.length < GROUPED_FROM)
        return [{title: null, subjects}];
    const titles = t("groupLabels");
    const listed = new Set(groups.flatMap(group => group.subjects));
    return [
        ...groups.map(group => ({
            title: titles[group.id],
            subjects: subjects.filter(subject => group.subjects.includes(subject.id)),
        })),
        {
            title: t("otherSubjects"),
            subjects: subjects.filter(subject => !listed.has(subject.id)),
        },
    ].filter(group => group.subjects.length);
}

/**
 * @brief Builds the index of a category page: its subjects by group, or the numbered list of
 * its chapters when it has no subject.
 *
 * @param {{id: string, subjects?: Object[], chapters?: Object[]}} category
 * @param {function(string, string)} onSubject takes a category id and a subject id
 * @param {function(Object)} onChapter takes a chapter of the category
 *
 * @returns {HTMLElement}
 */
export function createCategoryIndex(category, onSubject, onChapter) {
    const { id: categoryId, subjects } = category;
    if (!subjects?.length)
        return createChapterList(categoryId, null, category.chapters ?? [], onChapter);
    const summaries = t("subjectSummaries");
    const index = createTag("div", {class: "pageIndex"});
    for (const group of groupSubjects(category)) {
        if (group.title) {
            const title = createTag("h2", {class: "indexTitle"});
            title.append(createTag("span", {}, {textContent: group.title}));
            index.append(title);
        }
        index.append(createGrid(group.subjects.map(({ id, label }) => ({
            href: buildNavUrl(categoryId, id, id),
            label: tEntityLabel("subjectLabels", id, label),
            summary: summaries[`${categoryId}/${id}`],
            identity: SUBJECTS[`${categoryId}/${id}`],
            onOpen: () => onSubject(categoryId, id),
        }))));
    }
    return index;
}

/**
 * @brief Builds the contents of a subject, or of a category without subject: every chapter
 * numbered, in one column.
 *
 * @param {string} categoryId
 * @param {string|null} subjectId
 * @param {{id: string, label: string}[]} chapters
 * @param {function(Object)} onChapter takes one of `chapters`
 *
 * @returns {HTMLDivElement} a sentence instead of the list when `chapters` is empty
 */
export function createChapterList(categoryId, subjectId, chapters, onChapter) {
    const identity = subjectId
        ? SUBJECTS[`${categoryId}/${subjectId}`]
        : CATEGORIES[categoryId];
    const index = createTag("div", {class: "pageIndex", style: identityStyle(identity)});
    if (!chapters.length) {
        index.append(createEmptyNotice("emptySubject"));
        return index;
    }
    const title = createTag("h2", {class: "indexTitle indexContents"});
    title.append(createTag("span", {}, {textContent: t("contents")}));
    const list = createTag("ol", {class: "indexList", role: "list"});
    chapters.forEach((chapter, at) => {
        const link = createNavLink(
            buildNavUrl(categoryId, subjectId, chapter.id),
            () => onChapter(chapter),
            {class: "indexRow"},
        );
        const chevron = createIcon("chevron-right");
        chevron.classList.add("indexChevron");
        link.append(
            createTag(
                "span",
                {class: "indexNumber", "aria-hidden": "true"},
                {textContent: String(at + 1)},
            ),
            createTag("span", {class: "indexName"}, {textContent: chapter.label}),
            chevron,
        );
        const item = createTag("li");
        item.append(link);
        list.append(item);
    });
    index.append(createTag("hr", {class: "rule-strong"}), title, list);
    return index;
}
