/*
 * Content of the page of the global graph (?view=graph): every chapter at the position
 * computed in graph.json, category names in the overview, and a card for the chosen chapter.
 */
import { dataErrorDetail, loadLibrary, setStatus } from "./graph-block.js";
import { loadGraph } from "./graph-data.js";
import {
    chapterReader,
    createFrame,
    fillCard,
    graphBox,
    zoomButtons,
} from "./graph-list.js";
import { mapScene } from "./graph-scene.js";
import { createGraphView } from "./graph-view.js";
import { t } from "./i18n.js";

/**
 * @brief Builds the frame, its buttons and its hints, and draws the whole graph.
 *
 * @param {{header: HTMLElement, content: HTMLElement}} parts of the page
 * @param {object} scene see mapScene()
 * @param {object} library the d3 bundle
 * @param {AbortSignal} signal
 */
function buildMap({ header, content }, scene, library, signal) {
    const parts = createFrame(t("graphPageFrameLabel"));
    const view = createGraphView(parts, {
        d3: library,
        cooperative: false,
        signal,
        onSelect: position => {
            const chapter = position === null ? null : scene.nodes[position];
            fillCard(parts.card, chapter, {
                isCurrent: false,
                onClose: () => {
                    parts.frame.focus({ preventScroll: true });
                    view.select(null);
                },
            });
        },
    });
    const hint = graphBox("relatedHint", t("graphPageHint"));
    const keys = graphBox("relatedHint graphKeys", t("graphPageKeys"));
    header.append(zoomButtons(view));
    content.replaceChildren(parts.frame, hint, keys);
    view.show(scene);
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
        failures.push(t("graphDataError"), dataErrorDetail(data.reason));
    if (library.status === "rejected")
        failures.push(t("graphCodeError"), library.reason.message);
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
    buildMap(parts, mapScene(graph, chapters), library.value, signal);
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
            setStatus(parts.status, [t("graphDrawError"), error.message], retry);
    }
    if (refocus && !signal.aborted) {
        const target = parts.status.querySelector("button")
            ?? parts.content.querySelector(".relatedFrame");
        target?.focus({ preventScroll: true });
    }
}
