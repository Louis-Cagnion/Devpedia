/*
 * Tests of the pure functions of the knowledge graph in the browser, js/graph-data.js and
 * js/graph-star.js, on small made-up data. Run with: node --test tests/*.test.js
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { filterGraph, neighbors, searchNodes } from "../js/graph-data.js";
import { starLayout } from "../js/graph-star.js";

/* Page "c" exists under two subjects: only the full identifier tells them apart. */
const GRAPH = {
    nodes: [
        ["reseau", null, "a"],
        ["reseau", null, "b"],
        ["web", "http", "c"],
        ["web", "http", "d"],
        ["web", "css", "e"],
        ["data", null, "f"],
        ["data", null, "isole"],
        ["web", "css", "c"],
    ].map(([c, s, p], i) => ({ c, s, p, x: i, y: -i })),
    edges: [
        [0, 1, 1],
        [0, 2, 2],
        [0, 3, 1],
        [0, 7, 1],
        [1, 2, 1],
        [1, 3, 1],
        [2, 4, 1],
        [4, 5, 1],
    ],
};

const BOX = { width: 300, height: 480 };

describe("neighbors", () => {
    test("depth 1 reads relations both ways and leaves the second level empty", () => {
        assert.deepEqual(neighbors(GRAPH, "web/http/c", 1), { first: [0, 1, 4], second: [] });
    });

    test("depth 2 is sorted, without duplicates, the chapter or the first level", () => {
        assert.deepEqual(
            neighbors(GRAPH, "web/http/c", 2),
            { first: [0, 1, 4], second: [3, 5, 7] },
        );
    });

    test("a chapter is identified by category, subject and page", () => {
        assert.deepEqual(neighbors(GRAPH, "web/css/c", 2), { first: [0], second: [1, 2, 3] });
        assert.deepEqual(neighbors(GRAPH, "reseau//b", 1), { first: [0, 2, 3], second: [] });
    });

    test("an isolated chapter has no neighbour", () => {
        assert.deepEqual(neighbors(GRAPH, "data//isole", 2), { first: [], second: [] });
    });

    test("an unknown identifier throws an error naming it", () => {
        for (const id of ["web/http/absent", "c"])
            assert.throws(
                () => neighbors(GRAPH, id, 1),
                error => error instanceof Error && error.message.includes(id),
                id,
            );
    });

    test("a depth other than 1 or 2 throws an error naming it", () => {
        for (const depth of [0, 3, NaN])
            assert.throws(
                () => neighbors(GRAPH, "web/http/c", depth),
                error => error instanceof Error && error.message.includes(String(depth)),
                String(depth),
            );
    });
});

describe("filterGraph", () => {
    test("keeps the nodes of the categories and reindexes their relations", () => {
        const filtered = filterGraph(GRAPH, ["web", "reseau"]);

        assert.deepEqual(filtered.nodes, [0, 1, 2, 3, 4, 7].map(i => GRAPH.nodes[i]));
        assert.deepEqual(filtered.edges, [
            [0, 1, 1],
            [0, 2, 2],
            [0, 3, 1],
            [0, 5, 1],
            [1, 2, 1],
            [1, 3, 1],
            [2, 4, 1],
        ]);
    });

    test("drops the relations that leave the kept categories", () => {
        const filtered = filterGraph(GRAPH, ["web", "data"]);

        assert.deepEqual(filtered.nodes, [2, 3, 4, 5, 6, 7].map(i => GRAPH.nodes[i]));
        assert.deepEqual(filtered.edges, [[0, 2, 1], [2, 3, 1]]);
    });

    test("an empty list of categories gives an empty graph", () => {
        assert.deepEqual(filterGraph(GRAPH, []), { nodes: [], edges: [] });
    });

    test("the given graph is not modified", () => {
        const graph = structuredClone(GRAPH);
        filterGraph(graph, ["web", "data"]);

        assert.deepEqual(graph, GRAPH);
    });
});

