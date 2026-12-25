import { appState } from "./state.js";

/* Session-only: read once at startup by router.js's resumePendingNavigation(), then cleared;
   carries the current page across a language switch's location.reload(), since ids are
   language-independent. */
export const PENDING_NAV_KEY = "devpedia-pending-nav";

/** @brief Remembers the current page before a language switch, so it can be restored after the reload. */
export function rememberCurrentPageForLanguageSwitch() {
    // The graph's own address already leads back to it, through parseNavParams().
    if (isGraphPageShown()) return;
    sessionStorage.setItem(PENDING_NAV_KEY, JSON.stringify({
        categoryId: appState.curCategory,
        subjectId: appState.curSubject,
        pageId: appState.curPageId
    }));
}

// The global graph is no page of the content: camelCase, so that no folder name can match it.
export const GRAPH_PAGE_ID = "knowledgeGraph";
export const GRAPH_URL = "?view=graph";

/**
 * @brief Whether the global graph is the page displayed. router.js then drops a content page
 * whose text arrives late: it would pile up under the graph and give the arrow keys a chapter.
 *
 * @returns {boolean}
 */
export function isGraphPageShown() {
    return appState.curPageId === GRAPH_PAGE_ID;
}

/**
 * @brief Parses a nav URL's `view`, or `c`/`s`/`p`, query params into a navigation target.
 *
 * @param {string} url an absolute or root-relative URL, e.g. "/?c=shells&s=bash&p=variables"
 *
 * @returns {{view: "graph"}|{categoryId: string, subjectId: string|null, pageId: string}|null}
 *   null if there's neither the graph's `view` nor a `c` param to navigate to
 */
export function parseNavParams(url) {
    const params = new URLSearchParams(new URL(url, window.location.origin).search);
    if (params.get("view") === "graph") return { view: "graph" };
    const categoryId = params.get("c");
    if (!categoryId) return null;
    return { categoryId, subjectId: params.get("s"), pageId: params.get("p") ?? categoryId };
}

/**
 * @brief Builds the URL parseNavParams() would resolve back to this same target.
 *
 * @param {string} categoryId
 * @param {string|null} subjectId
 * @param {string} pageId
 *
 * @returns {string} `p` omitted when it's redundant with `c`
 */
export function buildNavUrl(categoryId, subjectId, pageId) {
    const params = new URLSearchParams({ c: categoryId });
    if (subjectId) params.set("s", subjectId);
    if (pageId !== categoryId) params.set("p", pageId);
    return `?${params.toString()}`;
}

/* True while replayingUrl() is replaying the current URL (initial load, back/forward), making
   pushNavUrl() below a no-op. Every click to a new page must call pushNavUrl() itself, including
   generateChildList() callbacks in router.js -- skipping it stuck the URL on the previous page
   (Louis, 2026-08-16). */
let isReplayingUrl = false;

/**
 * @brief Pushes `url` to browser history, unless a render is currently replaying the current URL.
 *
 * @param {string} url see {@link buildNavUrl}
 */
export function pushNavUrl(url) {
    if (!isReplayingUrl) history.pushState(null, "", url);
}

/**
 * @brief Runs `fn` with pushNavUrl() disabled, for re-renders that must not push a new history
 * entry (initial load, back/forward navigation).
 *
 * @param {Function} fn
 */
export function replayingUrl(fn) {
    isReplayingUrl = true;
    try {
        fn();
    } finally {
        isReplayingUrl = false;
    }
}
