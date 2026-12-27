/*
 * Illustrations: the files js/page-art.js cites have the announced size and stay light.
 * Run with: node --test tests/page-art.test.js
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";

import { ROOT, readText } from "./site-harness.js";

// file: [width, height, maximum bytes]
const FILES = {
    "bibliotheque.webp": [1280, 672, 150_000],
    "bibliotheque-640.webp": [640, 336, 50_000],
    "poste-et-livres.webp": [640, 400, 45_000],
};

/** @brief Width and height written in the header of a lossy WebP file. */
function webpSize(bytes) {
    assert.equal(bytes.toString("latin1", 8, 16), "WEBPVP8 ");
    return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
}

describe("illustrations", () => {
    for (const [name, [width, height, limit]] of Object.entries(FILES)) {
        test(`${name} has its size and its weight`, () => {
            const bytes = fs.readFileSync(path.join(ROOT, "assets/illustrations", name));
            assert.deepEqual(webpSize(bytes), [width, height]);
            assert.ok(bytes.length <= limit, `${bytes.length} bytes`);
        });
    }

    test("every illustration of the module is one of these files", () => {
        const names = [...readText("js/page-art.js").matchAll(/file: "([^"]+)"/g)]
            .map(match => `${match[1]}.webp`);
        assert.equal(names.length, 2);
        for (const name of names) assert.ok(name in FILES, name);
    });
});
