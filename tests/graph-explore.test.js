/*
 * Tests of the pure functions behind the search, filters, depth and descriptions of the global
 * graph, on small made-up data. Run with: node --test tests/*.test.js
 */
import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";

import { freeCentre } from "../js/graph-camera.js";
import { chapterKey } from "../js/graph-data.js";
import { loadDescriptions } from "../js/graph-descriptions.js";
import { aroundChapter, categoryGroups, keptChapters } from "../js/graph-explore.js";
import { buildStyle, labelOrder } from "../js/graph-scene.js";

// A chain 0 - 1 - 2 - 3, the last chapter without a subject.
const GRAPH = {
    nodes: [
        { c: "a", s: "one", p: "first" },
        { c: "a", s: "one", p: "second" },
        { c: "b", s: "two", p: "third" },
        { c: "b", s: null, p: "fourth" },
    ],
};
const EDGES = [[0, 1], [1, 2], [2, 3]];
const SHOWN = GRAPH.nodes.map(({ c }, index) => ({ index, c }));
const THEME = { background: "#000000", text: "#ffffff", muted: "#808080", accent: "#88c0d0" };
const SCENE = {
    nodes: [1, 2, 9, 1].map(degree => ({ degree, color: "#338ced" })),
    edges: EDGES,
    adjacency: [[1], [0, 2], [1, 3], [2]],
    center: null,
};

describe("keptChapters", () => {
    test("leaves out the chapters of the unchecked categories", () => {
        const kept = keptChapters(SHOWN, new Set(["a"]));

        assert.deepEqual(kept.map(({ index }) => index), [2, 3]);
    });

    test("gives nothing when every category is unchecked", () => {
        assert.deepEqual(keptChapters(SHOWN, new Set(["a", "b"])), []);
    });
});

describe("aroundChapter", () => {
    test("depth 1 gives the direct neighbours, depth 2 the next ones apart", () => {
        assert.deepEqual(
            aroundChapter(GRAPH, SHOWN, EDGES, 0, 1),
            { first: [1], second: [] },
        );
        assert.deepEqual(
            aroundChapter(GRAPH, SHOWN, EDGES, 0, 2),
            { first: [1], second: [2] },
        );
    });

    test("answers in positions among the drawn chapters, without a subject too", () => {
        const shown = SHOWN.slice(2);

        assert.deepEqual(
            aroundChapter(GRAPH, shown, [[0, 1]], 1, 2),
            { first: [0], second: [] },
        );
    });
});

describe("categoryGroups", () => {
    test("sorts the categories and the chapters of each", () => {
        const chapters = [
            { title: "Zèbre", category: "Outils", color: "red" },
            { title: "Âne", category: "Outils", color: "red" },
            { title: "Chat", category: "Données", color: "blue" },
        ];
        const groups = categoryGroups(chapters, "fr");

        assert.deepEqual(
            groups.map(({ category, color }) => [category, color]),
            [["Données", "blue"], ["Outils", "red"]],
        );
        assert.deepEqual(groups[1].chapters.map(({ title }) => title), ["Âne", "Zèbre"]);
    });
});

describe("selection at depth 2", () => {
    const near = { first: [1], second: [2] };

    test("lights both levels and the links that lead to them, fades the rest", () => {
        const { nodes, edges } = buildStyle(
            SCENE,
            { selected: 0, theme: THEME, factor: 1, near },
        );

        assert.deepEqual(nodes.map(({ z }) => z), [4, 3, 3, 2]);
        assert.deepEqual(edges.map(({ z }) => z), [1, 1, 0]);
    });

    test("names the chosen chapter, then each level in turn", () => {
        assert.deepEqual(labelOrder(SCENE, 0, near), [0, 1, 2]);
    });
});

describe("freeCentre", () => {
    const size = { width: 1000, height: 600 };

    test("is the middle of the frame without a card", () => {
        assert.deepEqual(freeCentre(size, null), { x: 500, y: 300 });
    });

    test("lies beside a narrow card and above a wide one", () => {
        assert.deepEqual(
            freeCentre(size, { left: 8, top: 300, width: 360 }),
            { x: 684, y: 300 },
        );
        assert.deepEqual(
            freeCentre(size, { left: 8, top: 300, width: 984 }),
            { x: 500, y: 150 },
        );
    });
});

describe("descriptions", () => {
    const realFetch = globalThis.fetch;
    afterEach(() => (globalThis.fetch = realFetch));
    const answer = (status, body) => async () => new Response(body, { status });

    test("a key has an empty subject for a chapter without one", () => {
        assert.equal(chapterKey(GRAPH.nodes[3]), "b//fourth");
    });

    test("an HTTP error names the file and is retried at the next call", async () => {
        globalThis.fetch = answer(503, "");
        await assert.rejects(loadDescriptions("fr"), /graph-desc-fr\.json : HTTP 503/);

        globalThis.fetch = answer(200, '{"a/one/first": "<canvas>"}');
        assert.equal((await loadDescriptions("fr"))["a/one/first"], "<canvas>");
    });

    test("a file that is not an object is refused", async () => {
        globalThis.fetch = answer(200, "[]");

        await assert.rejects(loadDescriptions("en"), /objet JSON/);
    });
});
