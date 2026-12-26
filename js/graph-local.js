/*
 * Content of the open "related notions" block: loads the graph, then draws the neighbours of
 * the chapter as one cloud per category and lists them as links.
 */
import { loadLibrary, setStatus } from "./graph-block.js";
import { clusterLayout } from "./graph-cluster.js";
import { chapterKey, loadGraph, neighbors } from "./graph-data.js";
import { loadDescriptions } from "./graph-descriptions.js";
import { errorDetail } from "./graph-errors.js";
import {
    chapterList,
    chapterReader,
    createFrame,
    fillCard,
    graphBox,
    graphButton,
    writeSummaries,
    zoomButtons,
} from "./graph-list.js";
import { drawnNeighbors, edgesBetween } from "./graph-scene.js";
import { createGraphView } from "./graph-view.js";
import { t } from "./i18n.js";
import { appState } from "./state.js";
import { createTag } from "./tags.js";

const DRAWN_LIMIT = 60;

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
    const chapters = chapterReader(graph);
    const centerIndex = graph.nodes.findIndex(
        node => chapterKey(node) === id,
    );
    const [center] = await chapters.read([centerIndex]);
    const first = await chapters.read(found.first);
    const second = await chapters.read(found.second);
    chapters.report();
    return { center, first, second };
}

/**
 * @brief Scene of the neighbourhood: links join a level to the next one only, and each cloud
 * carries the name of its category.
 *
 * @param {number[][]} edges relations of graph.json
 * @param {object[]} drawn the chapter, then those of the first level, then the others
 * @param {object[]} first chapters drawn one link away
 * @param {object[]} second chapters drawn two links away
 *
 * @returns {object} see createGraphView()
 */
function localScene(edges, drawn, first, second) {
    const level = position => (position > first.length ? 2 : Math.min(position, 1));
    const ofCategory = new Map([...first, ...second].map(chapter => [chapter.c, chapter]));
    return {
        nodes: drawn,
        edges: edgesBetween(edges, drawn)
            .filter(([a, b]) => Math.abs(level(a) - level(b)) === 1),
        center: 0,
        arrange: room => {
            const { positions, clouds } = clusterLayout(first, second, room);
            const named = clouds.map(cloud =>
                ({ ...cloud, title: ofCategory.get(cloud.c).category }));
            return { positions, clouds: named };
        },
    };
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
    const parts = createFrame(t("graphFrameLabel").replace("{title}", around.center.title));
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
    return { view, frame: parts.frame, zooms: zoomButtons(view), drawn };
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
    const notice = graphBox("relatedHidden");
    const list = createTag("nav", { class: "relatedList", "aria-label": t("graphTitle") });
    let deep = false;
    let summaries = null;
    const summaryStatus = createTag("div", { class: "relatedStatus", role: "status" });

    /** @brief Downloads the descriptions of the list, or says why it cannot, with a retry. */
    async function describe(retried) {
        setStatus(summaryStatus, [t("graphDescriptionLoading")]);
        try {
            summaries = await loadDescriptions(appState.lang || "fr");
        } catch (error) {
            console.warn(error);
            setStatus(
                summaryStatus,
                [t("graphDescriptionError"), errorDetail(error)],
                () => describe(true),
            );
            // The pressed button is gone: the new one takes its focus.
            if (retried && !signal.aborted)
                summaryStatus.querySelector("button")?.focus({ preventScroll: true });
            return;
        }
        if (signal.aborted)
            return;
        setStatus(summaryStatus);
        writeSummaries(list, summaries);
        if (retried)
            list.querySelector("a")?.focus({ preventScroll: true });
    }

    function draw() {
        list.replaceChildren(
            chapterList(t("graphDirect"), first),
            ...(deep ? [chapterList(t("graphSecond"), second)] : []),
        );
        if (summaries)
            writeSummaries(list, summaries);
        if (!local)
            return;
        const far = deep ? second : [];
        const shown = drawnNeighbors(first, far, DRAWN_LIMIT);
        const left = first.length + far.length - shown.first.length - shown.second.length;
        notice.textContent = left ? t("graphHidden").replace("{n}", left) : "";
        local.drawn.splice(0, Infinity, center, ...shown.first, ...shown.second);
        local.view.show(localScene(graph.edges, local.drawn, shown.first, shown.second));
    }

    const toggle = graphButton(t("graphShowSecond"), () => {
        deep = !deep;
        toggle.textContent = t(deep ? "graphHideSecond" : "graphShowSecond");
        draw();
    });
    toggle.hidden = !second.length;
    const toolbar = graphBox("relatedToolbar", toggle);
    // Arrows and swipes made inside "relatedGraph" do not change chapter.
    const widget = graphBox("relatedGraph", toolbar);
    if (local) {
        toolbar.append(local.zooms);
        const hint = graphBox("relatedHint");
        hint.textContent = t("graphHint");
        widget.append(local.frame, notice, hint);
    }
    content.replaceChildren(widget, summaryStatus, list);
    draw();
    describe(false);
}

/**
 * @brief Loads what the block needs and fills it, or says why it cannot.
 *
 * @param {{status: HTMLElement, content: HTMLElement}} parts
 * @param {string} id "category/subject/page" of the chapter
 * @param {AbortSignal} signal aborted once the page is left
 * @param {Function} retry runs the whole loading again
 * @param {Promise<object>[]} [loading] graph.json and the library, when already asked for
 */
async function fill({ status, content }, id, signal, retry, loading) {
    const [data, library] = await Promise.allSettled(loading ?? [loadGraph(), loadLibrary()]);
    if (signal.aborted)
        return;
    if (data.status === "rejected") {
        setStatus(status, [t("graphDataError"), errorDetail(data.reason)], retry);
        return;
    }
    const graph = data.value;
    if (!graph.nodes.some(node => chapterKey(node) === id)) {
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
        setStatus(status, [t("graphCodeError"), errorDetail(library.reason)], retry);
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
 * @param {{refocus: boolean=, loading: Promise<object>[]=}} [options] "refocus" true after
 * "retry", whose button is gone; "loading" see fill()
 */
export async function showLocalGraph(parts, chapter, signal, options = {}) {
    const { refocus = false, loading } = options;
    const { categoryId, subjectId, pageId } = chapter;
    const retry = () => showLocalGraph(parts, chapter, signal, { refocus: true });
    setStatus(parts.status, [t("graphLoading")]);
    try {
        const id = chapterKey({ c: categoryId, s: subjectId, p: pageId });
        await fill(parts, id, signal, retry, loading);
    } catch (error) {
        console.warn(error);
        if (!signal.aborted)
            setStatus(parts.status, [t("graphDrawError"), errorDetail(error)], retry);
    }
    if (refocus && !signal.aborted) {
        const target = parts.details.querySelector(".relatedStatus button")
            ?? parts.details.querySelector(".relatedFrame")
            ?? parts.details.querySelector("summary");
        target.focus({ preventScroll: true });
    }
}
