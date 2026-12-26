/*
 * The page of a category or of a subject around the text of its Markdown file: title, number
 * of chapters and index, styled by css/section.css. Navigation actions are received as
 * parameters, so that nothing here imports router.js.
 */
import { createTag } from "./tags.js";
import { tEntityLabel } from "./i18n.js";
import { createIcon } from "./icons.js";
import { findSubject } from "./utils.js";
import { moveBottomNavToEnd } from "./page-parts.js";
import { CATEGORIES } from "./category-identity.js";
import {
    countChapters,
    createCategoryIndex,
    createChapterList,
    formatChapterCount,
    identityStyle,
} from "./page-index.js";

/**
 * @brief Puts the h1 in place of the title written in the Markdown: the translated name of the
 * category, with its icon and colour, or of the subject.
 *
 * @param {HTMLElement} body the .pageBody of the page
 * @param {Object} category
 * @param {Object|null} subject
 */
function replaceTitle(body, category, subject) {
    const written = body.querySelector(".pageTitle");
    const entry = subject ?? category;
    const kind = subject ? "subjectLabels" : "categoryLabels";
    const title = createTag(
        "h1",
        {class: "pageTitle sectionTitle", id: written?.id ?? entry.id},
    );
    if (!subject) {
        const identity = CATEGORIES[category.id];
        title.setAttribute("style", identityStyle(identity));
        title.append(createIcon(identity?.icon ?? "generic"));
    }
    title.append(createTag(
        "span",
        {},
        {textContent: tEntityLabel(kind, entry.id, entry.label)},
    ));
    written?.remove();
    body.prepend(title);
}

/**
 * @brief Turns the rendered text of a description into a category's or subject's page. Call
 * before the reading plan is built, since the title is replaced.
 *
 * @param {HTMLElement} pageDiv
 * @param {{category: Object, subject: Object|null, onSubject: function(Object),
 *   onChapter: function(Object)}} options `subject` is null for the category's own page; the
 *   actions take a subject or a chapter of the struct
 */
export function decorateSectionPage(pageDiv, {category, subject, onSubject, onChapter}) {
    replaceTitle(pageDiv.querySelector(".pageBody"), category, subject);
    if (subject) {
        const chapters = subject.chapters ?? [];
        pageDiv.append(createChapterList(category.id, subject.id, chapters, onChapter));
    } else {
        const count = formatChapterCount(countChapters(category));
        pageDiv.append(createTag("p", {class: "categoryMeta"}, {textContent: count}));
        // A list of chapters brings its own rule, above "Sommaire".
        if (category.subjects?.length)
            pageDiv.append(createTag("hr", {class: "rule-strong"}));
        pageDiv.append(createCategoryIndex(
            category,
            (_, subjectId) => onSubject(findSubject(category, subjectId)),
            onChapter,
        ));
    }
    moveBottomNavToEnd(pageDiv);
}
