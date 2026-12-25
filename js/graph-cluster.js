/*
 * Clustered disposition of a local view: the chapter in the middle, and around it one cloud of
 * dots per category, sized by its number of chapters. Pure and deterministic. A world unit is
 * a screen pixel when the camera shows the whole box.
 */
import { wrapText } from "./graph-labels.js";

// Room kept above a cloud for its name: widest line, a guess of its 13px bold glyphs, and the
// space between the name and the cloud.
export const NAME = { width: 132, line: 16, glyph: 8, lift: 6 };
// Longest name of two lines, taken for a nameless cloud.
const UNKNOWN_NAME = "x".repeat(16).concat(" ", "x".repeat(16));
// Room kept around the chapter for its ring and its title, written below it.
const CENTRE = { width: 190, above: 18, below: 68 };
const GAP = 20;
const MIN_RADIUS = 18;
// Radius of a cloud of n chapters: scale * sqrt(n + 1), the scale never above this.
const MAX_SCALE = 48;
// A dot stays this far inside its cloud.
const DOT_ROOM = 10;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
// Smallest box worked on: below, the camera zooms out.
const MIN_BOX = 200;

/** @brief Distance from a point to a rectangle, 0 inside. */
function distanceToRect(x, y, { left, top, width, height }) {
    return Math.hypot(
        Math.max(left - x, 0, x - left - width),
        Math.max(top - y, 0, y - top - height),
    );
}

const rectsMeet = (a, b) => a.left < b.left + b.width && b.left < a.left + a.width
    && a.top < b.top + b.height && b.top < a.top + a.height;

/** @brief Room for a category name, wrapped as it will be on the canvas. */
function nameSize(name = UNKNOWN_NAME) {
    const measure = line => line.length * NAME.glyph;
    const lines = wrapText(name, NAME.width, measure);
    return {
        width: Math.min(Math.max(...lines.map(measure)) + 4, NAME.width),
        height: lines.length * NAME.line + 2 + NAME.lift,
    };
}

const nameRect = ({ x, y, radius, name: { width, height } }) =>
    ({ left: x - width / 2, top: y - radius - height, width, height });

/**
 * @brief Whether two clouds, names included, stay clear of each other.
 *
 * @param {{x: number, y: number, radius: number, name: object}} a
 * @param {{x: number, y: number, radius: number, name: object}} b
 *
 * @returns {boolean}
 */
function apart(a, b) {
    const [nameA, nameB] = [nameRect(a), nameRect(b)];
    return Math.hypot(a.x - b.x, a.y - b.y) >= a.radius + b.radius + GAP
        && distanceToRect(a.x, a.y, nameB) >= a.radius
        && distanceToRect(b.x, b.y, nameA) >= b.radius
        && !rectsMeet(nameA, nameB);
}

// Cost of a place, from its distance to the chapter in the proportions of the box.
const NEAR = remoteness => remoteness;
const FAR = remoteness => -remoteness;

/**
 * @brief Places one disc after the other, each at the cheapest place the previous ones leave.
 *
 * @param {{radius: number, name: {width: number, height: number}}[]} discs largest first
 * @param {{width: number, height: number}} box centred on the chapter
 * @param {(remoteness: number) => number} costOf NEAR or FAR
 *
 * @returns {?object[]} the discs, each with "x" and "y"; null when one finds no place
 */
function pack(discs, { width, height }, costOf) {
    const centreWidth = Math.min(CENTRE.width, width * 0.6);
    const centre = {
        left: -centreWidth / 2,
        top: -CENTRE.above,
        width: centreWidth,
        height: CENTRE.above + CENTRE.below,
    };
    const step = Math.max(4, Math.min(width, height) / 90);
    const placed = [];
    for (const { radius, name } of discs) {
        const reach = width / 2 - Math.max(radius, name.width / 2);
        const bottom = height / 2 - radius;
        let best = null;
        let bestCost = Infinity;
        // Counted from the middle: a symmetrical box gives symmetrical places.
        for (let i = -Math.floor(reach / step); i <= reach / step; i += 1) {
            const x = i * step;
            for (let y = radius + name.height - height / 2; y <= bottom; y += step) {
                const cost = costOf((x / width) ** 2 + (y / height) ** 2);
                if (cost >= bestCost)
                    continue;
                const disc = { x, y, radius, name };
                const free = distanceToRect(x, y, centre) >= radius + GAP / 2
                    && !rectsMeet(nameRect(disc), centre)
                    && placed.every(other => apart(disc, other));
                if (free) {
                    best = disc;
                    bestCost = cost;
                }
            }
        }
        if (!best)
            return null;
        placed.push(best);
    }
    return placed;
}

