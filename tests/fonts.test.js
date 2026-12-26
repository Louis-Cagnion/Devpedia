/*
 * The serif hosted with the site is a subset of Source Serif 4 (scripts/subset-fonts.py): it
 * keeps every character the site shows with it, stays light and does not carry the reserved
 * name of its licence.
 * Run with: node --test tests/fonts.test.js
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { brotliDecompressSync } from "node:zlib";

import { LANGUAGES, ROOT, readText } from "./site-harness.js";

/* Characters of Source Serif 4 4.005, roman; the italic lacks the last one of them only. */
const ORIGINAL = "20-7e,a0-12b,12e-131,134-165,168-17f,18f,192,1a0-1a1,1af-1b0,1cd-1dc,"
    + "1e6-1e7,1f8-1f9,218-21b,237,251,259,261,2b0,2b2-2b3,2b7-2b8,2bb-2bc,2be-2bf,2c6-2cc,"
    + "2d8-2dd,2e1-2e3,300-304,306-30c,31b,323-324,326-329,32e,331,374-375,37e,384-38a,38c,"
    + "38e-3a1,3a3-3ce,3d7,3d9,3db,3dd,3e1,400-45f,462-463,472-475,490-493,496-49b,4a0-4a3,"
    + "4aa-4ab,4ae-4b3,4b6-4b7,4ba-4bb,4c0-4c2,4cf-4d1,4d4-4d9,4e2-4e3,4e6-4e9,4ee-4ef,"
    + "4f2-4f3,1d43,1d47-1d49,1d4d,1d4f-1d50,1d52,1d56-1d58,1d5b,1d9c,1da0,1dbb,1e0c-1e0f,"
    + "1e20-1e21,1e24-1e25,1e2a-1e2b,1e36-1e3b,1e3e-1e3f,1e42-1e49,1e5a-1e63,1e6c-1e6f,"
    + "1e80-1e85,1e8e-1e8f,1e92-1e93,1e97,1e9e,1ea0-1ef9,2002-2007,2009-200b,2010,2012-2015,"
    + "2018-201a,201c-201e,2020-2022,2025-2026,202f-2030,2032-2033,2039-203a,203c,2044,"
    + "2047-2049,2070-2071,2074-2079,207d-2089,208d-208e,20a1,20a4,20a6-20a7,20a9,20ab-20ac,"
    + "20ae,20b1-20b2,20b4-20b5,20b8-20ba,20bd,20bf,2113,2116-2117,2120,2122,2126,212e,"
    + "2153-2154,215b-215e,2190-2193,2196-2199,2202,2206,220f,2211-2212,2215,2219-221a,221e,"
    + "222b,2248,2260,2264-2265,25a0,25b2-25b3,25b6-25b7,25bc-25bd,25c0-25c1,25c6,25c9-25ca,"
    + "2610-2611,266a,2713,2752,2e3a-2e3b,fb00-fb04,1f12f,1f16a-1f16c";

/* Size above which the serif delays the first screen of a slow phone again. */
const HEAVIEST = 160000;

