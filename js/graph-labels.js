/*
 * Chooses which titles of a graph are drawn and where, so that no two of them overlap. Pure
 * functions: text widths come from a "measure" function given by the caller.
 */

/**
 * @brief Splits a title into lines no wider than maxWidth; a word is never cut.
 *
 * @param {string} text
 * @param {number} maxWidth pixels
 * @param {(line: string) => number} measure width of a line in pixels
 *
 * @returns {string[]}
 */
export function wrapText(text, maxWidth, measure) {
    const lines = [];
    for (const word of text.split(/ +/)) {
        const joined = lines.length ? `${lines.at(-1)} ${word}` : word;
        // French punctuation is preceded by a space and must not start a line.
        if (lines.length && (measure(joined) <= maxWidth || /^[:;!?»]$/.test(word)))
            lines[lines.length - 1] = joined;
        else
            lines.push(word);
    }
    return lines;
}

function intersects(a, b, gap) {
    return a.left < b.left + b.width + gap
        && b.left < a.left + a.width + gap
        && a.top < b.top + b.height + gap
        && b.top < a.top + a.height + gap;
}

/**
 * @brief Candidate top-left corners of a title around its dot, best first: below, above,
 * right or left; around a "hub" (centre of a star), first on the side facing it.
 *
 * @param {{x: number, y: number, radius: number, width: number, height: number,
 * hub: ?{x: number, y: number}}} candidate
 *
 * @returns {Generator<{left: number, top: number}>}
 */
function* slots({ x, y, radius, width, height, hub }) {
    if (hub) {
        const left = x < hub.x ? x + radius + 5 : x - radius - 5 - width;
        for (const shift of [0.5, 0.15, 0.85])
            yield { left, top: y - height * shift };
    }
    yield { left: x - width / 2, top: y + radius + 3 };
    yield { left: x - width / 2, top: y - radius - 3 - height };
    yield { left: x + radius + 5, top: y - height / 2 };
    yield { left: x - radius - 5 - width, top: y - height / 2 };
}

/**
 * @brief Places titles in priority order, skipping those that would cover a previous one.
 * A "forced" title may slide back inside the viewport. Candidates whose dot is off screen
 * are ignored.
 *
 * @param {object[]} candidates {x, y, radius, width, height, forced, hub}, best first
 * @param {{width: number, height: number, obstacles: object[]}} view "obstacles" are
 * rectangles {left, top, width, height} no title may cover
 *
 * @returns {object[]} the placed candidates, each with "left" and "top"
 */
export function placeLabels(candidates, { width, height, obstacles }) {
    const taken = [...obstacles];
    const placed = [];
    for (const candidate of candidates) {
        if (candidate.x < 0 || candidate.x > width || candidate.y < 0 || candidate.y > height)
            continue;
        for (const slot of slots(candidate)) {
            const box = { ...slot, width: candidate.width, height: candidate.height };
            if (candidate.forced) {
                box.left = Math.max(2, Math.min(box.left, width - box.width - 2));
                box.top = Math.max(2, Math.min(box.top, height - box.height - 2));
            }
            const inside = box.left >= 0 && box.top >= 0
                && box.left + box.width <= width && box.top + box.height <= height;
            if (!inside || taken.some(other => intersects(box, other, 3)))
                continue;
            taken.push(box);
            placed.push({ ...candidate, left: box.left, top: box.top });
            break;
        }
    }
    return placed;
}
