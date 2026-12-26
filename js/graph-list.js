/*
 * What surrounds a graph: chapters as data, the focusable frame and its zoom buttons, the list
 * of linked chapters and the card of the chosen one. Links carry "contentLink", so that the
 * router opens them like any internal link. Text always goes through textContent.
 */
import { CATEGORIES, UNKNOWN_COLOR } from "./category-identity.js";
import { ZOOM_STEP } from "./graph-camera.js";
import { chapterKey } from "./graph-data.js";
import { categoryGroups } from "./graph-explore.js";
import { degreesOf } from "./graph-scene.js";
import { t, tEntityLabel } from "./i18n.js";
import { createIcon } from "./icons.js";
import { buildNavUrl } from "./nav-url.js";
import { resolveAcrossLanguages } from "./router-language-fallback.js";
import { createTag } from "./tags.js";

/**
 * @brief What a graph shows of one chapter.
 *
 * @param {{c: string, s: ?string, p: string}} node a node of graph.json
 * @param {number} degree number of relations of the chapter
 *
 * @returns {Promise<?object>} null when no language has this chapter
 */
async function describeChapter({ c, s, p }, degree) {
    const found = await resolveAcrossLanguages(c, s, p);
    if (!found?.chapter)
        return null;
    const { category, subject, chapter } = found;
    return {
        c,
        s,
        p,
        degree,
        color: CATEGORIES[c]?.color ?? UNKNOWN_COLOR,
        title: chapter.label,
        category: tEntityLabel("categoryLabels", category.id, category.label),
        subject: subject && tEntityLabel("subjectLabels", subject.id, subject.label),
        href: buildNavUrl(c, s, p),
    };
}

/**
 * @brief Reads the chapters of a graph from the site's structure. "read" gives those of some
 * nodes, each with its graph "index"; "report" warns once about those it had to leave out,
 * and about the categories that have no colour.
 *
 * @param {{nodes: object[], edges: number[][]}} graph
 *
 * @returns {{read: (indices: number[]) => Promise<object[]>, report: () => void}}
 */
export function chapterReader(graph) {
    const degrees = degreesOf(graph);
    const missing = [];
    const unlisted = new Set();
    async function read(indices) {
        const chapters = [];
        // One after the other: the first miss downloads a structure the next ones reuse.
        for (const index of indices) {
            const node = graph.nodes[index];
            const chapter = await describeChapter(node, degrees[index]);
            if (chapter && !CATEGORIES[node.c])
                unlisted.add(node.c);
            if (chapter)
                chapters.push({ ...chapter, index });
            else
                missing.push(chapterKey(node));
        }
        return chapters;
    }
    function report() {
        if (missing.length)
            console.warn(
                `graph.json : chapitres absents de la structure : ${missing.join(", ")}`,
            );
        if (unlisted.size)
            console.warn(
                `category-identity.js : catégories sans couleur : ${[...unlisted].join(", ")}`,
            );
    }
    return { read, report };
}

/**
 * @brief A button of a graph.
 *
 * @param {string} label
 * @param {Function} onClick
 * @param {Object<string, string>} [attributes]
 *
 * @returns {HTMLButtonElement}
 */
export function graphButton(label, onClick, attributes = {}) {
    const created = createTag(
        "button",
        { type: "button", class: "relatedButton", ...attributes },
        { textContent: label },
    );
    created.addEventListener("click", onClick);
    return created;
}

/** @brief A div of the given class around some children. */
export function graphBox(className, ...children) {
    const created = createTag("div", { class: className });
    created.append(...children);
    return created;
}

/**
 * @brief Focusable frame of a graph, its stage and its card.
 *
 * @param {string} label accessible name, which says the keys
 *
 * @returns {{frame: HTMLElement, stage: HTMLElement, card: HTMLElement}}
 */
export function createFrame(label) {
    const stage = graphBox("relatedStage");
    const card = graphBox("relatedCard");
    card.setAttribute("aria-live", "polite");
    card.hidden = true;
    const frame = graphBox("relatedFrame", stage, card);
    frame.tabIndex = 0;
    frame.setAttribute("role", "group");
    frame.setAttribute("aria-label", label);
    return { frame, stage, card };
}

