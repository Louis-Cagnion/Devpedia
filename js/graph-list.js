/*
 * Text around a graph: the list of linked chapters and the card of the chosen one. Links
 * carry "contentLink", so that the router opens them like any internal link. Text always goes
 * through textContent.
 */
import { t } from "./i18n.js";
import { createTag } from "./tags.js";

function chapterLink(href, text) {
    return createTag("a", { class: "contentLink", href }, { textContent: text });
}

function element(tag, className, ...children) {
    const created = createTag(tag, className ? { class: className } : {});
    created.append(...children);
    return created;
}

/**
 * @brief A titled list of chapters grouped by category.
 *
 * @param {string} heading
 * @param {{title: string, category: string, color: string, href: string}[]} chapters
 *
 * @returns {HTMLElement}
 */
export function chapterList(heading, chapters) {
    const byText = (a, b) => a.localeCompare(b, document.documentElement.lang);
    const groups = new Map();
    for (const chapter of [...chapters].sort((a, b) => byText(a.title, b.title))) {
        const group = groups.get(chapter.category) ?? [];
        groups.set(chapter.category, group);
        group.push(chapter);
    }
    const sections = [...groups.keys()].sort(byText).map(category => {
        const group = groups.get(category);
        const items = group.map(({ href, title }) =>
            element("li", null, chapterLink(href, title)));
        const section = element(
            "div",
            "relatedGroup",
            createTag("h4", {}, { textContent: category }),
            element("ul", null, ...items),
        );
        // The diamond of the heading takes the colour of the category's dots.
        section.style.setProperty("--tone", group[0].color);
        return section;
    });
    return element(
        "div",
        null,
        createTag("h3", {}, { textContent: `${heading} (${chapters.length})` }),
        element("div", "relatedGroups", ...sections),
    );
}

/**
 * @brief Fills the card of the chosen chapter, or hides it when there is none.
 *
 * @param {HTMLElement} card
 * @param {?object} chapter {title, category, subject, degree, href}, or null
 * @param {{isCurrent: boolean, onClose: Function}} options "isCurrent" for the chapter of the
 * page, which gets no link to itself
 */
export function fillCard(card, chapter, { isCurrent, onClose }) {
    card.hidden = !chapter;
    if (!chapter) {
        card.replaceChildren();
        return;
    }
    const close = createTag(
        "button",
        { type: "button", class: "relatedButton relatedClose" },
        { textContent: t("graphClose") },
    );
    close.addEventListener("click", onClose);
    const place = [chapter.category, chapter.subject].filter(Boolean).join(" › ");
    const action = isCurrent
        ? document.createTextNode(t("graphCurrentChapter"))
        : chapterLink(chapter.href, t("graphOpenChapter"));
    card.replaceChildren(
        close,
        createTag("strong", {}, { textContent: chapter.title }),
        createTag("div", {}, { textContent: place }),
        createTag(
            "div",
            {},
            { textContent: t("graphLinkCount").replace("{n}", chapter.degree) },
        ),
        element("div", "relatedCardAction", action),
    );
}
