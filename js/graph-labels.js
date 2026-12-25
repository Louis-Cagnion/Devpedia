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
 * right or left; with "corners", at the four corners too.
 *
 * @param {{x: number, y: number, radius: number, width: number, height: number,
 * corners: (boolean|undefined)}} candidate
 *
 * @returns {Generator<{left: number, top: number}>}
 */
function* slots({ x, y, radius, width, height, corners }) {
    yield { left: x - width / 2, top: y + radius + 3 };
    yield { left: x - width / 2, top: y - radius - 3 - height };
    yield { left: x + radius + 5, top: y - height / 2 };
    yield { left: x - radius - 5 - width, top: y - height / 2 };
    if (!corners)
        return;
    for (const left of [x + radius, x - radius - width])
        for (const top of [y + radius, y - radius - height])
            yield { left, top };
}

/**
 * @brief Candidate top-left corners of a category name: centred on its cluster, then further
 * and further away until a free place is found.
 *
 * @param {{x: number, y: number, width: number, height: number}} candidate
 *
 * @returns {Generator<{left: number, top: number}>}
 */
function* clusterSlots({ x, y, width, height }) {
    const left = x - width / 2;
    const top = y - height / 2;
    yield { left, top };
    for (let ring = 1; ring <= 6; ring += 1) {
        const dy = ring * (height / 2 + 6);
        const dx = ring * (width / 3 + 6);
        yield { left, top: top - dy };
        yield { left, top: top + dy };
        yield { left: left - dx, top };
        yield { left: left + dx, top };
        yield { left: left - dx, top: top - dy };
        yield { left: left + dx, top: top + dy };
        yield { left: left + dx, top: top - dy };
        yield { left: left - dx, top: top + dy };
    }
}

/**
 * @brief Places titles in priority order, skipping those that would cover a previous one.
 * A "forced" title or a "cluster" name may slide back inside the viewport and does not count
 * against "limit"; a "corners" title may slide sideways only. Candidates whose anchor is off
 * screen are ignored.
 *
 * @param {object[]} candidates {x, y, radius, width, height, forced, cluster, corners},
 * best first
 * @param {{width: number, height: number, obstacles: object[], limit: (number|undefined)}}
 * view "obstacles" are rectangles {left, top, width, height} no title may cover
 *
 * @returns {object[]} the placed candidates, each with "left" and "top"
 */
export function placeLabels(candidates, { width, height, obstacles, limit = Infinity }) {
    const taken = [...obstacles];
    const placed = [];
    let counted = 0;
    for (const candidate of candidates) {
        const free = candidate.forced || candidate.cluster;
        if (!free && counted >= limit)
            continue;
        if (candidate.x < 0 || candidate.x > width || candidate.y < 0 || candidate.y > height)
            continue;
        for (const slot of candidate.cluster ? clusterSlots(candidate) : slots(candidate)) {
            const box = { ...slot, width: candidate.width, height: candidate.height };
            // With "corners", a title too near a side slides back along its dot.
            if (free || candidate.corners)
                box.left = Math.max(2, Math.min(box.left, width - box.width - 2));
            if (free) {
                box.top = Math.max(2, Math.min(box.top, height - box.height - 2));
            }
            const inside = box.left >= 0 && box.top >= 0
                && box.left + box.width <= width && box.top + box.height <= height;
            if (!inside || taken.some(other => intersects(box, other, 3)))
                continue;
            taken.push(box);
            placed.push({ ...candidate, left: box.left, top: box.top });
            counted += free ? 0 : 1;
            break;
        }
    }
    return placed;
}
