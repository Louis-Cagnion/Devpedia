/*
 * Content of the open "related notions" block: loads the graph, then draws the neighbours of
 * the chapter as a star and lists them as links.
 */
import { importWithin, setStatus } from "./graph-block.js";
import { loadGraph, neighbors } from "./graph-data.js";
import { chapterList, fillCard } from "./graph-list.js";
import { categoryTones, drawnNeighbors } from "./graph-scene.js";
import { starLayout } from "./graph-star.js";
import { createGraphView } from "./graph-view.js";
import { t, tEntityLabel } from "./i18n.js";
import { buildNavUrl } from "./nav-url.js";
import { resolveAcrossLanguages } from "./router-language-fallback.js";
import { createTag } from "./tags.js";

const DRAWN_LIMIT = 60;
const LIBRARY_PATH = "js/vendor/d3.bundle.js";
const ZOOM_STEP = 1.4;

let libraryPromise = null;
let libraryFailures = 0;

/**
 * @brief The drawing library, downloaded once. A failure is forgotten; the next try asks for
 * a new address, a browser remembering a failed import.
 *
 * @returns {Promise<object>}
 */
function loadLibrary() {
    const retry = libraryFailures ? `?try=${libraryFailures}` : "";
    libraryPromise ??= importWithin(import(`./vendor/d3.bundle.js${retry}`), LIBRARY_PATH)
        .catch(error => {
            libraryPromise = null;
            libraryFailures += 1;
            throw error;
        });
    return libraryPromise;
}

/**
 * @brief What the block shows of one chapter of the graph.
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
 * @brief The chapter and its neighbours of both levels, with the relations of the graph.
 *
 * @param {{nodes: object[], edges: number[][]}} graph
 * @param {string} id "category/subject/page", present in the graph
 *
 * @returns {Promise<{center: object, first: object[], second: object[]}>} chapters carry
 * their graph "index"; one missing from the site's structure is left out and reported
 */
async function neighborhood(graph, id) {
    const found = neighbors(graph, id, 2);
    const degrees = graph.nodes.map(() => 0);
    for (const [a, b] of graph.edges) {
        degrees[a] += 1;
        degrees[b] += 1;
    }
    const tones = categoryTones(graph.nodes);
    const missing = [];
    const describe = async indices => {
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
    };
    const centerIndex = graph.nodes.findIndex(
        ({ c, s, p }) => `${c}/${s ?? ""}/${p}` === id,
    );
    const [center] = await describe([centerIndex]);
    const first = await describe(found.first);
    const second = await describe(found.second);
    if (missing.length)
        console.warn(`graph.json : chapitres absents de la structure : ${missing.join(", ")}`);
    return { center, first, second };
}

/** @brief Relations between the drawn chapters, as pairs of positions in "chapters". */
function edgesBetween(graph, chapters) {
    const positions = new Map(chapters.map(({ index }, position) => [index, position]));
    return graph.edges
        .filter(([a, b]) => positions.has(a) && positions.has(b))
        .map(([a, b]) => [positions.get(a), positions.get(b)]);
}

function button(label, onClick, attributes = {}) {
    const created = createTag(
        "button",
        { type: "button", class: "relatedButton", ...attributes },
        { textContent: label },
    );
    created.addEventListener("click", onClick);
    return created;
}

function box(className, ...children) {
    const created = createTag("div", { class: className });
    created.append(...children);
    return created;
}

/**
 * @brief Focusable frame of the graph, its stage and its card.
 *
 * @param {string} title title of the chapter of the page
 *
 * @returns {{frame: HTMLElement, stage: HTMLElement, card: HTMLElement}}
 */
function createFrame(title) {
    const stage = box("relatedStage");
    const card = box("relatedCard");
    card.setAttribute("aria-live", "polite");
    card.hidden = true;
    const frame = box("relatedFrame", stage, card);
    frame.tabIndex = 0;
    frame.setAttribute("role", "group");
    frame.setAttribute("aria-label", t("graphFrameLabel").replace("{title}", title));
    return { frame, stage, card };
}

/**
 * @brief Creates the view and its zoom buttons.
 *
 * @param {object} library the d3 bundle
 * @param {{center: object}} around see neighborhood()
 * @param {AbortSignal} signal
 *
 * @returns {{view: object, frame: HTMLElement, zooms: HTMLElement, drawn: object[]}} "drawn"
 * is to be filled with the chapters of the scene, which the card reads
 */
function createLocalView(library, around, signal) {
    const parts = createFrame(around.center.title);
    const drawn = [];
    const view = createGraphView(parts, {
        d3: library,
        cooperative: true,
        signal,
        onSelect: position => {
            const chapter = position === null ? null : drawn[position];
            fillCard(parts.card, chapter, {
                isCurrent: position === 0,
                onClose: () => {
                    parts.frame.focus({ preventScroll: true });
                    view.select(null);
                },
            });
            // On a phone, the foot of the frame may lie under the fixed reading bar.
            if (chapter)
                parts.card.scrollIntoView({ block: "nearest", behavior: "instant" });
        },
    });
    const zooms = box(
        "relatedZoom",
        button("\u2212", () => view.zoomBy(1 / ZOOM_STEP), {
            "aria-label": t("graphZoomOut"),
        }),
        button("+", () => view.zoomBy(ZOOM_STEP), { "aria-label": t("graphZoomIn") }),
        button(t("graphFit"), () => view.fit()),
    );
    return { view, frame: parts.frame, zooms, drawn };
}

