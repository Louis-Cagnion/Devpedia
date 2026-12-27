/*
 * Engraved illustrations of the home, category and subject pages, styled by css/page-art.css.
 */
import { createTag } from "./tags.js";

const FOLDER = "assets/illustrations";

const ILLUSTRATIONS = {
    library: {file: "bibliotheque", width: 1280, height: 672, smallWidth: 640},
    desk: {file: "poste-et-livres", width: 640, height: 400},
};

/**
 * @brief Puts a decorative illustration at the head of the text of a page. An image which
 * fails to load leaves, so that no hole stays.
 *
 * @param {HTMLElement} pageDiv
 * @param {string} name "library" or "desk"
 * @param {{className: string, eager: (Boolean|undefined)}} options `eager` for an image of
 *   the first screen
 */
export function prependIllustration(pageDiv, name, {className, eager = false}) {
    const body = pageDiv.querySelector(".pageBody");
    if (!body) return;
    const {file, width, height, smallWidth} = ILLUSTRATIONS[name];
    const source = `${FOLDER}/${file}.webp`;
    const responsive = smallWidth && {
        srcset: `${FOLDER}/${file}-${smallWidth}.webp ${smallWidth}w, ${source} ${width}w`,
        sizes: "(min-width: 800px) 44rem, 100vw",
    };
    const image = createTag("img", {
        class: `pageArt ${className}`,
        alt: "",
        width,
        height,
        ...(eager ? {} : {loading: "lazy"}),
        ...responsive,
        src: source,
    });
    image.addEventListener("error", () => image.remove());
    body.prepend(image);
}
