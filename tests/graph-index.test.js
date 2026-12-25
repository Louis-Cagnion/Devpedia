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

    assert.ok(index.element.textContent.includes(`« ${query} »`), index.element.textContent);
});
