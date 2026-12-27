/*
 * The page of a category or of a subject around the text of its Markdown file: title, number
 * of chapters and index, styled by css/section.css. Navigation actions are received as
 * parameters, so that nothing here imports router.js.
 */
import { createTag } from "./tags.js";
import { tEntityLabel } from "./i18n.js";
import { createIcon } from "./icons.js";
import { findSubject } from "./utils.js";
import { moveBottomNavToEnd, resetTitle } from "./page-parts.js";
import { CATEGORIES } from "./category-identity.js";
import { prependIllustration, prependPageArt } from "./page-art.js";
import {
    countChapters,
    createCategoryIndex,
    createChapterList,
    formatChapterCount,
    identityStyle,
} from "./page-index.js";

/**
 * @brief Rewrites the title of the page: the translated name of the category, with its icon
 * and colour, or of the subject.
 *
 * @param {HTMLElement} pageDiv
 * @param {Object} category
 * @param {Object|null} subject
 */
function rewriteTitle(pageDiv, category, subject) {
    const entry = subject ?? category;
    const kind = subject ? "subjectLabels" : "categoryLabels";
    const title = resetTitle(pageDiv, "sectionTitle");
    if (!subject) {
        const identity = CATEGORIES[category.id];
        title.setAttribute("style", identityStyle(identity));
        title.append(createIcon(identity?.icon ?? "generic"));
    }
    const name = tEntityLabel(kind, entry.id, entry.label);
    /* A subject's name stays bare text: the reading plan cuts it into the clauses its
       audio was recorded with, which a wrapping element would merge. */
    title.append(subject ? name : createTag("span", {}, {textContent: name}));
}

/**
 * @brief Turns the rendered text of a description into a category's or subject's page. Call
 * before the reading plan is built, since the title is rewritten.
 *
 * @param {HTMLElement} pageDiv
 * @param {{category: Object, subject: Object|null, onSubject: function(Object),
 *   onChapter: function(Object)}} options `subject` is null for the category's own page; the
 *   actions take a subject or a chapter of the struct
 */
export function decorateSectionPage(pageDiv, {category, subject, onSubject, onChapter}) {
    rewriteTitle(pageDiv, category, subject);
    const drawn = prependPageArt(pageDiv, [category.id, subject?.id].filter(Boolean).join("/"));
    if (!drawn && subject) prependIllustration(pageDiv, "desk", {className: "subjectArt"});
    else if (!drawn) prependIllustration(pageDiv, "library", {className: "categoryArt"});
    if (subject) {
        const chapters = subject.chapters ?? [];
        pageDiv.append(createChapterList(category.id, subject.id, chapters, onChapter));
    } else {
        const count = formatChapterCount(countChapters(category));
        pageDiv.append(createTag("p", {class: "categoryMeta"}, {textContent: count}));
        pageDiv.append(createCategoryIndex(
            category,
            (_, subjectId) => onSubject(findSubject(category, subjectId)),
            onChapter,
        ));
    }
    moveBottomNavToEnd(pageDiv);
}
