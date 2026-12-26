/*
 * The icon sprite assets/icons/sprite.svg and createIcon() of js/icons.js: every name of
 * the identity table and of the interface drawn, one family of strokes, no colour of its
 * own, licence present.
 * Run with: node --test tests/*.test.js
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { DOMParser, parseHTML } from "linkedom";

import { CATEGORIES, SUBJECTS } from "../js/category-identity.js";
import { createIcon, INTERFACE_ICONS } from "../js/icons.js";
import { ROOT, readText } from "./site-harness.js";

const sprite = readText("assets/icons/sprite.svg");
const symbols = [...new DOMParser()
    .parseFromString(sprite, "image/svg+xml")
    .querySelectorAll("symbol")];
const ids = symbols.map(symbol => symbol.getAttribute("id"));
const names = [...new Set([
    ...[...Object.values(CATEGORIES), ...Object.values(SUBJECTS)].map(({ icon }) => icon),
    ...INTERFACE_ICONS,
])];

// A fill, stroke or colour given by value: a hex code or a colour name.
const PAINTED = /(?:fill|stroke|color)\s*[=:]\s*"?\s*(?!none|currentColor|var\()[#a-z]/i;

/** @brief The ids of the symbols for which "breaks" holds. */
const offenders = breaks => symbols.filter(breaks).map(symbol => symbol.getAttribute("id"));

describe("icon sprite", () => {
    test("every icon name of the site, and the generic one, has one symbol", () => {
        const missing = [...names, "generic"].filter(name => !ids.includes(name));

        assert.deepEqual(missing, []);
        assert.equal(new Set(ids).size, ids.length, "an id is used twice");
    });

    test("the icons of the logo, the menu and the reader are in the sprite", () => {
        const asked = [
            "book-open", "menu", "globe", "ellipsis", "volume-2", "volume-x", "skip-back",
            "play", "pause", "rotate-ccw", "rewind", "fast-forward", "timer",
        ];

        assert.deepEqual(asked.filter(name => !ids.includes(name)), []);
        assert.deepEqual(asked.filter(name => !INTERFACE_ICONS.includes(name)), []);
    });

    test("no symbol is left that neither the site nor the generic icon asks for", () => {
        const unused = ids.filter(id => id !== "generic" && !names.includes(id));

        assert.deepEqual(unused, []);
    });

    test("comments keep the file well-formed XML", () => {
        // A browser refuses the whole sprite for "--" inside a comment; linkedom does not.
        const broken = [...sprite.matchAll(/<!--([\s\S]*?)-->/g)]
            .filter(([, body]) => body.includes("--"));

        assert.deepEqual(broken, []);
    });

    test("every symbol is a 24 grid with round strokes of width 2", () => {
        const expected = {
            viewBox: "0 0 24 24",
            fill: "none",
            stroke: "currentColor",
            "stroke-width": "2",
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
        };
        const odd = offenders(symbol => Object.entries(expected)
            .some(([name, value]) => symbol.getAttribute(name) !== value));

        assert.deepEqual(odd, []);
    });

    test("no symbol holds text or a colour of its own", () => {

        assert.deepEqual(offenders(symbol => symbol.querySelector("text, style, image")), []);
        assert.deepEqual(offenders(symbol => PAINTED.test(symbol.innerHTML)), []);
    });

    test("a two-colour logo takes its second colour from --icon-accent", () => {
        const twoColours = Object.values(SUBJECTS).filter(({ accent }) => accent);
        const flat = twoColours.filter(({ icon }) => !symbols[ids.indexOf(icon)].innerHTML
            .match(/var\(--icon-accent,\s+currentColor\)/));

        assert.deepEqual(flat, []);
    });

    test("the licence of Lucide comes with the sprite", () => {
        const file = "assets/icons/LICENSE-lucide.txt";

        assert.ok(fs.existsSync(path.join(ROOT, file)), `${file} is missing`);
        assert.match(readText(file), /^ISC License[\s\S]+Lucide[\s\S]+permission notice/);
    });
});

describe("createIcon", () => {
    before(() => {
        globalThis.document = parseHTML("<html><body></body></html>").document;
    });
    after(() => delete globalThis.document);

    const address = icon => icon.querySelector("use").getAttribute("href");

    test("a name of the table points at its symbol, hidden from screen readers", () => {
        const icon = createIcon("lang-c");
        const [file, symbol] = address(icon).split("#");

        assert.equal(icon.getAttribute("aria-hidden"), "true");
        assert.equal(symbol, "lang-c");
        assert.ok(fs.existsSync(path.join(ROOT, file)), `${file} is missing`);
    });

    test("an unknown name takes the generic icon and is named once", t => {
        const warnings = t.mock.method(console, "warn", () => {});
        const icons = [createIcon("nowhere"), createIcon("nowhere")];

        for (const icon of icons)
            assert.match(address(icon), /sprite\.svg#generic$/);
        assert.equal(warnings.mock.callCount(), 1);
        assert.match(warnings.mock.calls[0].arguments[0], /nowhere/);
    });
});
