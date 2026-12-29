/*
 * The icons of the site: a <use> of one symbol of assets/icons/sprite.svg, drawn in
 * currentColor. An icon is decorative: its element keeps a text or a name of its own.
 */
import { CATEGORIES, SUBJECTS } from "./category-identity.js";

const SVG_NS = "http://www.w3.org/2000/svg";
// scripts/version-assets.js versions this address in the published copy.
const SPRITE = "./assets/icons/sprite.svg";
const FALLBACK = "generic";
// Icons of the interface, which the identity table does not name.
export const INTERFACE_ICONS = [
    "house",
    "layers",
    "chevron-right",
    "arrow-left",
    "arrow-right",
    "search",
    "list",
    "chevron-down",
    "plus",
    "minus",
    "locate-fixed",
    "circle-help",
    "book-open",
    "menu",
    "globe",
    "ellipsis",
    "volume-2",
    "volume-x",
    "skip-back",
    "play",
    "pause",
    "rotate-ccw",
    "rewind",
    "fast-forward",
    "timer",
];
const KNOWN = new Set([
    FALLBACK,
    ...INTERFACE_ICONS,
    ...[CATEGORIES, SUBJECTS].flatMap(table => Object.values(table).map(({ icon }) => icon)),
]);
const reported = new Set();

/**
 * @brief Builds an icon hidden from screen readers, 1em wide and high unless styled.
 *
 * @param {string} name an icon name of js/category-identity.js or of INTERFACE_ICONS; any
 *   other one gives the generic icon and a warning, once per name
 *
 * @returns {SVGSVGElement}
 */
export function createIcon(name) {
    let symbol = name;
    if (!KNOWN.has(name)) {
        symbol = FALLBACK;
        if (!reported.has(name))
            console.warn(`Unknown icon "${name}": the "${FALLBACK}" icon is shown instead.`);
        reported.add(name);
    }
    const icon = document.createElementNS(SVG_NS, "svg");
    icon.setAttribute("class", "icon");
    icon.setAttribute("width", "1em");
    icon.setAttribute("height", "1em");
    icon.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(SVG_NS, "use");
    use.setAttribute("href", `${SPRITE}#${symbol}`);
    icon.append(use);
    return icon;
}

/**
 * @brief Writes an icon and a text in an element, in place of what it holds. The text alone
 * names a button: it stays if the sprite fails.
 *
 * @param {Element} element
 * @param {string} name as for createIcon()
 * @param {string} text
 */
export function setIconLabel(element, name, text) {
    element.replaceChildren(createIcon(name), text);
}
