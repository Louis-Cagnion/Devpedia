/*
 * Tests of the pure functions that decide what the knowledge graph shows, in
 * js/graph-scene.js, js/graph-labels.js and js/graph-camera.js, on small made-up data.
 * Run with: node --test tests/*.test.js
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { fitTransform, project } from "../js/graph-camera.js";
import { placeLabels } from "../js/graph-labels.js";
import { categoryTones, drawnNeighbors } from "../js/graph-scene.js";

const LIMIT = 60;

/**
 * @brief Made-up chapters of one level, with distinct numbers of relations in mixed order.
 *
 * @param {string} level prefix of the identifiers
 * @param {number} count at most 100
 * @param {number} base smallest number of relations
 *
 * @returns {{id: string, degree: number}[]}
 */
function chapters(level, count, base = 0) {
    // 37 is prime with 101: the degrees are a permutation, without ties.
    return Array.from(
        { length: count },
        (_, i) => ({ id: `${level}${i}`, degree: base + (i * 37) % 101 }),
    );
}

const ids = list => list.map(({ id }) => id).sort();
const mostLinked = (list, count) =>
    [...list].sort((a, b) => b.degree - a.degree).slice(0, count);

describe("drawnNeighbors", () => {
    test("up to 60 chapters, all of them are drawn", () => {
        const [first, second] = [chapters("a", 25), chapters("b", 35)];
        const shown = drawnNeighbors(first, second, LIMIT);

        assert.deepEqual(ids(shown.first), ids(first));
        assert.deepEqual(ids(shown.second), ids(second));
    });

    test("beyond 60, direct neighbours come first, even less connected ones", () => {
        const [first, second] = [chapters("a", 40), chapters("b", 50, 1000)];
        const shown = drawnNeighbors(first, second, LIMIT);

        assert.deepEqual(ids(shown.first), ids(first));
        assert.deepEqual(ids(shown.second), ids(mostLinked(second, 20)));
    });

    test("a first level beyond 60 keeps its most connected and no second level", () => {
        const first = chapters("a", 75);
        const shown = drawnNeighbors(first, chapters("b", 10, 1000), LIMIT);

        assert.deepEqual(ids(shown.first), ids(mostLinked(first, LIMIT)));
        assert.deepEqual(shown.second, []);
    });

    test("the given lists are not modified", () => {
        const [first, second] = [chapters("a", 40), chapters("b", 50)];
        drawnNeighbors(first, second, LIMIT);

        assert.deepEqual([first, second], [chapters("a", 40), chapters("b", 50)]);
    });
});

/**
 * @brief Made-up categories of three chapters each, clustered on a circle.
 *
 * @param {number} count number of categories
 *
 * @returns {{c: string, x: number, y: number}[]} nodes, the categories interleaved
 */
function clusters(count) {
    return [-5, 0, 5].flatMap(offset => Array.from({ length: count }, (_, i) => {
        // 5 is prime with every count used: names do not follow the order on the circle.
        const angle = ((i * 5) % count) * 2 * Math.PI / count;
        return {
            c: `category${i}`,
            x: 100 * Math.cos(angle) + offset,
            y: 100 * Math.sin(angle) - offset,
        };
    }));
}

/** @brief Category identifiers of clusters(count), in the order of the circle. */
function ringOf(count) {
    const places = Array.from({ length: count }, (_, i) => [(i * 5) % count, `category${i}`]);
    return places.sort(([a], [b]) => a - b).map(([, c]) => c);
}

