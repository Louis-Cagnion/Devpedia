/*
 * Content of the page of the global graph (?view=graph): every chapter at the position
 * computed in graph.json, category names in the overview, a card for the chosen chapter,
 * search, category filters, depth around the choice and the equivalent list.
 */
import { loadLibrary, setStatus } from "./graph-block.js";
import {
    bindMenus,
    categoryFilters,
    depthControl,
    helpMenu,
    searchField,
} from "./graph-controls.js";
import { chapterKey, loadGraph } from "./graph-data.js";
import { loadDescriptions } from "./graph-descriptions.js";
import { errorDetail } from "./graph-errors.js";
import { aroundChapter, keptChapters } from "./graph-explore.js";
import { createIndex } from "./graph-index.js";
import {
    chapterReader,
    createFrame,
    fillCard,
    graphBox,
    graphButton,
    zoomButtons,
} from "./graph-list.js";
import { mapScene } from "./graph-scene.js";
import { createGraphView } from "./graph-view.js";
import { t } from "./i18n.js";
import { formatCount } from "./page-index.js";
import { appState } from "./state.js";
import { createTag } from "./tags.js";

// Kept while the module lives: "Back" from a chapter finds the graph as it was left.
const memory = { query: "", hidden: new Set(), depth: 1, chosen: null };

/**
 * @brief Writes the description of a chapter in its box, or why it cannot, with a retry.
 *
 * @param {HTMLElement} box of the card
 * @param {object} chapter
 * @param {{signal: AbortSignal, done: Function, retried: boolean}} options "done" is called
 * once the box has its final height
 */
async function describe(box, chapter, { signal, done, retried }) {
    setStatus(box, [t("graphDescriptionLoading")]);
    try {
        const table = await loadDescriptions(appState.lang || "fr");
        const text = table[chapterKey(chapter)];
        // Plain text only: a description may hold "<canvas>" or "<div>".
        box.textContent = typeof text === "string" && text
            ? text
            : t("graphDescriptionMissing");
    } catch (error) {
        console.warn(error);
        setStatus(
            box,
            [t("graphDescriptionError"), errorDetail(error)],
            () => describe(box, chapter, { signal, done, retried: true }),
        );
    }
    if (signal.aborted || !box.isConnected)
        return;
    // The pressed button is gone: the new one, or the chapter's link, takes its focus.
    if (retried)
        (box.querySelector("button") ?? box.parentElement.querySelector("a"))
            .focus({ preventScroll: true });
    done();
}

/**
 * @brief Builds the controls, the graph and its list, and keeps them showing the same
 * chapters.
 *
 * @param {{header: HTMLElement, content: HTMLElement}} parts of the page
 * @param {{graph: object, chapters: object[]}} data graph.json and its readable chapters
 * @param {object} library the d3 bundle
 * @param {AbortSignal} signal
 */
