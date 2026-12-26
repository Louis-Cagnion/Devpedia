/*
 * Ornaments: the four corners of the gilded frame mirror each other, the page texture is light
 * and sits on `html`, and nothing is painted by a `body::before` layer any more.
 * Run with: node --test tests/ornaments.test.js
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";

import { ROOT, readText } from "./site-harness.js";

const stripComments = css => css.replace(/\/\*[\s\S]*?\*\//g, "");
const SHEETS = fs.readdirSync(path.join(ROOT, "css"), { recursive: true })
    .filter(name => name.endsWith(".css"))
    .map(name => [`css/${name}`, stripComments(readText(`css/${name}`))]);
const ORNAMENTS = stripComments(readText("css/ornaments.css"));
const FRAME = readText("assets/ornaments/frame.svg");
const SIDE = 144;
const SLICE = 48;

/** @brief Innermost rules of a stylesheet as [selectors, declarations], at-rules left out. */
const rules = css => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map(match => [match[1].split(",").map(one => one.trim()), match[2]]);

/** @brief Every `<use>` of one part of the frame, as its sorted transforms. */
const placements = id => [...FRAME.matchAll(/<use href="#(\w+)"(?: transform="([^"]*)")?\/>/g)]
    .filter(match => match[1] === id)
    .map(match => match[2] ?? "")
    .sort();

/** @brief Declarations of every rule of ornaments.css written for exactly this selector. */
const declarationsOf = selector => rules(ORNAMENTS)
    .filter(([selectors]) => selectors.includes(selector))
    .map(([, body]) => body)
    .join("\n");

describe("frame", () => {
    test("one corner drawing, placed four times by mirroring", () => {
        assert.match(FRAME, new RegExp(`viewBox="0 0 ${SIDE} ${SIDE}"`));
        assert.match(FRAME, new RegExp(`width="${SIDE}" height="${SIDE}"`));
        assert.deepEqual(placements("corner"), [
            "",
            `matrix(-1 0 0 -1 ${SIDE} ${SIDE})`,
            `matrix(-1 0 0 1 ${SIDE} 0)`,
            `matrix(1 0 0 -1 0 ${SIDE})`,
        ].sort());
    });

    test("one edge drawing, placed on the four sides", () => {
        assert.deepEqual(placements("edge"), [
            "",
            "matrix(0 1 1 0 0 0)",
            `matrix(0 1 -1 0 ${SIDE} 0)`,
            `matrix(1 0 0 -1 0 ${SIDE})`,
        ].sort());
    });

    test("nothing is drawn outside the two shared parts", () => {
        const outside = FRAME
            .replace(/<defs>[\s\S]*<\/defs>/, "")
            .match(/<(path|line|rect|circle|ellipse|polyline|polygon|text|image|g)\b/g);

        assert.equal(outside, null);
        assert.doesNotMatch(FRAME.match(/<defs>[\s\S]*<\/defs>/)[0], /transform=/);
    });

    test("the corner drawing stays inside the corner slice", () => {
        const corner = FRAME.match(/<g id="corner"[^>]*>([\s\S]*?)<\/g>/)[1];
        const commands = [...corner.matchAll(/ d="([^"]+)"/g)]
            .map(match => match[1])
            .join(" ");
        const numbers = commands.match(/\d+(\.\d+)?/g).map(Number);

        assert.ok(numbers.length > 6, commands);
        assert.deepEqual(numbers.filter(value => value > SLICE), []);
    });

    test("it is drawn in the gold token", () => {
        const [, gold] = readText("css/base.css").match(/--gold:\s*(#[0-9a-f]{6});/);

        assert.deepEqual([...new Set(FRAME.match(/#[0-9a-f]{6}/gi))], [gold]);
    });

    test("the class slices the file and keeps a plain gold border if it fails", () => {
        const frame = declarationsOf(".ornateFrame");

        assert.match(frame, /border:\s*2px solid var\(--gold\);[\s\S]*border-image-source:/);
        assert.match(frame, /url\("\.\.\/assets\/ornaments\/frame\.svg"\)/);
        assert.match(frame, new RegExp(`border-image-slice:\\s*${SLICE};`));
        assert.match(frame, /border-image-width:\s*var\(--frame-corner\);/);
    });

    test("no element is added over the frame to catch clicks", () => {
        const layers = rules(ORNAMENTS)
            .flatMap(([selectors]) => selectors)
            .filter(selector => /\.ornateFrame.*::?(before|after)/.test(selector));

        assert.deepEqual(layers, []);
    });

    test("the corners are sized by one variable, per width", () => {
        const sizes = [...ORNAMENTS.matchAll(/--frame-corner:\s*(\d+)px/g)].map(m => +m[1]);
        const widths = [...ORNAMENTS.matchAll(/min-width:\s*(\d+)px/g)].map(m => +m[1]);

        assert.deepEqual(sizes, [28, 32, 40, 48]);
        assert.deepEqual(widths, [600, 800, 1100]);
    });
});

describe("separators", () => {
    test("the thick segment is not clipped by the box of its <hr>", () => {
        assert.match(declarationsOf(".rule-strong"), /overflow:\s*visible;/);
    });
});

describe("old style", () => {
    test("no stylesheet draws a diamond", () => {
        for (const [file, css] of SHEETS) {
            const diamonds = rules(css).filter(([selectors, body]) =>
                /rotate\(45deg\)/.test(body)
                && selectors.some(selector => /::?before$/.test(selector)));
            assert.deepEqual(diamonds.map(([selectors]) => selectors), [], file);
        }
    });

    test("no gradient goes from the cool accent to the warm one", () => {
        for (const [file, css] of SHEETS)
            assert.doesNotMatch(css, /gradient\([^;]*--accent-warm/, file);
    });
});

describe("background", () => {
    test("the texture sits on html and weighs 15 KB at most", () => {
        const [, file] = declarationsOf("html")
            .match(/background-image:\s*url\("\.\.\/(assets\/ornaments\/[^"]+)"\)/);

        assert.ok(fs.statSync(path.join(ROOT, file)).size <= 15000, file);
        assert.match(readText("index.html"), /href="css\/ornaments\.css"/);
    });

    test("body paints no background that would hide it", () => {
        for (const [file, css] of SHEETS) {
            const painted = rules(css).filter(([selectors, body]) => selectors
                .some(selector => /^body(:[\w-]+(\([^()]*\))?|\[[^\]]*\]|\.[\w-]+)*$/
                    .test(selector))
                && /(^|;)\s*background(-color|-image)?\s*:/.test(body));
            assert.deepEqual(painted.map(([selectors]) => selectors), [], file);
        }
    });

    test("no stylesheet has a body::before layer", () => {
        for (const [file, css] of SHEETS) {
            const layers = rules(css)
                .flatMap(([selectors]) => selectors)
                // Arguments of :has() and the like may hold spaces.
                .filter(selector => /(^|\s)body[^\s>+~]*::?before/
                    .test(selector.replace(/\([^()]*\)/g, "")));
            assert.deepEqual(layers, [], file);
        }
    });
});
