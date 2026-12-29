/*
 * Illustrations: the files js/page-art.js cites have the announced size and stay light.
 * Run with: node --test tests/page-art.test.js
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { parseHTML } from "linkedom";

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

describe("page engravings", () => {
    const drawn = JSON.parse(readText("structure/illustrations.json"));

    test("the list names exactly the files, each with its size and weight", () => {
        const folder = path.join(ROOT, "assets/illustrations/pages");
        const files = fs.readdirSync(folder, {recursive: true})
            .filter(name => name.endsWith(".webp"))
            .map(name => name.slice(0, -".webp".length).split(path.sep).join("/"));

        assert.deepEqual([...drawn].sort(), files.sort());
        for (const key of drawn) {
            const bytes = fs.readFileSync(path.join(folder, `${key}.webp`));
            assert.deepEqual(webpSize(bytes), [640, 427], key);
            assert.ok(bytes.length <= 45_000, `${key}: ${bytes.length} bytes`);
        }
    });

    test("a page shows its own engraving, and only one which is listed", async t => {
        const {document} = parseHTML("<main></main>");
        globalThis.document = document;
        const fetched = globalThis.fetch;
        globalThis.fetch = async () => ({ok: true, json: async () => ["langages/c"]});
        t.after(() => {
            globalThis.fetch = fetched;
        });
        const {loadPageArtList, prependPageArt} = await import("../js/page-art.js");
        await loadPageArtList();
        const page = () => {
            const div = document.createElement("div");
            div.innerHTML = '<div class="pageBody"><h1>C</h1></div>';
            return div;
        };

        const listed = page();
        assert.equal(prependPageArt(listed, "langages/c"), true);
        const image = listed.querySelector(".pageBody > img.pageVignette");
        assert.equal(image.getAttribute("src"), "assets/illustrations/pages/langages/c.webp");
        assert.equal(image.getAttribute("alt"), "");

        const unlisted = page();
        assert.equal(prependPageArt(unlisted, "langages/zsh"), false);
        assert.equal(unlisted.querySelector("img"), null);
    });
});

test("the folded outline narrows beside the vignette, which keeps its margin", () => {
    // linkedom lays nothing out: the overlap itself was checked in a browser.
    const css = readText("css/page-art.css");

    assert.match(css, /\.pageVignette ~ \.pageOutlineBlock \{\s*display: flow-root;/);
    assert.match(css, /max-width: 18rem;\s*margin-inline: 1\.5rem 0;/);
});