describe("searchNodes", () => {
    const NODES = [
        "Les pointeurs",
        "Élément HTML",
        "La mémoire partagée",
        "Reseau local",
        "Pointeurs de fonction",
    ].map(title => ({ title }));
    const titlesFound = text => searchNodes(NODES, text).map(node => node.title);

    test("ignores case and keeps the received order", () => {
        assert.deepEqual(
            titlesFound("POINTEURS"),
            ["Les pointeurs", "Pointeurs de fonction"],
        );
    });

    test("ignores accents, in the titles and in the text", () => {
        assert.deepEqual(titlesFound("element"), ["Élément HTML"]);
        assert.deepEqual(titlesFound("MEMOIRE PARTAGEE"), ["La mémoire partagée"]);
        assert.deepEqual(titlesFound("réseau"), ["Reseau local"]);
    });

    test("ignores spaces around the text", () => {
        assert.deepEqual(titlesFound("  html  "), ["Élément HTML"]);
    });

    test("an empty text or an unmatched one finds nothing", () => {
        for (const text of ["", "   ", "kubernetes"])
            assert.deepEqual(searchNodes(NODES, text), [], JSON.stringify(text));
    });
});

/**
 * @brief Made-up neighbours whose categories alternate in the received order.
 *
 * @param {number} count
 *
 * @returns {{c: string, degree: number}[]}
 */
function neighbours(count) {
    const categories = ["web", "data", "reseau"];
    return Array.from(
        { length: count },
        (_, i) => ({ c: categories[i % categories.length], degree: i % 7 }),
    );
}

/**
 * @brief Checks that each category forms a single run when going around the centre.
 *
 * @param {{c: string}[]} nodes
 * @param {{x: number, y: number}[]} positions in the order of "nodes"
 */
function assertGrouped(nodes, positions) {
    const ring = nodes
        .map(({ c }, i) => ({ c, angle: Math.atan2(positions[i].y, positions[i].x) }))
        .sort((a, b) => a.angle - b.angle)
        .map(({ c }) => c);
    // The ring is circular: a run may straddle both ends of the sorted list.
    const changes = ring.filter((c, i) => c !== ring.at(i - 1)).length;
    assert.equal(changes, new Set(ring).size, ring.join(" "));
}

const radius = ({ x, y }) => Math.hypot(x, y);
const meanRadius = points => points.reduce((sum, p) => sum + radius(p), 0) / points.length;
const areFinite = points =>
    points.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y));

describe("starLayout", () => {
    test("41 neighbours get distinct places around the chapter, at (0, 0)", () => {
        const positions = starLayout(neighbours(41), [], BOX);

        assert.equal(positions.length, 42);
        assert.deepEqual(positions[0], { x: 0, y: 0 });
        assert.ok(areFinite(positions));
        positions.forEach((a, i) => {
            for (const b of positions.slice(i + 1))
                assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 1, `overlap at ${i}`);
        });
    });

    test("the same input gives the same positions and is not modified", () => {
        const [first, second] = [neighbours(12), neighbours(18)];
        const positions = starLayout(first, second, BOX);

        assert.deepEqual(starLayout(first, second, BOX), positions);
        assert.deepEqual([first, second], [neighbours(12), neighbours(18)]);
    });

    test("chapters of a category follow each other on each level", () => {
        const [first, second] = [neighbours(12), neighbours(18)];
        const positions = starLayout(first, second, BOX);

        assert.equal(positions.length, 31);
        assertGrouped(first, positions.slice(1, 13));
        assertGrouped(second, positions.slice(13));
    });

    test("the second level is farther from the centre on average", () => {
        const positions = starLayout(neighbours(12), neighbours(18), BOX);
        const [inner, outer] = [positions.slice(1, 13), positions.slice(13)];

        assert.ok(meanRadius(outer) > meanRadius(inner));
    });

    test("empty lists give the centre alone", () => {
        assert.deepEqual(starLayout([], [], BOX), [{ x: 0, y: 0 }]);
    });

    test("a null box still gives finite positions", () => {
        const positions = starLayout(neighbours(5), neighbours(4), { width: 0, height: 0 });

        assert.equal(positions.length, 10);
        assert.ok(areFinite(positions));
    });
});
