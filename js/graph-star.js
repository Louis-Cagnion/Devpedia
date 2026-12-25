/*
 * Star disposition of a local view: the chapter in the middle, its neighbours on rounded
 * rings around it, grouped by category. Pure and deterministic, no force simulation.
 */

// 2 is an ellipse; above, the sides straighten and more titles fit one above the other.
const SQUARENESS = 6;
const SPACING = 22;
const RING_STEP = 0.16;
const OUTER = 1.45;
const GROUP_GAP = 0.6;
const SAMPLES = 1440;
// Dots need less room side by side than one above the other, where their titles stack.
const ACROSS = 1.2;

/**
 * @brief Outline of a ring, as sampled points with their distance along it, from the top,
 * clockwise.
 *
 * @param {number} rx half width
 * @param {number} ry half height
 *
 * @returns {{x: number, y: number, length: number, turn: number}[]}
 */
function outline(rx, ry) {
    let length = 0;
    let previous = null;
    return Array.from({ length: SAMPLES + 1 }, (_, i) => {
        const angle = (i / SAMPLES) * 2 * Math.PI - Math.PI / 2;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const reach = (Math.abs(cos / rx) ** SQUARENESS + Math.abs(sin / ry) ** SQUARENESS)
            ** (-1 / SQUARENESS);
        const point = { x: reach * cos, y: reach * sin };
        if (previous)
            length += Math.hypot((point.x - previous.x) * ACROSS, point.y - previous.y);
        previous = point;
        return { ...point, length, turn: i / SAMPLES };
    });
}

/**
 * @brief "count" places on concentric rings, in clockwise order. A new ring, inwards or
 * outwards, opens when the previous ones cannot keep SPACING between two dots.
 *
 * @param {number} count
 * @param {number} rx half width of the first ring
 * @param {number} ry half height of the first ring
 * @param {number} step change of scale from a ring to the next
 *
 * @returns {{x: number, y: number, turn: number}[]}
 */
function places(count, rx, ry, step) {
    const rings = [];
    let room = 0;
    for (let i = 0; room < count; i += 1) {
        // Inward rings stop shrinking at 40 %: the last one then takes all that is left.
        const scale = Math.max(1 + i * step, 0.4);
        const path = outline(rx * scale, ry * scale);
        const length = path.at(-1).length;
        const capacity = scale === 0.4 ? count : Math.max(1, Math.floor(length / SPACING));
        rings.push({ path, length, capacity });
        room += capacity;
    }
    let left = count;
    let lengthLeft = rings.reduce((sum, ring) => sum + ring.length, 0);
    return rings.flatMap(({ path, length, capacity }, r) => {
        const share = r === rings.length - 1
            ? left
            : Math.min(capacity, Math.round((left * length) / lengthLeft));
        left -= share;
        lengthLeft -= length;
        let sample = 0;
        return Array.from({ length: share }, (_, i) => {
            // Rings are offset by half a place so that their dots do not line up.
            const target = ((i + (r % 2 ? 1 : 0.5)) / share) * length;
            while (path[sample].length < target && sample < SAMPLES)
                sample += 1;
            return path[sample];
        });
    }).sort((a, b) => a.turn - b.turn);
}

/**
 * @brief Positions of one level: categories follow each other around the ring, separated by
 * a small gap; inside a category the most connected chapter comes first.
 *
 * @param {{c: string, degree: number}[]} nodes
 * @param {number} rx half width of the first ring
 * @param {number} ry half height of the first ring
 * @param {number} step see places()
 *
 * @returns {{x: number, y: number}[]} in the order of "nodes"
 */
function level(nodes, rx, ry, step) {
    const order = nodes.map((_, i) => i).sort((a, b) =>
        nodes[a].c.localeCompare(nodes[b].c)
        || nodes[b].degree - nodes[a].degree
        || a - b);
    const groups = new Set(nodes.map((node) => node.c)).size;
    const gaps = groups > 1 ? Math.round(groups * GROUP_GAP) : 0;
    const free = places(nodes.length + gaps, rx, ry, step);
    const result = [];
    let group = 0;
    order.forEach((index, rank) => {
        if (rank && nodes[index].c !== nodes[order[rank - 1]].c)
            group += 1;
        const gap = groups > 1 ? Math.round((group * gaps) / groups) : 0;
        const { x, y } = free[rank + gap];
        result[index] = { x, y };
    });
    return result;
}

/**
 * @brief World positions of a star, one unit being one screen pixel when the first level
 * fills the box.
 *
 * starLayout(first, [], { width: 300, height: 480 }) -> [centre, ...first]
 *
 * @param {{c: string, degree: number}[]} first chapters one link away
 * @param {{c: string, degree: number}[]} second chapters two links away, may be empty
 * @param {{width: number, height: number}} box room for the first level, in pixels
 *
 * @returns {{x: number, y: number}[]} the centre, then "first", then "second"
 */
export function starLayout(first, second, { width, height }) {
    const [rx, ry] = [Math.max(width, SPACING) / 2, Math.max(height, SPACING) / 2];
    return [
        { x: 0, y: 0 },
        ...level(first, rx, ry, -RING_STEP),
        ...level(second, rx * OUTER, ry * OUTER, RING_STEP),
    ];
}
