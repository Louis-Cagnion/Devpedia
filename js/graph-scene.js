/*
 * What a graph shows: which chapters are drawn, colours, radii and stacking order of dots and
 * links, and the priority of titles. Pure functions.
 */

/* Three hues checked all-pairs on --bg-deep. Colour only tells a cluster from its
   neighbours: the category is always named in text. */
const CATEGORY_TONES = ["#338ced", "#d28e05", "#e24d8b"];
/* Page of the whole graph: one hue per category, at least 3:1 on --bg-deep. Neighbours in
   this list are far apart, as they go to clusters that follow each other around the map. */
export const MAP_TONES = [
    "#f0de00", "#1290a2", "#f68afc", "#ba9606", "#7866f0", "#fcae9c",
    "#009c12", "#36f6fc", "#cc48a8", "#36d872", "#de4212", "#84b4fc",
];
// Zoom levels of a map, as multiples of the scale that shows all of it.
const NAMES_UNTIL = 2.2;
const TITLES_FROM = 1.35;
// Screen area each chapter title of a map gets, in square pixels.
const AREA_PER_TITLE = { idle: 15000, selected: 7000 };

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
 * @brief Size and mean position of each category, in the order they first appear.
 *
 * @param {{c: string, x: number, y: number}[]} nodes chapters of graph.json
 *
 * @returns {{c: string, count: number, x: number, y: number}[]}
 */
export function categoryCentres(nodes) {
    const sums = new Map();
    for (const { c, x, y } of nodes) {
        const sum = sums.get(c) ?? { c, count: 0, x: 0, y: 0 };
        sums.set(c, sum);
        sum.count += 1;
        sum.x += x;
        sum.y += y;
    }
    return [...sums.values()]
        .map(({ c, count, x, y }) => ({ c, count, x: x / count, y: y / count }));
}

/**
 * @brief Gives each category a tone so that two clusters that touch differ: categories are
 * taken in turn around the centre of the map. Beyond the palette's size, tones are used again.
 *
 * @param {{c: string, x: number, y: number}[]} nodes every node of graph.json
 * @param {string[]} [palette] at least three tones
 *
 * @returns {Map<string, string>} category identifier to "#rrggbb"
 */
