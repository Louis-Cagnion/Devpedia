/*
 * Lazy doors to the graphs: the collapsed "related notions" block at the end of a chapter and
 * the page of the global graph. What a graph needs, code included, is downloaded only once
 * one of them is shown, save the small module of the error messages.
 */
import { errorDetail, graphError } from "./graph-errors.js";
import { t } from "./i18n.js";
import { createIcon } from "./icons.js";
import { createTag } from "./tags.js";

const IMPORT_TIMEOUT_MS = 20000;
const LIBRARY_PATH = "js/vendor/d3.bundle.js";
const releases = new WeakMap();
let codeFailures = 0;
let libraryPromise = null;
let libraryFailures = 0;

/**
 * @brief A dynamic import that fails after a delay: a stalled download has no limit of its
 * own.
 *
 * @param {Promise<object>} loading the import
 * @param {string} path file named in the error
 *
 * @returns {Promise<object>}
 */
export function importWithin(loading, path) {
    let timer;
    const seconds = IMPORT_TIMEOUT_MS / 1000;
    const late = new Promise((_, reject) => {
        const error = graphError(`${path} : timeout ${seconds} s`, {
            key: "graphErrorTimeout",
            file: path,
            params: { seconds },
        });
        timer = setTimeout(reject, IMPORT_TIMEOUT_MS, error);
    });
    const failing = loading.catch(cause => {
        const message = `${path} : ${cause.message}`;
        throw graphError(message, { key: "graphErrorImport", file: path, cause });
    });
    return Promise.race([failing, late]).finally(() => clearTimeout(timer));
}

/**
 * @brief The drawing library, downloaded once. A failure is forgotten; the next try asks for
 * a new address, a browser remembering a failed import.
 *
 * @returns {Promise<object>}
 */
export function loadLibrary() {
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
 * @brief Writes the messages of a block, with a retry button when asked; nothing empties it.
 *
 * @param {HTMLElement} status live region of the block
 * @param {string[]} messages
 * @param {Function} [onRetry]
 */
export function setStatus(status, messages = [], onRetry) {
    const lines = messages.map(message => createTag("div", {}, { textContent: message }));
    if (onRetry) {
        const retry = createTag(
            "button",
            { type: "button", class: "relatedButton" },
            { textContent: t("graphRetry") },
        );
        retry.addEventListener("click", onRetry);
        lines.push(retry);
    }
    status.replaceChildren(...lines);
}

/**
 * @brief Downloads a module of the graphs, saying so; on failure, offers to try again.
 *
 * @param {string} name file of js/
 * @param {{status: HTMLElement, signal: AbortSignal, again: Function, refocus: boolean}} o
 * "refocus" true after "retry"
 *
 * @returns {Promise<?object>} the module, or null when it failed or the page was left
 */
async function loadModule(name, { status, signal, again, refocus }) {
    setStatus(status, [t("graphLoading")]);
    try {
        // A new address after a failure: a browser remembers a failed import.
        const retry = codeFailures ? `?try=${codeFailures}` : "";
        const loaded = await importWithin(import(`./${name}${retry}`), `js/${name}`);
        return signal.aborted ? null : loaded;
    } catch (error) {
        codeFailures += 1;
        console.warn(error);
        if (signal.aborted)
            return null;
        setStatus(status, [t("graphCodeError"), errorDetail(error)], again);
        // The pressed button is gone: the new one takes its focus.
        if (refocus)
            status.querySelector("button").focus({ preventScroll: true });
        return null;
    }
}

/**
 * @brief Asks for the data and the drawing library without waiting for the code that reads
 * them, which handles their failure.
 *
 * @returns {Promise<object>[]} graph.json, then the library
 */
function startLoading() {
    const loading = [
        import("./graph-data.js").then(({ loadGraph }) => loadGraph()),
        loadLibrary(),
    ];
    // Without this, a failure before the code arrives is reported as unhandled.
    loading.forEach(promise => promise.catch(() => {}));
    return loading;
}

/**
 * @brief Downloads the code of the local graph, then hands it the block.
 *
 * @param {{details: HTMLElement, status: HTMLElement, content: HTMLElement}} parts
 * @param {{categoryId: string, subjectId: ?string, pageId: string}} chapter
 * @param {AbortSignal} signal aborted once the page is left
 * @param {boolean} refocus true after "retry"
 */
async function open(parts, chapter, signal, refocus) {
    const again = () => open(parts, chapter, signal, true);
    const { status } = parts;
    const loading = startLoading();
    const local = await loadModule("graph-local.js", { status, signal, again, refocus });
    await local?.showLocalGraph(parts, chapter, signal, { refocus, loading });
}

/**
 * @brief Downloads the code of the global graph, then hands it the page.
 *
 * @param {{status: HTMLElement, content: HTMLElement}} parts
 * @param {AbortSignal} signal aborted once the page is left
 * @param {boolean} refocus true after "retry"
 */
async function openPage(parts, signal, refocus) {
    const again = () => openPage(parts, signal, true);
    const { status } = parts;
    const page = await loadModule("graph-page.js", { status, signal, again, refocus });
    await page?.showGraphPage(parts, signal, refocus);
}

/**
 * @brief Builds the page of the global graph and starts loading it. releaseRelatedNotions()
 * frees it like a chapter page.
 *
 * @param {string} pageId
 *
 * @returns {HTMLElement} the page, not yet attached to the document
 */
export function createGraphPage(pageId) {
    const controller = new AbortController();
    const pageDiv = createTag("div", { class: `page graphPage ${pageId}Div` });
    releases.set(pageDiv, controller);
    const header = createTag("div", { class: "graphHeader" });
    header.append(
        createTag("h1", { class: "pageTitle" }, { textContent: t("graphPageTitle") }),
    );
    const status = createTag("div", { class: "relatedStatus", role: "status" });
    // Arrows and swipes made inside "relatedGraph" do not change chapter.
    const content = createTag("div", { class: "relatedGraph graphContent" });
    pageDiv.append(header, status, content);
    openPage({ header, status, content }, controller.signal, false);
    return pageDiv;
}

/**
 * @brief Adds the collapsed block to a chapter page, before its bottom navigation. To be
 * called after the reading plan is built, so that read-aloud never reads it.
 *
 * @param {HTMLElement} pageDiv
 * @param {{categoryId: string, subjectId: ?string, pageId: string}} chapter
 */
export function appendRelatedNotions(pageDiv, chapter) {
    const controller = new AbortController();
    releases.set(pageDiv, controller);
    const details = createTag("details", { class: "relatedNotions" });
    const status = createTag("div", { class: "relatedStatus", role: "status" });
    const content = createTag("div");
    const summary = createTag("summary", {}, { textContent: t("graphTitle") });
    summary.prepend(createIcon("link"));
    details.append(
        summary,
        status,
        content,
    );
    const firstOpening = () => {
        if (!details.open)
            return;
        details.removeEventListener("toggle", firstOpening);
        open({ details, status, content }, chapter, controller.signal, false);
    };
    details.addEventListener("toggle", firstOpening);
    pageDiv.insertBefore(details, pageDiv.querySelector(".pageNavBottom"));
}

/**
 * @brief Releases the listeners, observers and canvas of a page about to be removed, chapter
 * or global graph.
 *
 * @param {HTMLElement} pageDiv
 */
export function releaseRelatedNotions(pageDiv) {
    releases.get(pageDiv)?.abort();
}
