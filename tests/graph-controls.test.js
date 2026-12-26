/*
 * Tests of the menus and of the descriptions under a list of chapters, js/graph-controls.js
 * and js/graph-list.js, on a linkedom document.
 * Run with: node --test tests/*.test.js
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { before, describe, test } from "node:test";

import { parseHTML } from "linkedom";

import { bindMenus, categoryFilters, helpMenu } from "../js/graph-controls.js";
import { chapterList, writeSummaries, zoomButtons } from "../js/graph-list.js";
import { initI18n } from "../js/i18n.js";

let window;

before(async () => {
    const strings = await readFile(new URL("../structure/ui-strings.json", import.meta.url));
    globalThis.fetch = async () => new Response(strings);
    window = parseHTML("<html lang=\"fr\"><body></body></html>");
    globalThis.document = window.document;
    await initI18n();
});

const CHAPTERS = [
    { c: "langages", s: "c", p: "pointeurs", category: "Langages", color: "#009c12" },
    { c: "tests", s: null, p: "unitaires", category: "Tests", color: "#36d872" },
].map(chapter => ({ ...chapter, title: chapter.p, href: `?p=${chapter.p}` }));

describe("menus of the global graph", () => {
    test("the categories menu counts all of them, then those left checked", () => {
        const { element, checkAll } = categoryFilters(CHAPTERS, new Set(), () => {});
        const summary = element.querySelector("summary");

        assert.equal(summary.textContent, "Catégories (2)");
        checkAll(false);
        assert.equal(summary.textContent, "Catégories (0 sur 2)");
    });

    test("Escape closes the open menu only, and goes no further", () => {
        const help = helpMenu();
        const around = document.createElement("div");
        around.append(help);
        document.body.replaceChildren(around);
        let outside = 0;
        around.addEventListener("keydown", () => (outside += 1));
        const press = () => {
            const event = new window.Event("keydown", { bubbles: true });
            event.key = "Escape";
            help.querySelector("summary").dispatchEvent(event);
        };
        bindMenus([help], new AbortController().signal);
        help.querySelector("summary").focus = () => {};

        help.open = true;
        press();
        assert.equal(help.open, false);
        assert.equal(outside, 0);
        press();
        assert.equal(outside, 1);
    });

    test("a press outside closes a menu, a press inside it does not", () => {
        const help = helpMenu();
        document.body.replaceChildren(help);
        bindMenus([help], new AbortController().signal);
        const press = target =>
            target.dispatchEvent(new window.Event("pointerdown", { bubbles: true }));

        help.open = true;
        press(help.querySelector("summary"));
        assert.equal(help.open, true);
        press(document.body);
        assert.equal(help.open, false);
    });

    test("every icon button of the zoom has a name", () => {
        const names = [...zoomButtons({}).querySelectorAll("button")]
            .map(button => button.getAttribute("aria-label"));

        assert.deepEqual(names, ["Dézoomer", "Zoomer", "Recentrer"]);
    });
});

describe("writeSummaries", () => {
    test("each chapter of a list gets its own description, or says it has none", () => {
        const list = chapterList("Chapitres", CHAPTERS);

        writeSummaries(list, { "langages/c/pointeurs": "Une <adresse>." });

        const lines = [...list.querySelectorAll("li")]
            .map(item => [
                item.querySelector("a").textContent,
                item.querySelector("p").textContent,
            ]);
        assert.deepEqual(lines, [
            ["pointeurs", "Une <adresse>."],
            ["unitaires", "Ce chapitre n'a pas de description."],
        ]);
    });
});
