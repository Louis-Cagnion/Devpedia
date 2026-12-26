/*
 * Tests of the opening of the "related notions" block, js/graph-block.js, on a linkedom
 * document. A loader hook delays the run of graph-local.js and stands in for the d3 bundle.
 * Run with: node --test tests/*.test.js
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { register } from "node:module";
import { before, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";

import { parseHTML } from "linkedom";

import { appendRelatedNotions } from "../js/graph-block.js";
import { initI18n } from "../js/i18n.js";
import { appState } from "../js/state.js";

const MODULE_DELAY_MS = 1500;
const HOOKS = `export async function load(url, context, nextLoad) {
    if (url.endsWith("/js/graph-local.js"))
        return {
            format: "module",
            source: "await new Promise(done => setTimeout(done, ${MODULE_DELAY_MS}));"
                + "export * from " + JSON.stringify(url + "?real") + ";",
            shortCircuit: true,
        };
    if (url.endsWith("/js/vendor/d3.bundle.js"))
        return {
            format: "module",
            source: "globalThis.libraryRequested = true;",
            shortCircuit: true,
        };
    return nextLoad(url, context);
}`;
const GRAPH = { nodes: [{ c: "a", s: null, p: "other", x: 0, y: 0 }], edges: [] };

let dom;
let requests = 0;
let answer;

before(async () => {
    register(`data:text/javascript,${encodeURIComponent(HOOKS)}`);
    const strings = await readFile(new URL("../structure/ui-strings.json", import.meta.url));
    globalThis.fetch = async () => new Response(strings);
    dom = parseHTML("<html><body></body></html>");
    globalThis.document = dom.document;
    await initI18n();
    appState.lang = "en";
    globalThis.fetch = async () => {
        requests += 1;
        return answer();
    };
});

/** @brief Builds a chapter page and opens its block, giving its live region. */
function openBlock() {
    const page = dom.document.createElement("div");
    page.innerHTML = "<nav class=\"pageNavBottom\"></nav>";
    appendRelatedNotions(page, { categoryId: "a", subjectId: null, pageId: "absent" });
    const details = page.querySelector("details");
    details.open = true;
    details.dispatchEvent(new dom.Event("toggle"));
    return page.querySelector(".relatedStatus");
}

/** @brief Waits until the live region no longer says that it is loading. */
async function settled(status) {
    for (let i = 0; i < 100 && status.textContent.includes("Loading"); i++)
        await sleep(50);
    return status.textContent;
}

test("data and library are asked at the click, a failure once and in English", async () => {
    answer = () => {
        throw new TypeError("Failed to fetch");
    };
    assert.equal(requests, 0);
    assert.equal(globalThis.libraryRequested, undefined);

    const status = openBlock();
    await sleep(MODULE_DELAY_MS / 3);

    assert.equal(requests, 1, "graph.json not asked before graph-local.js arrived");
    assert.equal(globalThis.libraryRequested, true, "d3 not asked before graph-local.js");
    const text = await settled(status);
    assert.equal(requests, 1);
    assert.match(text, /structure\/graph\.json: network failure/);
    assert.match(text, /\(TypeError: Failed to fetch\)/);
    assert.doesNotMatch(text, /réseau/);
});

test("a successful opening downloads graph.json once", async () => {
    requests = 0;
    answer = () => new Response(JSON.stringify(GRAPH));

    const text = await settled(openBlock());

    assert.equal(requests, 1);
    assert.match(text, /not in the graph yet/);
});

test("the bar of the block opens with the link icon, not a drawn shape", () => {
    const page = dom.document.createElement("div");
    appendRelatedNotions(page, { categoryId: "a", subjectId: null, pageId: "absent" });
    const summary = page.querySelector("summary");

    assert.match(summary.firstElementChild?.querySelector("use").getAttribute("href") ?? "",
        /#link$/);
    assert.ok(summary.textContent.length > 0);
});
