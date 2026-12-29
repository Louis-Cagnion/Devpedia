/*
 * Page grid, on the bars js/nav.js really builds: one <main> holds every page, carries the
 * gilded frame alone, and is reached by the first link of the document. What only a browser
 * can tell (widths, overflow, focus ring) is not covered here.
 * Run with: node --test tests/layout.test.js
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { before, describe, test } from "node:test";

import { readText, startSite } from "./site-harness.js";

const STRINGS = JSON.parse(readText("structure/ui-strings.json"));
const LAYOUT = readText("css/layout.css").replace(/\/\*[\s\S]*?\*\//g, "");
const FOCUSABLE = "a[href], button, input, [tabindex]";

const PAGES = {
    "home page": "/",
    "category page": "?c=langages",
    "subject page": "?c=langages&s=c&p=c",
    "chapter page": "?c=tests&p=tdd",
    "graph page": "?view=graph",
};

/** @brief Class names of the elements, in the order of the document. */
const classesOf = elements => [...elements].map(element => element.className);

/**
 * @brief Replaces the bars of the test harness by those of the site's own start.
 *
 * @returns {Promise<object>} startSite()'s result
 */
async function startWithNavBar() {
    const site = await startSite();
    site.document.body.replaceChildren();
    site.window.HTMLElement.prototype.getBoundingClientRect = () => ({ height: 0 });
    globalThis.ResizeObserver = class {
        observe() {}
    };
    await import("../js/nav.js");
    await site.settle();
    return site;
}

let site;

before(async () => {
    site = await startWithNavBar();
});

describe("page grid", () => {
    test("the page has one <main>, the only framed element", () => {
        const mains = site.document.querySelectorAll("main");
        const framed = site.document.querySelectorAll(".ornateFrame");

        assert.equal(mains.length, 1);
        assert.equal(framed.length, 1);
        assert.ok(framed[0] === mains[0]);
    });

    test("bars, columns and content follow the order they are read in", () => {
        const parts = site.document.querySelectorAll(
            ".skipLink, .navBar, .leftSidebar, main, .rightSidebar, .readerFloatingBar");

        assert.deepEqual(classesOf(parts), [
            "skipLink",
            "navBar",
            "leftSidebar",
            "pageMain ornateFrame",
            "rightSidebar",
            "readerFloatingBar",
        ]);
    });

    for (const [name, address] of Object.entries(PAGES)) {
        test(`the ${name} is shown inside <main>, alone`, async () => {
            await site.openUrl(address);
            const pages = site.document.querySelectorAll(".page");

            assert.equal(pages.length, 1);
            assert.equal(pages[0].parentNode.localName, "main");
        });
    }
});

describe("link to the content", () => {
    test("it comes before everything else the keyboard reaches", () => {
        const first = site.document.querySelector(FOCUSABLE);

        assert.equal(first.className, "skipLink");
        assert.equal(first.textContent, STRINGS.fr.skipToContent);
        assert.equal(first.getAttribute("href"), `#${site.document.querySelector("main").id}`);
    });

    test("it moves the focus to <main> and leaves the address alone", () => {
        const main = site.document.querySelector("main");
        const address = site.window.location.href;
        let focused = 0;
        main.focus = () => { focused += 1; };
        const click = new site.window.Event("click", { bubbles: true, cancelable: true });

        site.document.querySelector(".skipLink").dispatchEvent(click);

        assert.equal(focused, 1);
        assert.equal(main.getAttribute("tabindex"), "-1");
        // A followed fragment would fire "popstate", which renders the page again.
        assert.equal(click.defaultPrevented, true);
        assert.equal(site.window.location.href, address);
    });

    test("its text exists in the 4 languages", () => {
        const texts = ["fr", "en", "es", "br"].map(lang => STRINGS[lang].skipToContent);

        assert.deepEqual(texts.filter(text => !text?.trim()), []);
        assert.equal(new Set(texts).size, 4);
    });
});

describe("css/layout.css", () => {
    test("the page loads it after the frame, whose margins it sets", () => {
        const sheets = [...readText("index.html").matchAll(/href="(css\/[^"]+)"/g)]
            .map(match => match[1]);

        assert.ok(sheets.includes("css/layout.css"));
        assert.ok(sheets.indexOf("css/layout.css") > sheets.indexOf("css/ornaments.css"));
    });

    test("<main> keeps its content off the corners and its border image", () => {
        const [, main] = LAYOUT.match(/\.pageMain\s*\{([^}]*)\}/);

        assert.match(main, /padding:\s*var\(--frame-corner\);/);
        assert.doesNotMatch(LAYOUT, /\.pageMain[^{]*\{[^}]*\bborder(-image)?\s*:/);
    });

    test("nothing hides a sideways overflow of the page", () => {
        assert.doesNotMatch(LAYOUT, /overflow(-x)?\s*:\s*(hidden|clip)/);
    });
});

test("no width is left between the narrow and the wide layouts", () => {
    // A zoomed window can be 1099.5px wide: max-width: 1099px would leave it without menu.
    const sheets = fs.readdirSync(new URL("../css/", import.meta.url))
        .filter(name => name.endsWith(".css"));

    for (const name of sheets)
        assert.doesNotMatch(readText(`css/${name}`), /max-width:\s*1099px/, name);
});
