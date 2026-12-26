/*
 * Identity of the categories and subjects, js/category-identity.js: complete against
 * structure/struct.json, groups without repeat nor hole, legible colours, and the graph
 * reading them.
 * Run with: node --test tests/category-identity.test.js
 */
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";

import { CATEGORIES, SUBJECTS, UNKNOWN_COLOR } from "../js/category-identity.js";
import { keptChapters } from "../js/graph-explore.js";
import { chapterReader } from "../js/graph-list.js";
import { mapScene } from "../js/graph-scene.js";
import { luminance, readStruct, readText, startSite } from "./site-harness.js";

// The home page has no folder: it is no category.
const SITE = readStruct("").filter(category => category.folder);
const SITE_SUBJECTS = SITE.flatMap(category =>
    (category.subjects ?? []).map(subject => `${category.id}/${subject.id}`));
// Below this number of subjects, a group of one would tell nothing.
const GROUPED_FROM = 4;
// Beyond this number of subjects, a shade stops telling them apart. Logos are not counted.
const SHARED_AT_MOST = 4;
// What the page of the global graph has shown before the colours were written down.
const MAP_COLOURS = {
    "fondamentaux": "#fcae9c",
    "langages": "#009c12",
    "qualite-performance-et-outils": "#36f6fc",
    "donnees": "#cc48a8",
    "tests": "#36d872",
    "infrastructure-devops": "#de4212",
    "reseau": "#84b4fc",
    "securite": "#f0de00",
    "ia": "#1290a2",
    "ui-ux": "#f68afc",
    "blockchain": "#ba9606",
    "gestion-de-projet-et-organisation": "#7866f0",
};

/** @brief The entries of "keys" that lack a "#rrggbb" colour or an icon name in "table". */
const incomplete = (table, keys) => keys.filter(key =>
    !/^#[0-9a-f]{6}$/.test(table[key]?.color) || !table[key]?.icon);

describe("identity table", () => {
    test("every category of the site has a colour and an icon", () => {
        assert.equal(SITE.length, 12);
        assert.deepEqual(incomplete(CATEGORIES, SITE.map(({ id }) => id)), []);
    });

    test("every subject of the site has a colour and an icon", () => {
        assert.equal(SITE_SUBJECTS.length, 50);
        assert.deepEqual(incomplete(SUBJECTS, SITE_SUBJECTS), []);
    });

    test("no entry names a category or a subject the site does not have", () => {
        const ids = SITE.map(({ id }) => id);

        assert.deepEqual(Object.keys(CATEGORIES).filter(key => !ids.includes(key)), []);
        assert.deepEqual(
            Object.keys(SUBJECTS).filter(key => !SITE_SUBJECTS.includes(key)),
            [],
        );
    });

    test("from 4 subjects, each one is in exactly one group; below, no group", () => {
        for (const { id, subjects = [] } of SITE) {
            const listed = (CATEGORIES[id].groups ?? []).flatMap(group => group.subjects);
            const expected = subjects.length >= GROUPED_FROM
                ? subjects.map(subject => subject.id)
                : [];

            assert.deepEqual([...listed].sort(), expected.sort(), id);
        }
    });

    test("group identifiers are distinct, and subjects follow the order of the site", () => {
        const groups = Object.values(CATEGORIES).flatMap(one => one.groups ?? []);
        assert.equal(new Set(groups.map(({ id }) => id)).size, groups.length);
        for (const { id, subjects = [] } of SITE) {
            const order = subjects.map(subject => subject.id);
            for (const group of CATEGORIES[id].groups ?? []) {
                const places = group.subjects.map(subject => order.indexOf(subject));
                assert.deepEqual(places, [...places].sort((a, b) => a - b), group.id);
            }
        }
    });

    test("colours of categories are those of the global graph, all distinct", () => {
        const colours = Object.fromEntries(
            Object.entries(CATEGORIES).map(([id, { color }]) => [id, color]));

        assert.deepEqual(colours, MAP_COLOURS);
        assert.equal(new Set(Object.values(colours)).size, 12);
    });

    test("subjects of one category never share a colour", () => {
        for (const { id, subjects = [] } of SITE) {
            const colours = subjects.map(subject => SUBJECTS[`${id}/${subject.id}`].color);
            assert.equal(new Set(colours).size, colours.length, `${id}: ${colours}`);
        }
    });

    test("a shade serves 4 subjects at most, logos aside", () => {
        const users = {};
        for (const [key, { color, icon }] of Object.entries(SUBJECTS))
            if (!/^(lang|tech)-/.test(icon))
                (users[color] ??= []).push(key);
        const crowded = Object.entries(users)
            .filter(([, keys]) => keys.length > SHARED_AT_MOST)
            .map(([color, keys]) => `${color}: ${keys.join(", ")}`);

        assert.deepEqual(crowded, []);
    });

    test("every colour reads at 3:1 on the page and on the graph frame", () => {
        const base = readText("css/base.css");
        const grounds = ["--bg", "--bg-deep"].map(name =>
            luminance(base.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6});`))[1]));
        const entries = [...Object.entries(CATEGORIES), ...Object.entries(SUBJECTS)];
        const colours = [
            ["unknown", UNKNOWN_COLOR],
            ...entries.flatMap(([key, { color, accent }]) =>
                [color, accent].filter(Boolean).map(one => [key, one])),
        ];
        const faint = colours.filter(([, colour]) => grounds.some(
            ground => (luminance(colour) + 0.05) / (ground + 0.05) < 3));

        assert.deepEqual(faint, []);
    });
});

describe("chapterReader", () => {
    const graph = JSON.parse(readText("structure/graph.json"));
    let site;

    before(async () => {
        site = await startSite();
    });

    test("every chapter takes the colour of its category, on the whole graph", async () => {
        const chapters = await chapterReader(graph).read(graph.nodes.map((_, i) => i));
        const wrong = chapters.filter(({ c, color }) => color !== MAP_COLOURS[c]);

        assert.equal(chapters.length, graph.nodes.length);
        assert.deepEqual(wrong.map(({ c, p, color }) => `${c}/${p} ${color}`), []);
        const kept = keptChapters(chapters, new Set(["langages", "ia"]));
        for (const { c, color } of mapScene(graph, kept).nodes)
            assert.equal(color, MAP_COLOURS[c], c);
    });

    test("a few chapters, as in the block of a page, take the same colours", async () => {
        const indices = SITE.map(({ id }) => graph.nodes.findIndex(node => node.c === id))
            .filter(index => index >= 0);
        const reader = chapterReader(graph);
        const chapters = await reader.read(indices);

        assert.equal(chapters.length, 12);
        for (const { c, color } of chapters)
            assert.equal(color, MAP_COLOURS[c], c);
    });

    test("a category absent from the table is drawn neutral and named", async t => {
        const warnings = t.mock.method(console, "warn", () => {});
        const chapter = { id: "page", label: "Page" };
        site.appState.categories.push({ id: "new", label: "New", chapters: [chapter] });
        t.after(() => site.appState.categories.pop());
        const node = { c: "new", s: null, p: "page", x: 0, y: 0 };
        const reader = chapterReader({ nodes: [node], edges: [] });
        const [read] = await reader.read([0]);
        reader.report();

        assert.equal(read.color, UNKNOWN_COLOR);
        assert.equal(warnings.mock.callCount(), 1);
        assert.match(warnings.mock.calls[0].arguments[0], /new/);
    });
});