function buildMap({ header, content }, { graph, chapters }, library, signal) {
    const parts = createFrame(t("graphPageFrameLabel"));
    // Drawn chapters and their relations, which a position of the view refers to.
    let shown = [];
    let edges = [];
    const nearOf = position => aroundChapter(graph, shown, edges, position, memory.depth);
    const positionOf = index => shown.findIndex(chapter => chapter.index === index);
    const view = createGraphView(parts, {
        d3: library,
        cooperative: false,
        signal,
        onSelect: position => {
            memory.chosen = position === null ? null : shown[position].index;
            showCard(position === null ? null : shown[position]);
            sync();
        },
    });

    /** @brief Card of the chosen chapter with its description, or none. */
    function showCard(chapter) {
        const box = graphBox("graphDescription");
        const alone = graphBox("graphAlone");
        alone.textContent = chapter?.degree === 0 ? t("graphIsolated") : "";
        fillCard(parts.card, chapter, {
            isCurrent: false,
            shownLinks: chapter ? nearOf(positionOf(chapter.index)).first.length : undefined,
            onClose: () => {
                parts.frame.focus({ preventScroll: true });
                view.select(null);
            },
            extra: chapter ? [box, alone, depth.element] : [],
        });
        if (chapter)
            describe(box, chapter, { signal, done: view.refresh, retried: false });
    }

    /** @brief Brings the list and the depth control up to date. */
    function sync() {
        const position = positionOf(memory.chosen);
        const chosen = position < 0 ? null : shown[position];
        const near = chosen && nearOf(position);
        index.render({ chapters, shown, query: memory.query, chosen, near });
        depth.update(near);
    }

    const index = createIndex({
        open: false,
        onClear: () => view.select(null),
        onLocate: found => {
            // The open list may cover the dot it is about to show.
            index.element.open = false;
            view.reveal(positionOf(found));
            parts.frame.scrollIntoView({ block: "nearest", behavior: "instant" });
            parts.card.querySelector("a").focus({ preventScroll: true });
        },
    });
    const depth = depthControl(memory.depth, value => {
        memory.depth = value;
        view.refresh();
        sync();
    });
    const filters = categoryFilters(chapters, memory.hidden, apply);
    const search = searchField(memory.query, {
        onSearch: text => {
            memory.query = text;
            sync();
        },
        onEnter: index.focusFirst,
    });
    const zooms = zoomButtons(view);
    const none = graphBox(
        "graphNone",
        createTag("div", {}, { textContent: t("graphNoCategory") }),
        graphButton(t("graphShowAll"), () => {
            filters.checkAll(true);
            parts.frame.focus({ preventScroll: true });
        }),
    );

    /** @brief Draws the chapters of the checked categories, keeping the selection. */
    function apply() {
        const chosen = memory.chosen;
        shown = keptChapters(chapters, memory.hidden);
        parts.frame.hidden = !shown.length;
        none.hidden = shown.length > 0;
        if (!shown.length) {
            memory.chosen = null;
            showCard(null);
            sync();
            return;
        }
        const scene = mapScene(graph, shown);
        edges = scene.edges;
        view.show({ ...scene, near: nearOf });
        const position = positionOf(chosen);
        if (position >= 0)
            view.select(position);
    }

    const help = helpMenu();
    parts.frame.append(graphBox("graphCorner", help, zooms));
    bindMenus([filters.element, index.element, help], signal);
    const categories = new Set(chapters.map(({ c }) => c));
    const counts = createTag("p", { class: "graphCounts" });
    counts.textContent = `${formatCount(chapters.length, "chapterCount")} · `
        + formatCount(categories.size, "categoryCount");
    header.append(counts);
    content.replaceChildren(
        graphBox("graphToolbar", search, filters.element, index.element),
        graphBox("graphMain", parts.frame, none),
    );
    apply();
}

/**
 * @brief Loads what the page needs and draws it, or says why it cannot.
 *
 * @param {{header: HTMLElement, status: HTMLElement, content: HTMLElement}} parts
 * @param {AbortSignal} signal aborted once the page is left
 * @param {Function} retry runs the whole loading again
 */
async function fill(parts, signal, retry) {
    const [data, library] = await Promise.allSettled([loadGraph(), loadLibrary()]);
    if (signal.aborted)
        return;
    const failures = [];
    if (data.status === "rejected")
        failures.push(t("graphDataError"), errorDetail(data.reason));
    if (library.status === "rejected")
        failures.push(t("graphCodeError"), errorDetail(library.reason));
    if (failures.length) {
        setStatus(parts.status, failures, retry);
        return;
    }
    const graph = data.value;
    const reader = chapterReader(graph);
    const chapters = await reader.read(graph.nodes.map((_, i) => i));
    if (signal.aborted)
        return;
    reader.report();
    if (!chapters.length) {
        setStatus(parts.status, [t("graphEmpty")]);
        return;
    }
    // Before the drawing, so that the frame is measured at its final place.
    setStatus(parts.status);
    buildMap(parts, { graph, chapters }, library.value, signal);
}

/**
 * @brief Fills the page of the global graph.
 *
 * @param {{header: HTMLElement, status: HTMLElement, content: HTMLElement}} parts
 * @param {AbortSignal} signal aborted once the page is left
 * @param {boolean} refocus true after "retry", whose button is gone
 */
export async function showGraphPage(parts, signal, refocus = false) {
    const retry = () => showGraphPage(parts, signal, true);
    setStatus(parts.status, [t("graphLoading")]);
    try {
        await fill(parts, signal, retry);
    } catch (error) {
        console.warn(error);
        if (!signal.aborted)
            setStatus(parts.status, [t("graphDrawError"), errorDetail(error)], retry);
    }
    if (refocus && !signal.aborted) {
        const target = parts.status.querySelector("button")
            ?? parts.content.querySelector(".relatedFrame");
        target?.focus({ preventScroll: true });
    }
}