describe("categoryTones", () => {
    const COUNTS = [2, 3, 4, 6, 7, 8, 9, 11, 13];

    test("each category gets one of three colours", () => {
        for (const count of COUNTS) {
            const tones = categoryTones(clusters(count));

            assert.deepEqual([...tones.keys()].sort(), ringOf(count).sort(), `${count}`);
            assert.ok(new Set(tones.values()).size <= 3, `${count}`);
            for (const tone of tones.values())
                assert.match(tone, /^#[0-9a-f]{6}$/i);
        }
    });

    test("touching clusters never share a colour, both ends of the circle included", () => {
        for (const count of COUNTS) {
            const tones = categoryTones(clusters(count));
            const ring = ringOf(count);
            ring.forEach((c, i) => {
                const before = ring.at(i - 1);
                assert.notEqual(tones.get(c), tones.get(before), `${count}: ${before}, ${c}`);
            });
        }
    });
});

const overlap = (a, b) => a.left < b.left + b.width && b.left < a.left + a.width
    && a.top < b.top + b.height && b.top < a.top + a.height;

describe("placeLabels", () => {
    /* Dots 30 px apart carry titles 70 px wide: they cannot all be written. */
    const candidates = Array.from({ length: 40 }, (_, i) => ({
        x: 20 + (i % 8) * 37,
        y: 20 + Math.floor(i / 8) * 40,
        radius: 4,
        width: 70,
        height: 16,
        forced: i === 0,
        hub: i % 2 ? { x: 150, y: 100 } : null,
    }));
    const obstacle = { left: 200, top: 0, width: 100, height: 60 };
    const view = { width: 300, height: 200, obstacles: [obstacle] };

    test("titles never cover each other nor an obstacle, and stay in the view", () => {
        const placed = placeLabels(candidates, view);

        assert.ok(placed.length > 1 && placed.length < candidates.length, `${placed.length}`);
        placed.forEach((a, i) => {
            for (const b of [obstacle, ...placed.slice(i + 1)])
                assert.ok(!overlap(a, b), JSON.stringify([a, b]));
            assert.ok(a.left >= 0 && a.left + a.width <= view.width, JSON.stringify(a));
            assert.ok(a.top >= 0 && a.top + a.height <= view.height, JSON.stringify(a));
        });
    });

    test("titles far apart are all written", () => {
        const apart = [50, 150, 250].map(x => ({ ...candidates[1], x, y: 100, hub: null }));

        assert.equal(placeLabels(apart, { ...view, obstacles: [] }).length, 3);
    });
});

describe("fitTransform", () => {
    const [width, height] = [320, 200];
    const limits = { padding: 14, maxScale: 2 };

    /* Screen rectangle of the points once framed. */
    function framed(points) {
        const transform = fitTransform(points, width, height, limits);
        const screen = points.map(point => project(transform, point));
        const xs = screen.map(({ x }) => x);
        const ys = screen.map(({ y }) => y);
        return {
            k: transform.k,
            left: Math.min(...xs),
            right: Math.max(...xs),
            top: Math.min(...ys),
            bottom: Math.max(...ys),
        };
    }

    const near = (value, expected) =>
        assert.ok(Math.abs(value - expected) < 1e-6, `${value} instead of ${expected}`);

    test("a wide or tall cloud fills the padded frame, centred", () => {
        for (const [dx, dy] of [[1300, 130], [90, 900]]) {
            const box = framed([{ x: -500, y: -90 }, { x: -500 + dx, y: -90 + dy }]);

            assert.ok(box.left >= 14 - 1e-6 && box.right <= width - 14 + 1e-6);
            assert.ok(box.top >= 14 - 1e-6 && box.bottom <= height - 14 + 1e-6);
            near(box.left + box.right, width);
            near(box.top + box.bottom, height);
            // One of the two directions uses all the room: the zoom is not too far out.
            near(Math.max((box.right - box.left) / 292, (box.bottom - box.top) / 172), 1);
        }
    });

    test("a single point or a tiny cloud is centred without over-zooming", () => {
        for (const points of [[{ x: 40, y: -7 }], [{ x: 0, y: 0 }, { x: 3, y: 2 }]]) {
            const box = framed(points);

            assert.equal(box.k, limits.maxScale);
            near(box.left + box.right, width);
            near(box.top + box.bottom, height);
        }
    });
});
