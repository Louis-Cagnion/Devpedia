/*
 * Tests of the pure layout of the clustered local view of the knowledge graph,
 * js/graph-cluster.js, on small made-up data. Run with: node --test tests/*.test.js
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { clusterLayout } from "../js/graph-cluster.js";

const BOXES = [{ width: 300, height: 480 }, { width: 800, height: 480 }];
// Room left to rounding errors, in pixels.
const EPSILON = 1e-6;

/* 41 neighbours: "web" is only one link away, "outils" only two links away. */
const FIRST = level({ web: 6, data: 5, reseau: 3, systeme: 1 });
const SECOND = level({ data: 12, reseau: 8, systeme: 4, outils: 2 });
const COUNTS = { web: 6, data: 17, reseau: 11, systeme: 5, outils: 2 };

/**
 * @brief Made-up neighbours whose categories are interleaved in the received order.
 *
 * level({ web: 2, data: 1 }) -> categories web, data, web
 *
 * @param {Object<string, number>} counts number of chapters of each category
 *
 * @returns {{c: string, degree: number}[]}
 */
function level(counts) {
    const rounds = Math.max(...Object.values(counts));
    return Array.from({ length: rounds }, (_, round) => Object.keys(counts)
        .filter(c => counts[c] > round))
        .flat()
        .map((c, i) => ({ c, degree: i % 7 }));
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * @brief Each unordered pair of a list.
 *
 * @param {Array} items
 *
 * @returns {Array[]}
 */
const pairs = items => items.flatMap((a, i) => items.slice(i + 1).map(b => [a, b]));

/**
 * @brief Checks that every number of a layout is finite.
 *
 * @param {{positions: object[], clouds: object[]}} layout
 */
function assertFinite({ positions, clouds }) {
    const numbers = [
        ...positions.flatMap(({ x, y }) => [x, y]),
        ...clouds.flatMap(({ x, y, radius, count }) => [x, y, radius, count]),
    ];
    assert.ok(numbers.every(Number.isFinite), numbers.join(" "));
}

describe("clusterLayout", () => {
    test("one cloud per category of either level, counting both levels", () => {
        const { clouds } = clusterLayout(FIRST, SECOND, BOXES[0]);

        assert.equal(clouds.length, Object.keys(COUNTS).length);
        assert.deepEqual(Object.fromEntries(clouds.map(({ c, count }) => [c, count])), COUNTS);
    });

    for (const box of BOXES) {
        const size = `${box.width} x ${box.height}`;

        test(`${size}: the chapter is at (0, 0), then one place per neighbour`, () => {
            const layout = clusterLayout(FIRST, SECOND, box);

            assert.equal(layout.positions.length, 1 + FIRST.length + SECOND.length);
            assert.deepEqual(layout.positions[0], { x: 0, y: 0 });
            assertFinite(layout);
        });

        test(`${size}: each neighbour, in the received order, is in its cloud`, () => {
            const { positions, clouds } = clusterLayout(FIRST, SECOND, box);

            [...FIRST, ...SECOND].forEach(({ c }, i) => {
                const cloud = clouds.find(candidate => candidate.c === c);
                assert.ok(
                    distance(positions[i + 1], cloud) <= cloud.radius + EPSILON,
                    `neighbour ${i} is outside the cloud "${c}"`,
                );
            });
        });

        test(`${size}: the clouds overlap neither each other nor the centre`, () => {
            const { clouds } = clusterLayout(FIRST, SECOND, box);

            for (const [a, b] of pairs(clouds))
                assert.ok(
                    distance(a, b) >= a.radius + b.radius - EPSILON,
                    `"${a.c}" overlaps "${b.c}"`,
                );
            for (const cloud of clouds)
                assert.ok(
                    Math.hypot(cloud.x, cloud.y) >= cloud.radius - EPSILON,
                    `"${cloud.c}" covers the centre`,
                );
        });

        test(`${size}: a more populated cloud is never smaller`, () => {
            const { clouds } = clusterLayout(FIRST, SECOND, box);
            const radii = [...clouds].sort((a, b) => a.count - b.count).map(c => c.radius);

            assert.deepEqual(radii, [...radii].sort((a, b) => a - b));
        });

        test(`${size}: all the points have distinct places inside the box`, () => {
            const { positions } = clusterLayout(FIRST, SECOND, box);

            for (const [a, b] of pairs(positions))
                assert.ok(distance(a, b) > 1, `two points at ${a.x}, ${a.y}`);
            for (const { x, y } of positions)
                assert.ok(
                    Math.abs(x) <= box.width / 2 && Math.abs(y) <= box.height / 2,
                    `point out of the box at ${x}, ${y}`,
                );
        });
    }

    test("the same input gives the same layout and is not modified", () => {
        const [first, second] = [structuredClone(FIRST), structuredClone(SECOND)];
        const layout = clusterLayout(first, second, BOXES[0]);

        assert.deepEqual(clusterLayout(first, second, BOXES[0]), layout);
        assert.deepEqual([first, second], [FIRST, SECOND]);
    });

    test("empty lists give the centre alone and no cloud", () => {
        assert.deepEqual(
            clusterLayout([], [], BOXES[0]),
            { positions: [{ x: 0, y: 0 }], clouds: [] },
        );
    });

    test("a null box still gives finite numbers", () => {
        const layout = clusterLayout(FIRST, SECOND, { width: 0, height: 0 });

        assert.equal(layout.positions.length, 42);
        assertFinite(layout);
    });
});
