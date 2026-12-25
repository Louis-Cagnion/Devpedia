/*
 * Tests of the wording of the graph errors in the language of the interface, on the real
 * structure/ui-strings.json. Run with: node --test tests/*.test.js
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { afterEach, before, describe, test } from "node:test";

import { importWithin } from "../js/graph-block.js";
import { loadGraph, neighbors } from "../js/graph-data.js";
import { loadDescriptions } from "../js/graph-descriptions.js";
import { errorDetail } from "../js/graph-errors.js";
import { initI18n } from "../js/i18n.js";
import { appState } from "../js/state.js";

let strings;
const realFetch = globalThis.fetch;

before(async () => {
    const file = await readFile(new URL("../structure/ui-strings.json", import.meta.url));
    strings = JSON.parse(file);
    globalThis.fetch = async () => new Response(file);
    await initI18n();
});
afterEach(() => {
    globalThis.fetch = realFetch;
    appState.lang = "";
});

/** @brief What the screen shows for the failure of a promise, in a language. */
async function shown(promise, lang) {
    const error = await promise.then(() => assert.fail("no failure"), error => error);
    appState.lang = lang;
    return errorDetail(error);
}

const answer = (status, body) => async () => new Response(body, { status });
const failWith = error => async () => {
    throw error;
};

describe("errorDetail", () => {
    const GRAPH_CASES = [
        ["en", answer(503, ""), /^structure\/graph\.json: HTTP status 503$/],
        ["es", answer(404, ""), /^structure\/graph\.json: estado HTTP 404$/],
        ["br", failWith(new TypeError("boom")), /falha de rede \(TypeError: boom\)$/],
        ["", failWith(new TypeError("boom")), / : échec du réseau \(TypeError: boom\)$/],
        ["en", failWith(new DOMException("late", "TimeoutError")), /no answer within 20 s/],
        ["es", answer(200, "{"), /JSON ilegible \(SyntaxError: /],
        ["en", answer(200, "{}"), /graph\.json: “nodes” \(not empty\) or “edges” is missing/],
        ["br", answer(200, '{"nodes":[{}],"edges":[]}'), /: nó 0 inválido \(\{\}\)$/],
        [
            "en",
            answer(200, '{"nodes":[{"c":"a","p":"b","x":0,"y":0}],"edges":[[0,0]]}'),
            /: invalid link 0 \(\[0,0\]\)$/,
        ],
    ];

    test("graph.json: each cause, in the language of the interface", async () => {
        for (const [lang, fetch, expected] of GRAPH_CASES) {
            appState.lang = "";
            globalThis.fetch = fetch;
            assert.match(await shown(loadGraph(), lang), expected);
        }
    });

    test("descriptions: the file and the cause are translated", async () => {
        globalThis.fetch = answer(200, "[]");

        assert.equal(
            await shown(loadDescriptions("es"), "es"),
            "structure/graph-desc-es.json: se esperaba un objeto JSON",
        );
    });

    test("a failed import names the file and keeps the text of the browser", async () => {
        const loading = Promise.reject(new TypeError("Importing a module failed."));

        assert.equal(
            await shown(importWithin(loading, "js/graph-local.js"), "en"),
            "js/graph-local.js: the file could not be loaded "
                + "(TypeError: Importing a module failed.)",
        );
    });

    test("an error of the graph and an unforeseen one", async () => {
        const unknown = async () => neighbors({ nodes: [], edges: [] }, "a//b", 1);

        assert.equal(await shown(unknown(), "en"), "unknown chapter “a//b”");
        assert.equal(
            await shown(Promise.reject(new RangeError("boom")), "es"),
            "error inesperado (RangeError: boom)",
        );
    });

    test("every error text exists in the four languages, with the same fields", () => {
        const fields = text => (text.match(/\{\w+\}/g) ?? []).sort().join();
        const keys = Object.keys(strings.fr).filter(key => key.startsWith("graphError"));

        assert.ok(keys.length);
        for (const lang of ["en", "es", "br"])
            for (const key of keys) {
                const translated = strings[lang][key];
                assert.ok(translated, `${lang} ${key}`);
                assert.equal(fields(translated), fields(strings.fr[key]), `${lang} ${key}`);
            }
    });
});
