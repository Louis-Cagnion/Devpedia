/* Clicks on the links written inside a page: a separate reason to change from router.js's
   rendering. */

import { createTag } from "./tags.js";
import { parseNavParams } from "./nav-url.js";

/**
 * @brief Opens an external link the same way a native click would (respecting `target`/`rel`),
 * via a throwaway anchor outside `.pageBody`: needed because a plain click no longer triggers
 * a link's own default action once it sits inside a `contenteditable` ancestor (cf. pageBody,
 * set up so its text stays caret-navigable character by character, links included).
 *
 * @param {HTMLAnchorElement} link
 */
function activateExternalLink(link) {
    const proxy = createTag("a", {}, {href: link.href, target: link.target, rel: link.rel});
    document.body.append(proxy);
    proxy.click();
    proxy.remove();
}

/**
 * @brief Intercepts a plain click on any in-content link so it still activates despite
 * `.pageBody` being `contenteditable` (cf. activateExternalLink): an in-content cross-chapter
 * link (`.contentLink`) navigates through the SPA router instead of triggering a full page
 * reload, anything else opens like a native click would. A click carrying a modifier key or a
 * non-primary button is left alone so "open in a new tab" still works, and so is a click its
 * link has already handled (breadcrumb, previous/next).
 *
 * @param {HTMLElement} pageDiv
 * @param {(target: Object) => boolean} openTarget returns whether it navigated to a
 *   {@link parseNavParams} target
 */
export function attachContentLinkHandler(pageDiv, openTarget) {
    pageDiv.addEventListener("click", (e) => {
        if (e.defaultPrevented) return;
        const link = e.target.closest("a");
        const isModified = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
        if (!link || e.button !== 0 || isModified) return;
        if (!link.classList.contains("contentLink")) {
            e.preventDefault();
            activateExternalLink(link);
            return;
        }
        const target = parseNavParams(link.href);
        if (!target || !openTarget(target)) return;
        e.preventDefault();
    });
}