/**
 * @brief Zoom out, zoom in and recentre buttons of a view.
 *
 * @param {{zoomBy: Function, fit: Function}} view see createGraphView()
 *
 * @returns {HTMLElement}
 */
export function zoomButtons(view) {
    const button = (icon, key, onClick) => {
        const created = graphButton("", onClick, {
            class: "relatedButton graphIconButton",
            "aria-label": t(key),
        });
        created.append(createIcon(icon));
        return created;
    };
    return graphBox(
        "relatedZoom",
        button("minus", "graphZoomOut", () => view.zoomBy(1 / ZOOM_STEP)),
        button("plus", "graphZoomIn", () => view.zoomBy(ZOOM_STEP)),
        button("locate-fixed", "graphFit", () => view.fit()),
    );
}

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
 * @returns {HTMLElement} each item carries an empty line, see writeSummaries()
 */
export function chapterList(heading, chapters) {
    const groups = categoryGroups(chapters, document.documentElement.lang);
    const sections = groups.map(({ category, color, chapters: group }) => {
        const items = group.map(chapter => {
            const line = createTag("p", { class: "relatedSummary" });
            line.dataset.chapter = chapterKey(chapter);
            return element("li", null, chapterLink(chapter.href, chapter.title), line);
        });
        const section = element(
            "div",
            "relatedGroup",
            createTag("h3", {}, { textContent: category }),
            element("ul", null, ...items),
        );
        // The dot before the heading takes the colour of the category's dots.
        section.style.setProperty("--tone", color);
        return section;
    });
    return element(
        "div",
        null,
        createTag("h2", {}, { textContent: `${heading} (${chapters.length})` }),
        element("div", "relatedGroups", ...sections),
    );
}

/**
 * @brief Writes under each chapter of some lists its short description.
 *
 * @param {HTMLElement} root holds lists made by chapterList()
 * @param {Object<string, string>} table see loadDescriptions()
 */
export function writeSummaries(root, table) {
    for (const line of root.querySelectorAll(".relatedSummary"))
        line.textContent = table[line.dataset.chapter] || t("graphDescriptionMissing");
}

/**
 * @brief Key of the line of a card that counts the linked chapters.
 *
 * linkCountKey(41, 7, "fr") -> "graphLinkShownOther"
 *
 * @param {number} total relations of the chapter
 * @param {number|undefined} shown linked chapters on screen, undefined when not counted
 * @param {string} locale language tag, which rules the agreement of "shown"
 *
 * @returns {string} a key of ui-strings.json
 */
export function linkCountKey(total, shown, locale) {
    if (shown === undefined || shown === total)
        return "graphLinkCount";
    const one = new Intl.PluralRules(locale).select(shown) === "one";
    return one ? "graphLinkShownOne" : "graphLinkShownOther";
}

/**
 * @brief Fills the card of the chosen chapter, or hides it when there is none.
 *
 * @param {HTMLElement} card
 * @param {?object} chapter {title, category, subject, degree, href}, or null
 * @param {{isCurrent: boolean, onClose: Function, shownLinks: (number|undefined),
 * extra: (Node[]|undefined)}} options "isCurrent" for the chapter of the page, which gets no
 * link to itself; "shownLinks" as in linkCountKey(); "extra" goes last
 */
export function fillCard(card, chapter, { isCurrent, onClose, shownLinks, extra = [] }) {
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
    const key = linkCountKey(chapter.degree, shownLinks, document.documentElement.lang);
    const links = t(key).replace("{n}", chapter.degree).replace("{shown}", shownLinks);
    card.replaceChildren(
        close,
        createTag("strong", {}, { textContent: chapter.title }),
        createTag("div", {}, { textContent: place }),
        createTag("div", {}, { textContent: links }),
        element("div", "relatedCardAction", action),
        ...extra,
    );
}
