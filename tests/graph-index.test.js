/*
 * Tests of the list of the global graph, js/graph-index.js, on a linkedom document.
 * Run with: node --test tests/*.test.js
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { before, test } from "node:test";

import { parseHTML } from "linkedom";

import { createIndex } from "../js/graph-index.js";
import { initI18n } from "../js/i18n.js";
import { plain } from "./site-harness.js";

before(async () => {
    const strings = await readFile(new URL("../structure/ui-strings.json", import.meta.url));
    globalThis.fetch = async () => new Response(strings);
    globalThis.document = parseHTML("<html lang=\"fr\"><body></body></html>").document;
    await initI18n();
});

test("a search without match quotes the typed text as it is", () => {
    const index = createIndex({ open: true, onLocate() {}, onClear() {} });
    // Each of these is a pattern of String.prototype.replace.
    const query = "$& $$ $` $'";

    index.render({ chapters: [], shown: [], query, chosen: null, near: null });

    assert.ok(plain(index.element.textContent).includes(`« ${query} »`), index.element.textContent);
});

test("a search kept from a visit leaves the list folded until something is typed", () => {
    const index = createIndex({ open: false, onLocate() {}, onClear() {} });
    const render = query => index.render(
        { chapters: [], shown: [], query, chosen: null, near: null });

    render("pointeur");
    assert.equal(index.element.open, false);
    render("pointeurs");
    assert.equal(index.element.open, true);
    render("");
    assert.equal(index.element.open, false);
});

test("a search typed in an empty field unfolds the list, once per text", () => {
    const index = createIndex({ open: false, onLocate() {}, onClear() {} });
    const render = (query, shown = []) => index.render(
        { chapters: shown, shown, query, chosen: null, near: null });

    render("");
    render("pointeur");
    assert.equal(index.element.open, true);
    index.element.open = false;
    render("pointeur", [{ index: 0, c: 0, category: "C", title: "T", href: "?c=a" }]);
    assert.equal(index.element.open, false);
});
