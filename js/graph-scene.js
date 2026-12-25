/*
 * What a graph shows: which chapters are drawn, colours, radii and stacking order of dots and
 * links, and the priority of titles. Pure functions.
 */

/* Three hues checked all-pairs on --bg-deep. Colour only tells a cluster from its
   neighbours: the category is always named in text. */
const CATEGORY_TONES = ["#338ced", "#d28e05", "#e24d8b"];

/**
 * @brief Blends a colour towards another one.
 *
 * @param {string} color "#rrggbb"
 * @param {string} base "#rrggbb"
 * @param {number} amount share of "base", from 0 to 1
 *
 * @returns {string} "#rrggbb"
 */
function mixColor(color, base, amount) {
    const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const target = channels(base);
    const mixed = channels(color).map((value, i) => value + (target[i] - value) * amount);
    return `#${mixed.map(v => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * @brief Gives each category a tone so that two clusters that touch differ: categories are
 * taken in turn around the centre of the map.
 *
 * @param {{c: string, x: number, y: number}[]} nodes every node of graph.json
 *
 * @returns {Map<string, string>} category identifier to "#rrggbb"
 */
export function categoryTones(nodes) {
    const sums = new Map();
    for (const { c, x, y } of nodes) {
        const sum = sums.get(c) ?? { c, count: 0, x: 0, y: 0 };
        sums.set(c, sum);
        sum.count += 1;
        sum.x += x;
        sum.y += y;
    }
    const centres = [...sums.values()]
        .map(({ c, count, x, y }) => ({ c, x: x / count, y: y / count }));
    const mean = key => centres.reduce((total, one) => total + one[key], 0) / centres.length;
    const [x, y] = [mean("x"), mean("y")];
    const around = centres
        .sort((a, b) => Math.atan2(a.y - y, a.x - x) - Math.atan2(b.y - y, b.x - x));
    const tones = new Map(
        around.map(({ c }, i) => [c, CATEGORY_TONES[i % CATEGORY_TONES.length]]),
    );
    // The last one closes the ring next to the first: it must not repeat its tone.
    if (around.length > 1 && (around.length - 1) % CATEGORY_TONES.length === 0)
        tones.set(around.at(-1).c, CATEGORY_TONES[1]);
    return tones;
}

/**
 * @brief Chapters drawn when the neighbourhood is too large: the direct neighbours first,
 * then those of the second level, each level by decreasing number of relations.
 *
 * @param {{degree: number}[]} first chapters one link away
 * @param {{degree: number}[]} second chapters two links away, may be empty
 * @param {number} limit most chapters drawn, both levels together
 *
 * @returns {{first: object[], second: object[]}} new lists, in the received order when
 * nothing is left out
 */
export function drawnNeighbors(first, second, limit) {
    if (first.length + second.length <= limit)
        return { first: [...first], second: [...second] };
    const best = (chapters, count) =>
        [...chapters].sort((a, b) => b.degree - a.degree).slice(0, count);
    const near = best(first, limit);
    return { first: near, second: best(second, limit - near.length) };
}

/**
 * @brief Screen radius of a dot.
 *
 * @param {number} degree number of relations of the chapter
 * @param {number} factor zoom multiplier, see sizeFactor()
 * @param {boolean} focus true for the chosen chapter
 *
 * @returns {number} pixels
 */
export function dotRadius(degree, factor, focus = false) {
    const radius = (2.2 + 0.9 * Math.sqrt(degree)) * factor;
    return focus ? Math.max(radius * 1.2, 7) : radius;
}

/**
 * @brief Style of every dot and link of a scene. With a selection, the chosen chapter and its
 * neighbours stay, the rest fades out.
 *
 * Order "z": faded links 0, lit links 1, faded dots 2, lit dots 3, chosen dot 4.
 *
 * @param {object} scene {nodes: {degree, color}[], edges, adjacency, center}
 * @param {{selected: ?number, theme: object, factor: number}} state "selected" is a position
 * in scene.nodes
 *
 * @returns {{nodes: object[], edges: object[]}} {color, radius, z} and {color, width, z}
 */
export function buildStyle(scene, { selected, theme, factor }) {
    const focus = selected ?? scene.center;
    const lit = selected === null
        ? null
        : new Set([selected, ...scene.adjacency[selected]]);
    const nodes = scene.nodes.map((node, i) => {
        const radius = dotRadius(node.degree, factor, i === focus);
        if (i === focus)
            return { color: theme.text, radius, z: 4 };
        return !lit || lit.has(i)
            ? { color: node.color, radius, z: 3 }
            : { color: mixColor(node.color, theme.background, 0.8), radius, z: 2 };
    });
    // The more links, the fainter each one: a dense graph must not turn into a grey disc.
    const fade = scene.edges.length > 3000 ? 0.93 : scene.edges.length > 300 ? 0.86 : 0.66;
    const quiet = mixColor(theme.muted, theme.background, fade);
    const hidden = mixColor(theme.muted, theme.background, 0.95);
    const bright = mixColor(theme.accent, theme.background, 0.25);
    const edges = scene.edges.map(([a, b]) => {
        if (!lit)
            return { color: quiet, width: 1, z: 0 };
        return a === selected || b === selected
            ? { color: bright, width: 1.5, z: 1 }
            : { color: hidden, width: 1, z: 0 };
    });
    return { nodes, edges };
}

/**
 * @brief Positions of the scene in the order their titles deserve a place: the chosen
 * chapter, then the most connected. With a selection, only it and its neighbours.
 *
 * @param {object} scene {nodes: {degree}[], adjacency, center}
 * @param {?number} selected position in scene.nodes
 *
 * @returns {number[]}
 */
export function labelOrder(scene, selected) {
    const chosen = selected ?? scene.center;
    const pool = selected === null
        ? scene.nodes.map((_, i) => i)
        : [selected, ...scene.adjacency[selected]];
    const degree = i => scene.nodes[i].degree;
    const chosenFirst = (a, b) => (b === chosen) - (a === chosen);
    return pool.sort((a, b) => chosenFirst(a, b) || degree(b) - degree(a) || a - b);
}
