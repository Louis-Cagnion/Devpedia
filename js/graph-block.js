/*
 * Collapsed "related notions" block at the end of a chapter. Everything the graph needs, code
 * included, is downloaded when the block is first opened.
 */
import { t } from "./i18n.js";
import { createTag } from "./tags.js";

const IMPORT_TIMEOUT_MS = 20000;
const releases = new WeakMap();
let codeFailures = 0;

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
    const late = new Promise((_, reject) => {
        const error = new Error(`${path} : timeout ${IMPORT_TIMEOUT_MS / 1000} s`);
        timer = setTimeout(reject, IMPORT_TIMEOUT_MS, error);
    });
    return Promise.race([loading, late]).finally(() => clearTimeout(timer));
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
 * @brief Downloads the code of the graph, then hands it the block.
 *
 * @param {{details: HTMLElement, status: HTMLElement, content: HTMLElement}} parts
 * @param {{categoryId: string, subjectId: ?string, pageId: string}} chapter
 * @param {AbortSignal} signal aborted once the page is left
 * @param {boolean} refocus true after "retry"
 */
async function open(parts, chapter, signal, refocus) {
    setStatus(parts.status, [t("graphLoading")]);
    let local;
    try {
        // A new address after a failure: a browser remembers a failed import.
        const retry = codeFailures ? `?try=${codeFailures}` : "";
        local = await importWithin(import(`./graph-local.js${retry}`), "js/graph-local.js");
    } catch (error) {
        codeFailures += 1;
        console.warn(error);
        if (signal.aborted)
            return;
        const again = () => open(parts, chapter, signal, true);
        setStatus(parts.status, [t("graphCodeError"), error.message], again);
        // The pressed button is gone: the new one takes its focus.
        if (refocus)
            parts.status.querySelector("button").focus({ preventScroll: true });
        return;
    }
    if (!signal.aborted)
        await local.showLocalGraph(parts, chapter, signal, refocus);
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
    details.append(
        createTag("summary", {}, { textContent: t("graphTitle") }),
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
 * @brief Releases the listeners, observers and canvas of a page about to be removed.
 *
 * @param {HTMLElement} pageDiv
 */
export function releaseRelatedNotions(pageDiv) {
    releases.get(pageDiv)?.abort();
}
