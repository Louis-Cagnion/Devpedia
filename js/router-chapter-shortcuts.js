/* Keyboard and swipe shortcuts to the previous/next chapter: a separate reason to change from
   router.js's rendering. */

/**
 * @brief Reports whether arrow keys should type a character at `target` rather than navigate.
 *
 * @param {HTMLElement} target the keydown event's target
 *
 * @returns {boolean}
 */
function isTextInput(target) {
    const { tagName } = target;
    return tagName === "INPUT" || tagName === "TEXTAREA" || target.isContentEditable;
}

// The local graph (graph-local.js): arrows and swipes made there stay there.
const GRAPH_SELECTOR = ".relatedGraph";
const SWIPE_MIN_DISTANCE_PX = 60;
const SWIPE_IGNORED_SELECTOR = `pre, .tableWrapper, .chartWrapper, ${GRAPH_SELECTOR}`;

/**
 * @brief Binds ArrowLeft/ArrowRight and the single-finger horizontal swipe to the neighbors of
 * the page currently displayed.
 *
 * @param {() => {previous: Object|null, next: Object|null}} getNeighbors
 * @param {(entry: Object) => void} openEntry
 */
export function bindChapterShortcuts(getNeighbors, openEntry) {
    /* ArrowLeft/ArrowRight moves to the previous/next chapter, mirroring the on-screen
       prevButton/nextButton arrows (which already flip in RTL). */
    document.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
        if (isTextInput(e.target) || e.target.closest(GRAPH_SELECTOR)) return;
        const isRtl = document.documentElement.dir === "rtl";
        const wantsPrevious = (e.key === "ArrowLeft") !== isRtl;
        const { previous, next } = getNeighbors();
        const chapter = wantsPrevious ? previous : next;
        if (!chapter) return;
        openEntry(chapter);
    });

    /* Single-finger horizontal swipe moves to the previous/next chapter, the touch counterpart
       to the ArrowLeft/ArrowRight handler above -- swipe left for next, mirroring a photo
       gallery rather than the arrow keys' own "left = previous" (Louis, 23/08/2026). Ignored
       inside pre/table/chart containers, which already scroll horizontally on their own (cf.
       content.css, charts.css), and inside the local graph. A second finger touching down
       fires its own touchstart with touches.length > 1, which resets swipeStartX below --
       enough on its own to make a multi-finger gesture a no-op, since it stays null until a
       fresh single-finger touchstart sets it again. */
    let swipeStartX = null;
    let swipeStartY = null;

    document.addEventListener("touchstart", (e) => {
        if (e.touches.length !== 1 || e.target.closest(SWIPE_IGNORED_SELECTOR)) {
            swipeStartX = null;
            return;
        }
        swipeStartX = e.touches[0].clientX;
        swipeStartY = e.touches[0].clientY;
    }, { passive: true });

    document.addEventListener("touchcancel", () => { swipeStartX = null; }, { passive: true });

    document.addEventListener("touchend", (e) => {
        if (swipeStartX === null || e.changedTouches.length !== 1) return;
        const deltaX = e.changedTouches[0].clientX - swipeStartX;
        const deltaY = e.changedTouches[0].clientY - swipeStartY;
        swipeStartX = null;
        if (Math.abs(deltaX) < SWIPE_MIN_DISTANCE_PX || Math.abs(deltaY) >= Math.abs(deltaX))
            return;
        const isRtl = document.documentElement.dir === "rtl";
        const wantsNext = (deltaX < 0) !== isRtl;
        const { previous, next } = getNeighbors();
        const chapter = wantsNext ? next : previous;
        if (!chapter) return;
        openEntry(chapter);
    }, { passive: true });
}
