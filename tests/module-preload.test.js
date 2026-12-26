/*
 * index.html names every module its entries import, so that a slow phone asks for all of them
 * at once instead of one level of imports after the other.
 * Run with: node --test tests/module-preload.test.js
 */
import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";

import { readText } from "./site-harness.js";

// `import "./x.js"`, `import ... from "./x.js"` and `export ... from "./x.js"`.
const STATIC_IMPORT = /^(?:import\s+|(?:import|export)\b[^"';()=]*?\bfrom\s+)"(\.[^"]+)"/gm;

const addresses = (html, pattern) => [...html.matchAll(pattern)].map(match => match[1]);

/** @brief Modules the entries import, directly or not, the entries left out. */
function importedBy(entries) {
    const reached = [...entries];
    for (const file of reached) {
        for (const [, target] of readText(file).matchAll(STATIC_IMPORT)) {
            const next = path.posix.join(path.posix.dirname(file), target);
            if (!reached.includes(next)) reached.push(next);
        }
    }
    return reached.slice(entries.length);
}

describe("module preloading", () => {
    test("names exactly the modules the entries import", () => {
        const html = readText("index.html");
        const entries = addresses(html, /<script type="module" src="([^"]+)"/g);
        const preloaded = addresses(html, /<link rel="modulepreload" href="([^"]+)"/g);
        const imported = importedBy(entries);

        assert.ok(imported.length > 20, `only ${imported.length} imports read`);
        assert.deepEqual(preloaded.toSorted(), imported.toSorted());
    });
});
