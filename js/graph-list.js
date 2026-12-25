/*
 * What surrounds a graph: chapters as data, the focusable frame and its zoom buttons, the list
 * of linked chapters and the card of the chosen one. Links carry "contentLink", so that the
 * router opens them like any internal link. Text always goes through textContent.
 */
import { categoryTones, degreesOf } from "./graph-scene.js";
import { t, tEntityLabel } from "./i18n.js";
import { buildNavUrl } from "./nav-url.js";
import { resolveAcrossLanguages } from "./router-language-fallback.js";
import { createTag } from "./tags.js";

const ZOOM_STEP = 1.4;

/**
 * @brief What a graph shows of one chapter.
 *
 * @param {{c: string, s: ?string, p: string}} node a node of graph.json
 * @param {number} degree number of relations of the chapter
 * @param {Map<string, string>} tones see categoryTones()
 *
 * @returns {Promise<?object>} null when no language has this chapter
 */
async function describeChapter({ c, s, p }, degree, tones) {
    const found = await resolveAcrossLanguages(c, s, p);
    if (!found?.chapter)
        return null;
    const { category, subject, chapter } = found;
    return {
        c,
        degree,
        color: tones.get(c),
        title: chapter.label,
        category: tEntityLabel("categoryLabels", category.id, category.label),
        subject: subject && tEntityLabel("subjectLabels", subject.id, subject.label),
        href: buildNavUrl(c, s, p),
    };
}

/**
 * @brief Reads the chapters of a graph from the site's structure. "read" gives those of some
 * nodes, each with its graph "index"; "report" warns once about those it had to leave out.
 *
 * @param {{nodes: object[], edges: number[][]}} graph
 *
 * @returns {{read: (indices: number[]) => Promise<object[]>, report: () => void}}
 */
export function chapterReader(graph) {
    const degrees = degreesOf(graph);
    const tones = categoryTones(graph.nodes);
    const missing = [];
    async function read(indices) {
        const chapters = [];
        // One after the other: the first miss downloads a structure the next ones reuse.
        for (const index of indices) {
            const node = graph.nodes[index];
            const chapter = await describeChapter(node, degrees[index], tones);
            if (chapter)
                chapters.push({ ...chapter, index });
            else
                missing.push(`${node.c}/${node.s ?? ""}/${node.p}`);
        }
        return chapters;
    }
    function report() {
        if (missing.length)
            console.warn(
                `graph.json : chapitres absents de la structure : ${missing.join(", ")}`,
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
    return graphBox(
        "relatedZoom",
        graphButton("\u2212", () => view.zoomBy(1 / ZOOM_STEP), {
            "aria-label": t("graphZoomOut"),
        }),
        graphButton("+", () => view.zoomBy(ZOOM_STEP), { "aria-label": t("graphZoomIn") }),
        graphButton(t("graphFit"), () => view.fit()),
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
