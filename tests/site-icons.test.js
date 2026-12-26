/*
 * Icons of the site (icons/*.png, manifest.json): the open book of the sprite on the ground
 * colour of the site, as scripts/book-icon.mjs draws it.
 * Run with: node --test tests/site-icons.test.js
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import zlib from "node:zlib";

import { renderBookIcon } from "../scripts/book-icon.mjs";
import { ROOT, readText } from "./site-harness.js";

const GROUND = [0x04, 0x18, 0x1d, 255];
const ACCENT = [0x7c, 0xc7, 0xb2, 255];
const ICONS = [
    ...[16, 32, 48].map(size => [`icons/favicon-${size}.png`, size]),
    ...[180, 192, 512].map(size => [`icons/icon-${size}.png`, size]),
];

/**
 * @brief The RGBA pixels of a PNG written by scripts/png-encoder.mjs: one IDAT, no filter.
 *
 * @param {string} file relative to the repository
 *
 * @returns {{size: number, pixels: Buffer}}
 */
function readPng(file) {
    const png = fs.readFileSync(path.join(ROOT, file));
    const size = png.readUInt32BE(16);
    const data = png.subarray(41, 41 + png.readUInt32BE(33));
    const rows = zlib.inflateSync(data);
    const stride = size * 4 + 1;
    const pixels = Buffer.concat(Array.from({ length: size },
        (_, y) => rows.subarray(y * stride + 1, (y + 1) * stride)));
    return { size, pixels };
}

const pixelsOf = buffer => Array.from({ length: buffer.length / 4 },
    (_, at) => [...buffer.subarray(at * 4, at * 4 + 4)]);

describe("icons of the site", () => {
    for (const [file, size] of ICONS) {
        test(`${file} holds the book, opaque, as the script draws it`, () => {
            const png = readPng(file);
            const all = pixelsOf(png.pixels);

            assert.equal(png.size, size);
            assert.ok(png.pixels.equals(renderBookIcon(size)), "stale: run the script again");
            assert.deepEqual(all[0], GROUND);
            assert.ok(all.every(pixel => pixel[3] === 255), "a pixel lets the tab through");
            assert.ok(all.some(pixel => String(pixel) === String(ACCENT)), "no accent");
        });
    }

    test("the book is mirrored about its spine", () => {
        for (const size of [16, 48, 192]) {
            const rows = pixelsOf(renderBookIcon(size));
            const lopsided = rows.filter((pixel, at) => {
                const mirror = rows[at - (at % size) + size - 1 - (at % size)];
                return pixel.some((value, c) => Math.abs(value - mirror[c]) > 8);
            });

            assert.equal(lopsided.length, 0, `${size}px`);
        }
    });

    test("the manifest paints the app in the ground colour of the page", () => {
        const manifest = JSON.parse(readText("manifest.json"));

        assert.equal(manifest.background_color, "#04181d");
        assert.equal(manifest.theme_color, "#04181d");
        assert.match(readText("index.html"), /name="theme-color" content="#04181d"/);
    });
});
