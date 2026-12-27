/*
 * Tests of the pure functions behind the page of the global graph, in js/graph-scene.js,
 * js/graph-labels.js, js/graph-list.js, js/graph-camera.js and js/nav-url.js, on made-up data.
 * Run with: node --test tests/*.test.js
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { nearestPoint } from "../js/graph-camera.js";
import { placeLabels } from "../js/graph-labels.js";
import { linkCountKey } from "../js/graph-list.js";
import { degreesOf, edgesBetween, mapDetail, mapScene } from "../js/graph-scene.js";
import { parseNavParams } from "../js/nav-url.js";
import { readText } from "./site-harness.js";

const GRAPH = {
    nodes: [
        { c: "small", x: 100, y: 0 },
        { c: "large", x: 0, y: 0 },
        { c: "large", x: 0, y: 20 },
        { c: "large", x: 30, y: 10 },
    ],
    edges: [[0, 1, 1], [1, 2, 2], [2, 3, 1]],
};

/** @brief Chapters of GRAPH as the page reads them, for the given node indices. */
function chapters(...indices) {
    return indices.map(index => ({
        index,
        c: GRAPH.nodes[index].c,
        category: `name of ${GRAPH.nodes[index].c}`,
    }));
}

describe("relations of a graph", () => {
    test("degrees count both ends of every relation", () => {
        assert.deepEqual(degreesOf(GRAPH), [1, 2, 2, 1]);
    });

    test("relations between drawn chapters use their positions among them", () => {
        assert.deepEqual(edgesBetween(GRAPH.edges, chapters(3, 2, 0)), [[1, 0]]);
    });
});

describe("mapScene", () => {
    test("chapters keep the positions of graph.json, whatever the room", () => {
        const scene = mapScene(GRAPH, chapters(0, 1, 2, 3));

        assert.deepEqual(scene.arrange({ width: 10, height: 10 }), GRAPH.nodes);
        assert.deepEqual(scene.arrange({ width: 900, height: 600 }), GRAPH.nodes);
        assert.equal(scene.center, null);
    });

    test("each category is named at its centre, the largest first", () => {
        assert.deepEqual(mapScene(GRAPH, chapters(0, 1, 2, 3)).map.clusters, [
            { title: "name of large", x: 10, y: 10 },
            { title: "name of small", x: 100, y: 0 },
        ]);
    });

    test("a chapter left out takes its relations and its weight with it", () => {
        const scene = mapScene(GRAPH, chapters(0, 1, 2));

        assert.deepEqual(scene.edges, [[0, 1], [1, 2]]);
        assert.deepEqual(scene.map.clusters[0], { title: "name of large", x: 0, y: 10 });
        assert.equal(scene.arrange({}).length, 3);
    });
});

describe("mapDetail", () => {
    const AREA = 900 * 600;

    test("the overview writes category names and no chapter title", () => {
        assert.deepEqual(mapDetail(1, false, AREA), { names: true, limit: 0 });
    });

    test("zooming brings chapter titles, then drops the category names", () => {
        const middle = mapDetail(1.4, false, AREA);
        const close = mapDetail(3, false, AREA);

        assert.ok(middle.names && middle.limit > 0);
        assert.ok(!close.names && close.limit > 0);
        assert.ok(close.limit < 490, `${close.limit}`);
    });

    test("a selection drops the names and writes titles at any zoom", () => {
        const detail = mapDetail(1, true, AREA);

        assert.equal(detail.names, false);
        assert.ok(detail.limit > mapDetail(1.4, false, AREA).limit);
    });
});

describe("placeLabels on a map", () => {
    const view = { width: 400, height: 300, obstacles: [] };
    const label = (x, y, extra = {}) =>
        ({ x, y, radius: 4, width: 60, height: 16, ...extra });
    const overlap = (a, b) => a.left < b.left + b.width && b.left < a.left + a.width
        && a.top < b.top + b.height && b.top < a.top + a.height;

    test("the limit leaves out titles, never a category name nor the chosen chapter", () => {
        const candidates = [
            label(50, 50, { cluster: true }),
            label(50, 150, { forced: true }),
            label(150, 50),
            label(250, 50),
            label(350, 50),
            label(200, 200, { cluster: true }),
        ];
        const placed = placeLabels(candidates, { ...view, limit: 2 });

        assert.deepEqual(placed.map(({ x }) => x), [50, 50, 150, 250, 200]);
    });

    test("twelve names on the same spot are all written, without covering each other", () => {
        const names = Array.from({ length: 12 }, () => label(200, 150, { cluster: true }));
        const placed = placeLabels(names, view);

        assert.equal(placed.length, 12);
        placed.forEach((a, i) => {
            for (const b of placed.slice(i + 1))
                assert.ok(!overlap(a, b), JSON.stringify([a, b]));
        });
    });
});

describe("nearestPoint", () => {
    test("gives the position of the closest point, null without any", () => {
        const points = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 4, y: 3 }];

        assert.equal(nearestPoint(points, { x: 5, y: 2 }), 2);
        assert.equal(nearestPoint(points, { x: 100, y: 0 }), 1);
        assert.equal(nearestPoint([], { x: 0, y: 0 }), null);
    });
});

describe("linkCountKey", () => {
    test("says the total alone when every linked chapter is shown or none is counted", () => {
        assert.equal(linkCountKey(41, 41, "fr"), "graphLinkCount");
        assert.equal(linkCountKey(0, 0, "en"), "graphLinkCount");
        assert.equal(linkCountKey(41, undefined, "es"), "graphLinkCount");
    });

    test("agrees with the number shown, 0 included, as each language does", () => {
        const keys = shown => ["fr", "en", "es", "pt-BR"]
            .map(locale => linkCountKey(41, shown, locale).replace("graphLinkShown", ""));

        assert.deepEqual(keys(0), ["One", "Other", "Other", "One"]);
        assert.deepEqual(keys(1), ["One", "One", "One", "One"]);
        assert.deepEqual(keys(7), ["Other", "Other", "Other", "Other"]);
    });
});

describe("parseNavParams", () => {
    globalThis.window ??= { location: { origin: "http://localhost" } };

    test("?view=graph leads to the graph, not to the home page", () => {
        assert.deepEqual(parseNavParams("/?view=graph"), { view: "graph" });
    });

    test("chapter addresses and unknown views read as before", () => {
        assert.deepEqual(
            parseNavParams("?c=shells&s=bash&p=variables"),
            { categoryId: "shells", subjectId: "bash", pageId: "variables" },
        );
        assert.equal(parseNavParams("?view=other"), null);
        assert.equal(parseNavParams("/"), null);
    });
});

describe("card of the chosen chapter", () => {
    const css = readText("css/graph.css").replace(/\/\*[\s\S]*?\*\//g, "");

    test("takes the whole height of the frame, a part of it on a narrow one", () => {
        const wide = css.match(/(?:^|\})\s*\.relatedCard\s*\{([^}]*)\}/)[1];
        const narrow = css.match(
            /@media \(max-width: 640px\)\s*\{\s*\.relatedCard\s*\{([^}]*)\}/,
        )[1];

        assert.match(wide, /top: 8px;/);
        assert.match(wide, /bottom: 8px;/);
        assert.doesNotMatch(wide, /max-height/);
        assert.match(narrow, /max-height: 60%;/);
    });
});