/**
 * @brief Clouds of the largest size, gathered around the chapter; when they do not all fit,
 * pushed to the edges and as large as the box allows. A box too small for the smallest ones
 * is enlarged, and the camera then zooms out.
 *
 * @param {{count: number, name: (string|undefined)}[]} groups the most populated first
 * @param {{width: number, height: number}} box
 *
 * @returns {object[]} {x, y, radius, name} in the order of "groups"
 */
function largestPacking(groups, box) {
    const names = groups.map(({ name }) => nameSize(name));
    const discs = scale => groups.map(({ count }, i) => ({
        radius: Math.max(MIN_RADIUS, scale * Math.sqrt(count + 1)),
        name: names[i],
    }));
    for (let grow = 1; ; grow *= 1.25) {
        const room = {
            width: Math.max(box.width, MIN_BOX) * grow,
            height: Math.max(box.height, MIN_BOX) * grow,
        };
        let best = pack(discs(MAX_SCALE), room, NEAR);
        if (!best) {
            best = pack(discs(0), room, FAR);
            if (!best)
                continue;
            let [low, high] = [0, MAX_SCALE];
            for (let i = 0; i < 10; i += 1) {
                const scale = (low + high) / 2;
                const packed = pack(discs(scale), room, FAR);
                if (packed) {
                    best = packed;
                    low = scale;
                } else {
                    high = scale;
                }
            }
        }
        return best;
    }
}

/**
 * @brief Places of the chapters of one cloud, spread evenly on a sunflower spiral, the first
 * one at the rim, where its title has the most room; a lone one sits at the middle.
 *
 * @param {number} count
 * @param {{x: number, y: number, radius: number}} cloud
 *
 * @returns {{x: number, y: number}[]}
 */
function spiral(count, { x, y, radius }) {
    const inner = Math.max(radius - DOT_ROOM, radius * 0.7);
    return Array.from({ length: count }, (_, i) => {
        const reach = count > 1 ? inner * Math.sqrt((count - i - 0.5) / count) : 0;
        // From the upper left: two dots sit on a slant, neither hides the link of the other.
        const angle = i * GOLDEN_ANGLE + Math.PI * 1.25;
        return { x: x + reach * Math.cos(angle), y: y + reach * Math.sin(angle) };
    });
}

/**
 * @brief Positions of a local view; in a cloud, first level then most connected at the rim.
 *
 * clusterLayout(first, [], { width: 300, height: 480 }).positions -> [centre, ...first]
 *
 * @param {{c: string, degree: number, category: (string|undefined)}[]} first chapters one
 * link away, "category" being the name written above the cloud
 * @param {object[]} second chapters two links away, same shape, may be empty
 * @param {{width: number, height: number}} box room for the drawing, in pixels
 *
 * @returns {{positions: {x: number, y: number}[], clouds: object[]}} the centre, "first",
 * then "second"; clouds, most populated first: {c, x, y, radius, count, top, name}, "top"
 * the height of the highest dot, "name" the room {width, height} above the disc
 */
export function clusterLayout(first, second, box) {
    const nodes = [...first, ...second];
    const members = new Map();
    nodes.forEach(({ c }, i) => members.set(c, [...(members.get(c) ?? []), i]));
    const groups = [...members]
        .sort(([a, one], [b, other]) => other.length - one.length || a.localeCompare(b));
    const discs = groups.length
        ? largestPacking(groups.map(([, indices]) =>
            ({ count: indices.length, name: nodes[indices[0]].category })), box)
        : [];
    const far = i => i >= first.length;
    const positions = [];
    const clouds = groups.map(([c, indices], g) => {
        const ordered = [...indices].sort((a, b) => far(a) - far(b)
            || nodes[b].degree - nodes[a].degree
            || a - b);
        const places = spiral(ordered.length, discs[g]);
        places.forEach((place, rank) => {
            positions[ordered[rank]] = place;
        });
        const top = Math.min(...places.map(({ y }) => y));
        return { c, ...discs[g], top, count: indices.length };
    });
    return { positions: [{ x: 0, y: 0 }, ...positions], clouds };
}

/**
 * @brief World points that frame a layout: the chapter, and each cloud with its name.
 *
 * @param {object[]} clouds see clusterLayout()
 *
 * @returns {{x: number, y: number}[]}
 */
export function cloudCorners(clouds) {
    return [{ x: 0, y: 0 }, ...clouds.flatMap(({ x, y, radius, name }) => {
        const half = Math.max(radius, name.width / 2);
        return [
            { x: x - half, y: y - radius - name.height },
            { x: x + half, y: y + radius },
        ];
    })];
}