/**
 * @brief Builds the graph, its controls and the list, and draws the first level.
 *
 * @param {HTMLElement} content element of the block that receives them
 * @param {object} graph
 * @param {{center: object, first: object[], second: object[]}} around see neighborhood()
 * @param {?object} library the d3 bundle; null shows the list without the drawing
 * @param {AbortSignal} signal
 */
function buildContent(content, graph, around, library, signal) {
    const { center, first, second } = around;
    const local = library && createLocalView(library, around, signal);
    const notice = box("relatedHidden");
    const list = createTag("nav", { class: "relatedList", "aria-label": t("graphTitle") });
    let deep = false;

    function draw() {
        list.replaceChildren(
            chapterList(t("graphDirect"), first),
            ...(deep ? [chapterList(t("graphSecond"), second)] : []),
        );
        if (!local)
            return;
        const far = deep ? second : [];
        const shown = drawnNeighbors(first, far, DRAWN_LIMIT);
        const left = first.length + far.length - shown.first.length - shown.second.length;
        notice.textContent = left ? t("graphHidden").replace("{n}", left) : "";
        local.drawn.splice(0, Infinity, center, ...shown.first, ...shown.second);
        local.view.show({
            nodes: local.drawn,
            edges: edgesBetween(graph, local.drawn),
            center: 0,
            firstCount: shown.first.length,
            arrange: room => starLayout(shown.first, shown.second, room),
        });
    }

    const toggle = button(t("graphShowSecond"), () => {
        deep = !deep;
        toggle.textContent = t(deep ? "graphHideSecond" : "graphShowSecond");
        draw();
    });
    toggle.hidden = !second.length;
    const toolbar = box("relatedToolbar", toggle);
    // Arrows and swipes made inside "relatedGraph" do not change chapter.
    const widget = box("relatedGraph", toolbar);
    if (local) {
        toolbar.append(local.zooms);
        const hint = box("relatedHint");
        hint.textContent = t("graphHint");
        widget.append(local.frame, notice, hint);
    }
    content.replaceChildren(widget, list);
    draw();
}

/**
 * @brief Loads what the block needs and fills it, or says why it cannot.
 *
 * @param {{status: HTMLElement, content: HTMLElement}} parts
 * @param {string} id "category/subject/page" of the chapter
 * @param {AbortSignal} signal aborted once the page is left
 * @param {Function} retry runs the whole loading again
 */
async function fill({ status, content }, id, signal, retry) {
    const [data, library] = await Promise.allSettled([loadGraph(), loadLibrary()]);
    if (signal.aborted)
        return;
    if (data.status === "rejected") {
        const { cause, message } = data.reason;
        const detail = cause ? `structure/graph.json : ${cause.message}` : message;
        setStatus(status, [t("graphDataError"), detail], retry);
        return;
    }
    const graph = data.value;
    if (!graph.nodes.some(({ c, s, p }) => `${c}/${s ?? ""}/${p}` === id)) {
        setStatus(status, [t("graphUnknown")]);
        return;
    }
    const around = await neighborhood(graph, id);
    if (signal.aborted)
        return;
    if (!around.center) {
        setStatus(status, [t("graphUnknown")]);
        return;
    }
    if (!around.first.length) {
        setStatus(status, [t("graphIsolated")]);
        return;
    }
    // Before the drawing, so that the frame is measured at its final place.
    if (library.status === "rejected")
        setStatus(status, [t("graphCodeError"), library.reason.message], retry);
    else
        setStatus(status);
    buildContent(content, graph, around, library.value ?? null, signal);
}

/**
 * @brief Fills the open block of a chapter.
 *
 * @param {{details: HTMLElement, status: HTMLElement, content: HTMLElement}} parts
 * @param {{categoryId: string, subjectId: ?string, pageId: string}} chapter
 * @param {AbortSignal} signal aborted once the page is left
 * @param {boolean} refocus true after "retry", whose button is gone
 */
export async function showLocalGraph(parts, chapter, signal, refocus = false) {
    const { categoryId, subjectId, pageId } = chapter;
    const retry = () => showLocalGraph(parts, chapter, signal, true);
    setStatus(parts.status, [t("graphLoading")]);
    try {
        await fill(parts, `${categoryId}/${subjectId ?? ""}/${pageId}`, signal, retry);
    } catch (error) {
        console.warn(error);
        if (!signal.aborted)
            setStatus(parts.status, [t("graphDrawError"), error.message], retry);
    }
    if (refocus && !signal.aborted) {
        const target = parts.details.querySelector(".relatedStatus button")
            ?? parts.details.querySelector(".relatedFrame")
            ?? parts.details.querySelector("summary");
        target.focus({ preventScroll: true });
    }
}
