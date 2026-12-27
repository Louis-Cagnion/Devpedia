/*
 * Engraved illustrations of the pages, styled by css/page-art.css.
 */
import { createTag } from "./tags.js";
import { fetchFileToTextOrJson } from "./utils.js";

const FOLDER = "assets/illustrations";
const LIST = "./structure/illustrations.json";
const PAGE_SIZE = {width: 640, height: 427};

const ILLUSTRATIONS = {
    library: {file: "bibliotheque", width: 1280, height: 672, smallWidth: 640},
    desk: {file: "poste-et-livres", width: 640, height: 400},
};

/* Pages which have an engraving of their own, written by scripts/generate-illustrations.py. */
let drawnPages = new Set();

/**
 * @brief Reads the list of the pages drawn. Without it, no page shows its own engraving.
 */
export async function loadPageArtList() {
    try {
        drawnPages = new Set(await fetchFileToTextOrJson(LIST, "json"));
    } catch (error) {
        console.warn(`Illustrations des pages indisponibles : ${error.message}`);
    }
}

/**
 * @brief Puts an image at the head of the text of a page. An image which fails to load
 * leaves, so that no hole stays.
 *
 * @param {HTMLElement} pageDiv
 * @param {Object<string, *>} attributes of the image, its source last
 */
function prependImage(pageDiv, attributes) {
    const body = pageDiv.querySelector(".pageBody");
    if (!body) return;
    const image = createTag("img", {alt: "", ...attributes});
    image.addEventListener("error", () => image.remove());
    body.prepend(image);
}

/**
 * @brief Puts the engraving of a page beside its title, if the page has one.
 *
 * @param {HTMLElement} pageDiv
 * @param {string} key "category", "category/subject" or ".../chapter"
 *
 * @returns {boolean} false when the page has no engraving
 */
export function prependPageArt(pageDiv, key) {
    if (!drawnPages.has(key)) return false;
    prependImage(pageDiv, {
        class: "pageArt pageVignette",
        ...PAGE_SIZE,
        src: `${FOLDER}/pages/${key}.webp`,
    });
    return true;
}

/**
 * @brief Puts a shared illustration at the head of the text of a page.
 *
 * @param {HTMLElement} pageDiv
 * @param {string} name "library" or "desk"
 * @param {{className: string, eager: (Boolean|undefined)}} options `eager` for an image of
 *   the first screen
 */
export function prependIllustration(pageDiv, name, {className, eager = false}) {
    const {file, width, height, smallWidth} = ILLUSTRATIONS[name];
    const source = `${FOLDER}/${file}.webp`;
    const responsive = smallWidth && {
        srcset: `${FOLDER}/${file}-${smallWidth}.webp ${smallWidth}w, ${source} ${width}w`,
        sizes: "(min-width: 800px) 44rem, 100vw",
    };
    prependImage(pageDiv, {
        class: `pageArt ${className}`,
        width,
        height,
        ...(eager ? {} : {loading: "lazy"}),
        ...responsive,
        src: source,
    });
}
