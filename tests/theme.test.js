/*
 * Theme: fonts hosted with the site, colour tokens readable by the graph canvas and legible
 * on their backgrounds.
 * Run with: node --test tests/theme.test.js
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";

import { ROOT, readText } from "./site-harness.js";

const BASE = readText("css/base.css");
const TOKENS = Object.fromEntries(
    [...BASE.matchAll(/^\s*(--[a-z0-9-]+):\s*([^;]+);/gm)].map(match => [match[1], match[2]]));
const FACES = BASE.match(/@font-face\s*\{[^}]*\}/g) ?? [];

/** @brief The literal a token stands for, following `var()` aliases. */
function colorOf(name) {
    const alias = TOKENS[name]?.match(/^var\((--[a-z0-9-]+)\)$/);
    return alias ? colorOf(alias[1]) : TOKENS[name];
}

/** @brief Relative luminance of a "#rrggbb" colour (WCAG 2.2). */
function luminance(hex) {
    const [r, g, b] = [1, 3, 5]
        .map(at => parseInt(hex.slice(at, at + 2), 16) / 255)
        .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(one, other) {
    const [low, high] = [luminance(colorOf(one)), luminance(colorOf(other))]
        .sort((a, b) => a - b);
    return (high + 0.05) / (low + 0.05);
}

describe("theme", () => {
    test("no font comes from another site", () => {
        const sheets = fs.readdirSync(path.join(ROOT, "css"))
            .filter(name => name.endsWith(".css"))
            .map(name => `css/${name}`);
        for (const file of ["index.html", ...sheets]) {
            const text = readText(file);
            assert.doesNotMatch(text, /fonts\.(googleapis|gstatic)\.com/, file);
            assert.doesNotMatch(text, /@import|url\(\s*["']?(https?:)?\/\//, file);
        }
    });

    test("every declared font is a hosted WOFF2 file, shown before it arrives", () => {
        assert.ok(FACES.length >= 3, `only ${FACES.length} @font-face`);
        for (const face of FACES) {
            const [, file] = face.match(/url\("\.\.\/(assets\/fonts\/[^"]+\.woff2)"\)/);
            assert.ok(fs.existsSync(path.join(ROOT, file)), file);
            assert.match(face, /font-display:\s*swap/, file);
        }
    });

    test("each hosted family has its licence", () => {
        const licences = fs.readdirSync(path.join(ROOT, "assets/fonts"))
            .filter(name => /LICENSE|OFL/.test(name));
        assert.equal(licences.length, 2, licences.join());
        for (const name of licences)
            assert.match(readText(`assets/fonts/${name}`), /SIL OPEN FONT LICENSE/i, name);
    });

    test("the fonts drawn on the graph canvas are declared ones", () => {
        const families = FACES.map(face => face.match(/font-family:\s*"([^"]+)"/)[1]);
        const list = readText("js/graph-view.js").match(/const FONTS = \[(.*)\];/)[1];
        const drawn = [...list.matchAll(/\\?"([^"'\\]+)\\?"'/g)].map(match => match[1]);

        assert.ok(drawn.length > 0, `no family read from ${list}`);
        assert.deepEqual(drawn.filter(family => !families.includes(family)), []);
    });

    test("the tokens the canvas mixes channel by channel are written #rrggbb", () => {
        const view = readText("js/graph-view.js");
        const read = [...view.matchAll(/color\("(--[a-z-]+)"\)/g)].map(match => match[1]);

        assert.ok(read.length >= 5, `only ${read.length} tokens read by the canvas`);
        for (const name of read)
            assert.match(TOKENS[name], /^#[0-9a-f]{6}$/, name);
    });

    test("every text colour reads at 4.5:1 on every background it sits on", () => {
        const texts = ["--text", "--text-muted", "--accent", "--accent-strong", "--gold"];
        const backgrounds = [
            "--bg", "--bg-deep", "--bg-elevated", "--bg-elevated-2", "--bg-hover",
        ];
        const pairs = backgrounds.flatMap(back => texts.map(text => [text, back]));
        pairs.push(
            ["--text", "--accent-fill"],
            ["--accent-contrast", "--accent"],
            ["--code-inline", "--code-inline-bg"],
        );
        const faint = pairs.filter(([text, back]) => !(contrast(text, back) >= 4.5));

        assert.deepEqual(faint, []);
    });

    test("borders of controls read at 3:1 on the page and panel backgrounds", () => {
        for (const back of ["--bg", "--bg-deep", "--bg-elevated", "--bg-elevated-2"])
            assert.ok(contrast("--border", back) >= 3, `--border on ${back}`);
    });
});
