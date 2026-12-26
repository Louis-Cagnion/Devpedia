/* The visitor's motion preference, read by every script which scrolls the page. */

/**
 * @brief Says how to scroll, read at each call since the setting can change at any time.
 *
 * @returns {"auto"|"smooth"} "auto", an instant jump, when less motion is asked for
 */
export function scrollBehavior() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return reduced ? "auto" : "smooth";
}