export function categoryTones(nodes, palette = CATEGORY_TONES) {
    const centres = categoryCentres(nodes);
    const mean = key => centres.reduce((total, one) => total + one[key], 0) / centres.length;
    const [x, y] = [mean("x"), mean("y")];
    const around = centres
        .sort((a, b) => Math.atan2(a.y - y, a.x - x) - Math.atan2(b.y - y, b.x - x));
    const tones = new Map(
        around.map(({ c }, i) => [c, palette[i % palette.length]]),
    );
    // The last one closes the ring next to the first: it must not repeat its tone.
    if (around.length > 1 && (around.length - 1) % palette.length === 0)
        tones.set(around.at(-1).c, palette[1]);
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

/** @brief Direct neighbours of a node, when the caller gives no other neighbourhood. */
function directOnly(scene, position) {
    return { first: scene.adjacency[position], second: [] };
}

/**
 * @brief Style of every dot and link of a scene. With a selection, the chosen chapter and its
 * neighbourhood stay, the rest fades out.
 *
 * Order "z": faded links 0, lit links 1, faded dots 2, lit dots 3, chosen dot 4.
 *
 * @param {object} scene {nodes: {degree, color}[], edges, adjacency, center}
 * @param {{selected: ?number, theme: object, factor: number, near: (object|undefined)}} state
 * "selected" is a position in scene.nodes, "near" the {first, second} positions around it
 *
 * @returns {{nodes: object[], edges: object[]}} {color, radius, z} and {color, width, z}
 */
export function buildStyle(scene, { selected, theme, factor, near }) {
    const focus = selected ?? scene.center;
    const around = selected === null ? null : near ?? directOnly(scene, selected);
    const lit = around && new Set([selected, ...around.first, ...around.second]);
    // Links of the second level leave from the first one.
    const relays = new Set(around?.second.length ? around.first : []);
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
    const onward = mixColor(theme.accent, theme.background, 0.65);
    const edges = scene.edges.map(([a, b]) => {
        if (!lit)
            return { color: quiet, width: 1, z: 0 };
        if (a === selected || b === selected)
            return { color: bright, width: 1.5, z: 1 };
        return (relays.has(a) || relays.has(b)) && lit.has(a) && lit.has(b)
            ? { color: onward, width: 1, z: 1 }
            : { color: hidden, width: 1, z: 0 };
    });
    return { nodes, edges };
}

/**
 * @brief Number of relations of each node of a graph.
 *
 * @param {{nodes: object[], edges: number[][]}} graph shape of graph.json
 *
 * @returns {number[]} in the order of the nodes
 */
export function degreesOf({ nodes, edges }) {
    const degrees = nodes.map(() => 0);
    for (const [a, b] of edges) {
        degrees[a] += 1;
        degrees[b] += 1;
    }
    return degrees;
}

/**
 * @brief Relations between some chapters, as pairs of positions in "chapters".
 *
 * @param {number[][]} edges relations of graph.json
 * @param {{index: number}[]} chapters each with its node index in the graph
 *
 * @returns {number[][]}
 */
export function edgesBetween(edges, chapters) {
    const positions = new Map(chapters.map(({ index }, position) => [index, position]));
    return edges
        .filter(([a, b]) => positions.has(a) && positions.has(b))
        .map(([a, b]) => [positions.get(a), positions.get(b)]);
}

/**
 * @brief Scene of the whole graph: every chapter keeps the position computed in graph.json,
 * and each category gets a name at its centre, the largest first.
 *
 * @param {{nodes: object[], edges: number[][]}} graph
 * @param {{index: number, c: string, category: string}[]} chapters those to draw, with what
 * createGraphView() reads: title, degree and color
 *
 * @returns {object} see createGraphView()
 */
export function mapScene(graph, chapters) {
    const places = chapters.map(({ index }) => graph.nodes[index]);
    const names = new Map(chapters.map(({ c, category }) => [c, category]));
    const clusters = categoryCentres(places)
        .sort((a, b) => b.count - a.count)
        .map(({ c, x, y }) => ({ title: names.get(c), x, y }));
    return {
        nodes: chapters,
        edges: edgesBetween(graph.edges, chapters),
        center: null,
        map: { clusters },
        arrange: () => places,
    };
}

/**
 * @brief What a map writes at a given zoom: the 490 titles never show together. Category
 * names in the overview, then the titles of the most connected chapters; a selection drops the
 * names.
 *
 * @param {number} zoom camera scale, as a multiple of the one that shows everything
 * @param {boolean} selected whether a chapter is chosen
 * @param {number} area square pixels of the frame
 *
 * @returns {{names: boolean, limit: number}} "limit" is the most chapter titles written, the
 * chosen chapter's aside
 */
export function mapDetail(zoom, selected, area) {
    const names = !selected && zoom < NAMES_UNTIL;
    if (!selected && zoom < TITLES_FROM)
        return { names, limit: 0 };
    const share = selected ? AREA_PER_TITLE.selected : AREA_PER_TITLE.idle;
    return { names, limit: Math.floor(area / share) };
}

/**
 * @brief Positions of the scene in the order their titles deserve a place: the chosen
 * chapter, then the most connected. With a selection, only it and its neighbourhood, the
 * direct neighbours first.
 *
 * @param {object} scene {nodes: {degree}[], adjacency, center}
 * @param {?number} selected position in scene.nodes
 * @param {{first: number[], second: number[]}} [near] positions around the selection
 *
 * @returns {number[]}
 */
export function labelOrder(scene, selected, near) {
    const chosen = selected ?? scene.center;
    const around = selected === null ? null : near ?? directOnly(scene, selected);
    const pool = around
        ? [selected, ...around.first, ...around.second]
        : scene.nodes.map((_, i) => i);
    const far = new Set(around?.second);
    const degree = i => scene.nodes[i].degree;
    const chosenFirst = (a, b) => (b === chosen) - (a === chosen);
    return pool.sort((a, b) => chosenFirst(a, b)
        || far.has(a) - far.has(b)
        || degree(b) - degree(a)
        || a - b);
}