const SERIFS = readText("css/base.css")
    .match(/@font-face\s*\{[^}]*\}/g)
    .filter(face => /url\(/.test(face) && !face.includes("JetBrains"))
    .map(face => ({
        style: face.match(/font-style:\s*(\w+)/)[1],
        file: face.match(/url\("\.\.\/([^"]+)"\)/)[1],
    }));

/**
 * @brief Reads the tables of a WOFF2 file which are stored untransformed.
 *
 * @param {Buffer} data the whole file
 *
 * @returns {Map<number, Buffer>} by index in the known tags of WOFF2: 0 is cmap, 5 is name
 */
function woff2Tables(data) {
    assert.equal(data.toString("latin1", 0, 4), "wOF2");
    let at = 48;
    const base128 = () => {
        let value = 0;
        let byte;
        do {
            byte = data[at++];
            value = value * 128 + (byte & 0x7f);
        } while (byte & 0x80);
        return value;
    };
    const entries = [];
    for (let i = data.readUInt16BE(12); i > 0; i--) {
        const flags = data[at++];
        const tag = flags & 0x3f;
        if (tag === 63) at += 4;
        const length = base128();
        // glyf (10) and loca (11) are transformed in version 0, other tables in other ones.
        const transformed = [10, 11].includes(tag) ? flags >> 6 === 0 : flags >> 6 !== 0;
        entries.push({ tag, length: transformed ? base128() : length });
    }
    const stream = brotliDecompressSync(data.subarray(at, at + data.readUInt32BE(20)));
    let start = 0;
    return new Map(entries.map(({ tag, length }) =>
        [tag, stream.subarray(start, start += length)]));
}

/** @brief Code points a cmap table maps to a glyph, read from its format 12 or 4 subtable. */
function mappedPoints(cmap) {
    const subtables = Array.from(
        { length: cmap.readUInt16BE(2) },
        (_, i) => cmap.subarray(cmap.readUInt32BE(8 + 8 * i)),
    );
    const full = subtables.find(table => table.readUInt16BE(0) === 12);
    const points = new Set();
    if (full) {
        for (let at = 16, left = full.readUInt32BE(12); left > 0; left--, at += 12)
            for (let p = full.readUInt32BE(at); p <= full.readUInt32BE(at + 4); p++)
                points.add(p);
        return points;
    }
    const table = subtables.find(one => one.readUInt16BE(0) === 4);
    const size = table.readUInt16BE(6);
    for (let segment = 0; segment < size; segment += 2) {
        const [end, start, delta, offset] = [14, 16, 16, 16].map(
            (from, column) => table.readUInt16BE(from + column * size + segment));
        for (let p = start; p <= end && p < 0xffff; p++) {
            const glyph = offset
                ? table.readUInt16BE(16 + 3 * size + segment + offset + 2 * (p - start))
                : (p + delta) & 0xffff;
            if (glyph) points.add(p);
        }
    }
    return points;
}

/**
 * @brief Records of a name table.
 *
 * @param {Buffer} name the table
 *
 * @returns {{id: number, text: string}[]}
 */
function nameRecords(name) {
    const strings = name.readUInt16BE(4);
    return Array.from({ length: name.readUInt16BE(2) }, (_, i) => {
        const at = 6 + 12 * i;
        const [platform, id, length, offset] = [0, 6, 8, 10]
            .map(column => name.readUInt16BE(at + column));
        const bytes = Buffer.from(name.subarray(strings + offset, strings + offset + length));
        return { id, text: platform === 1
            ? bytes.toString("latin1")
            : bytes.swap16().toString("utf16le") };
    });
}

/** @brief Code points of the site's files, in both cases (some headings are in capitals). */
function siteCharacters() {
    const folders = [
        ["structure", /\.json$/],
        ["js", /\.js$/],
        ["css", /\.css$/],
        ...LANGUAGES.map(lang => [`content${lang && `-${lang}`}`, /\.md$/]),
    ];
    const files = folders.flatMap(([folder, extension]) =>
        fs.readdirSync(path.join(ROOT, folder), { recursive: true })
            .filter(name => extension.test(name))
            .map(name => path.join(folder, name)));
    let text = ["index.html", "manifest.json", ...files].map(readText).join("");
    // Numeric character references of the content and escapes of the scripts.
    text += [...text.matchAll(/&#(x[0-9a-fA-F]+|\d+);/g)]
        .map(([, number]) => String.fromCodePoint(Number(number.replace(/^x/, "0x"))))
        .join("");
    text += [...text.matchAll(/\\u([0-9a-fA-F]{4})/g)]
        .map(([, number]) => String.fromCharCode(parseInt(number, 16)))
        .join("");
    const used = [...new Set(text)].join("");
    return new Set([...used + used.toUpperCase()].map(character => character.codePointAt(0)));
}

const parseRanges = ranges => new Set(ranges.split(",").flatMap(part => {
    const [first, last = first] = part.split("-").map(number => parseInt(number, 16));
    return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}));

describe("the hosted serif", () => {
    test("has a roman and an italic", () => {
        assert.deepEqual(SERIFS.map(({ style }) => style), ["normal", "italic"]);
    });

    test("keeps every character of the original which the site shows", () => {
        const original = parseRanges(ORIGINAL);
        const shown = [...siteCharacters()].filter(point => original.has(point));
        assert.ok(shown.length > 150, `only ${shown.length} characters read from the site`);
        for (const { style, file } of SERIFS) {
            const tables = woff2Tables(fs.readFileSync(path.join(ROOT, file)));
            const kept = mappedPoints(tables.get(0));
            const missing = shown
                // The italic of the original never had U+1F16C.
                .filter(point => !kept.has(point))
                .filter(point => style !== "italic" || point !== 0x1f16c)
                .map(point => `U+${point.toString(16)} ${String.fromCodePoint(point)}`);
            assert.deepEqual(missing, [], `${file}: run scripts/subset-fonts.py`);
        }
    });

    test("stays light enough for a slow phone", () => {
        for (const { file } of SERIFS)
            assert.ok(fs.statSync(path.join(ROOT, file)).size <= HEAVIEST, file);
    });

    test("is stood in for by local fonts scaled to its widths", () => {
        const stack = readText("css/base.css").match(/--font-text:\s*([^;]+);/)[1]
            .split(",")
            .map(family => family.trim().replaceAll('"', ""));
        const standIns = stack.slice(1, stack.indexOf("Georgia"));
        assert.deepEqual(standIns, ["Serif fallback Georgia", "Serif fallback Noto"]);
        const faces = readText("css/base.css").match(/@font-face\s*\{[^}]*\}/g);
        for (const family of standIns) {
            const own = faces.filter(face => face.includes(`"${family}"`));
            assert.equal(own.length, 3, `${family}: regular, bold and italic`);
            for (const face of own) {
                assert.match(face, /src:\s*local\(/, family);
                assert.doesNotMatch(face, /url\(/, family);
                assert.match(face, /size-adjust:\s*[\d.]+%/, family);
                assert.match(face, /ascent-override:\s*[\d.]+%/, family);
            }
        }
    });

    test("does not carry the reserved name of its licence", () => {
        // Copyright, trademark, people and licence records keep it.
        const legal = [0, 7, 8, 9, 11, 12, 13, 14];
        for (const { file } of SERIFS) {
            const tables = woff2Tables(fs.readFileSync(path.join(ROOT, file)));
            const named = nameRecords(tables.get(5));
            assert.ok(named.some(({ id }) => id === 1), `${file}: no family name read`);
            assert.doesNotMatch(path.basename(file), /Source/);
            for (const { id, text } of named)
                if (!legal.includes(id)) assert.doesNotMatch(text, /Source/, `${file} ${id}`);
        }
    });
});
