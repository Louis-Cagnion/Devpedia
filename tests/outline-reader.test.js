/*
 * Page outline (js/page-outline.js): the mark of the section on screen and the folding block
 * shown below 1100px; the "more" menu of the reading bar; reduced motion. linkedom lays
 * nothing out: observers, focus() and scrollIntoView() are stood in for, CSS is read as text.
 * Run with: node --test tests/outline-reader.test.js
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { before, beforeEach, describe, test } from "node:test";

import { ROOT, readText, startSite } from "./site-harness.js";

const STRINGS = JSON.parse(readText("structure/ui-strings.json"));
const styles = file => readText(file).replace(/\/\*[\s\S]*?\*\//g, "");
const CHAPTER = "?c=tests&p=tdd";
const SAMPLE = [
    "# Title",
    "Intro.",
    "## First",
    "Text.",
    "## Second",
    "Text.",
    "## Third",
    "Text.",
].join("\n\n");

let site;
let markdown = SAMPLE;
let focused = null;
let observers = [];
let scrolls = [];
let reducedMotion = false;

const find = selector => site.document.querySelector(selector);
const findAll = selector => [...site.document.querySelectorAll(selector)];
const marked = scope => findAll(`${scope} a[aria-current="location"]`)
    .map(link => link.getAttribute("href"));

/** @brief Dispatches an event of `type` on `target`, with the given properties. */
function fire(target, type, properties = {}) {
    const event = new site.window.Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, properties);
    target.dispatchEvent(event);
    return event;
}

/** @brief Clicks `target` with the main button, unless `properties` says otherwise. */
const click = (target, properties = {}) => fire(target, "click", { button: 0, ...properties });

/** @brief Tells every observer watching `target` whether it intersects. */
function intersect(target, isIntersecting) {
    for (const observer of observers.filter(one => one.targets.has(target)))
        observer.callback([{ target, isIntersecting }]);
}

before(async () => {
    site = await startSite({ readMarkdown: () => markdown });
    const prototype = site.window.HTMLElement.prototype;
    prototype.focus = function () { focused = this; };
    prototype.scrollIntoView = function (options) {
        scrolls.push([this.id, options.behavior]);
    };
    prototype.getBoundingClientRect = () => ({ top: 0, bottom: 0, height: 0 });
    site.window.innerHeight = 800;
    site.window.scrollY = 0;
    site.window.matchMedia = query => ({
        matches: reducedMotion && query.includes("prefers-reduced-motion"),
        addEventListener() {},
    });
    globalThis.IntersectionObserver = class {
        constructor(callback, options) {
            Object.assign(this, { callback, options, targets: new Set() });
            observers.push(this);
        }
        observe(target) { this.targets.add(target); }
        disconnect() { this.targets.clear(); }
    };
    globalThis.SpeechSynthesisUtterance = class {};
    globalThis.getComputedStyle = () => ({ getPropertyValue: () => "", position: "static" });
});

beforeEach(async () => {
    markdown = SAMPLE;
    reducedMotion = false;
    site.window.scrollY = 0;
    await site.openUrl(CHAPTER);
    // Rendering scrolls the left column to the current chapter: only what follows counts.
    scrolls = [];
});

describe("folding outline", () => {
    test("it stands under the page title, closed, out of the editable text", () => {
        const block = find(".pageOutlineBlock");

        assert.equal(block.localName, "details");
        assert.ok(find(".pageTitle").nextElementSibling === block);
        assert.equal(block.hasAttribute("open"), false);
        assert.equal(block.getAttribute("contenteditable"), "false");
        assert.equal(block.querySelector("summary").textContent, STRINGS.fr.onThisPage);
        assert.deepEqual(findAll(".pageOutlineBlock a").map(link => link.getAttribute("href")),
            ["#first", "#second", "#third"]);
    });

    test("the drawer has no outline any more", () => {
        assert.ok(find(".menuDiv .pageOutlineList") === null);
        assert.ok(find(".menuDiv .sidebarOutlineContainer") === null);
    });

    test("a page without subheading has no block", async () => {
        markdown = "# Title\n\nText.";

        await site.openUrl("?c=tests&p=tdd");

        assert.ok(find(".pageOutlineBlock") === null);
    });

    test("it is not read aloud", async () => {
        const { collectSegments } = await import("../js/reader.js");
        const entries = [];

        collectSegments(find(".page"), "fr", "tests", "tdd", entries);

        const block = find(".pageOutlineBlock");
        assert.ok(entries.length > 0);
        assert.ok(entries.every(entry => !block.contains(entry.group)));
    });

    test("choosing an entry closes it and leads to the heading", () => {
        const block = find(".pageOutlineBlock");
        block.setAttribute("open", "");
        block.open = true;

        const event = click(block.querySelector('a[href="#second"]'));

        assert.equal(event.defaultPrevented, true);
        assert.equal(block.open, false);
        assert.deepEqual(scrolls, [["second", "smooth"]]);
        assert.equal(site.window.location.hash, "#second");
        assert.ok(focused === block.querySelector("summary"));
        assert.deepEqual(marked(".pageOutlineBlock"), ["#second"]);
    });

    test("a modified click is left to the browser", () => {
        const event = click(find('.pageOutlineBlock a[href="#second"]'), { ctrlKey: true });

        assert.equal(event.defaultPrevented, false);
        assert.deepEqual(scrolls, []);
    });

    test("reduced motion jumps instead of gliding", () => {
        reducedMotion = true;

        click(find('.rightSidebar a[href="#third"]'));

        assert.deepEqual(scrolls, [["third", "auto"]]);
    });
});

describe("section on screen", () => {
    const heading = id => site.document.getElementById(id);

    test("the last heading which passed the line is marked, in both lists", () => {
        assert.deepEqual(marked(".rightSidebar"), []);

        intersect(heading("first"), true);
        intersect(heading("second"), true);
        assert.deepEqual(marked(".rightSidebar"), ["#second"]);
        assert.deepEqual(marked(".pageOutlineBlock"), ["#second"]);

        intersect(heading("second"), false);
        assert.deepEqual(marked(".rightSidebar"), ["#first"]);
    });

    test("the end of the page marks the last section, once scrolled", () => {
        const end = find(".outlineEnd");

        intersect(end, true);
        assert.deepEqual(marked(".rightSidebar"), []);

        intersect(end, false);
        site.window.scrollY = 400;
        intersect(end, true);
        assert.deepEqual(marked(".rightSidebar"), ["#third"]);
    });

    test("leaving the page drops its observers and its end mark", async () => {
        await site.openUrl("?view=graph");

        assert.ok(observers.every(one => one.targets.size === 0));
        assert.ok(find(".outlineEnd") === null);
    });

    test("no scroll listener computes it", () => {
        assert.doesNotMatch(readText("js/page-outline.js"), /["']scroll["']/);
    });
});

describe("reading bar", () => {
    let control;
    const menuItems = () => [...control.querySelectorAll(".readerMoreMenu li")]
        .filter(item => !item.hidden)
        .map(item => item.textContent);
    const more = () => control.querySelector(".readerMoreButton");
    const isOpen = () => control.querySelector(".readerMoreMenu")
        .classList.contains("visible");

    before(async () => {
        const { createReaderControl } = await import("../js/reader-control.js");
        control = createReaderControl();
        site.document.body.append(control);
    });

    test("its menu button is named and says whether the menu is open", () => {
        assert.equal(more().getAttribute("aria-label"), STRINGS.fr.readerMore);
        assert.equal(more().getAttribute("aria-expanded"), "false");

        click(more());
        assert.equal(more().getAttribute("aria-expanded"), "true");
        assert.equal(isOpen(), true);
        click(more());
        assert.equal(isOpen(), false);
    });

    test("Escape closes it and gives the focus back to the button", () => {
        click(more());
        focused = null;

        fire(site.document.body, "keydown", { key: "Escape" });

        assert.equal(isOpen(), false);
        assert.ok(focused === more());
    });

    test("a click beside it closes it and gives the focus back to the button", () => {
        click(more());
        focused = null;

        click(site.document.body);

        assert.equal(isOpen(), false);
        assert.ok(focused === more());
    });

    test("a click on a field beside it closes it and leaves the field its focus", () => {
        const field = site.document.createElement("input");
        site.document.body.append(field);
        click(more());
        focused = field;

        click(field);

        assert.equal(isOpen(), false);
        assert.ok(focused === field);
        field.remove();
    });

    test("it holds what the bar leaves out, at rest then while reading", async () => {
        const reader = await import("../js/reader.js");
        assert.deepEqual(menuItems(), [STRINGS.fr.readerRestart]);
        // Synthesis, the engine without recorded audio, is for the other languages only.
        localStorage.setItem("devpedia-lang", "en");

        await reader.startReading();

        assert.deepEqual(menuItems(), [
            STRINGS.fr.readerPreviousParagraph,
            STRINGS.fr.readerNextParagraph,
            STRINGS.fr.readerReplay,
        ]);
        reader.clearReadingPlan();
        localStorage.setItem("devpedia-lang", "");
    });

    test("one row from 320 to 1099px, the rest in the menu on a phone", () => {
        const css = styles("css/responsive.css");

        assert.match(css, /\.readerFloatingBar \.readerNextButton[^{]*\{[^}]*flex:\s*1 1 0;/);
        const phone = css.slice(css.indexOf("(max-width: 599.98px)"));
        assert.match(phone,
            /\.readerFloatingBar \.readerReplayButton\s*\{\s*display:\s*none;/);
        assert.match(phone,
            /\.readerFloatingBar \.readerMoreWrapper\s*\{\s*display:\s*block;/);
    });

    test("its buttons take icons from the sprite, which follow the state", async () => {
        const reader = await import("../js/reader.js");
        const symbol = selector => control.querySelector(`${selector} use`)
            ?.getAttribute("href").split("#")[1];
        const atRest = {
            ".readerListenButton": "volume-2",
            ".readerRestartButton": "skip-back",
            ".readerPreviousButton": "rewind",
            ".readerNextButton": "fast-forward",
            ".readerReplayButton": "rotate-ccw",
            ".readerRateButton": "timer",
            ".readerMoreButton": "ellipsis",
        };
        for (const [selector, name] of Object.entries(atRest))
            assert.equal(symbol(selector), name, selector);
        assert.equal(control.querySelector(".readerListenButton").textContent,
            STRINGS.fr.readerListen);
        assert.match(control.querySelector(".readerRateButton").textContent, /^×/);
        const primary = control.querySelector(".readerPrimaryButton");
        const shown = () => [symbol(".readerPrimaryButton"), primary.textContent];
        localStorage.setItem("devpedia-lang", "en");

        await reader.startReading();
        assert.deepEqual(shown(), ["pause", STRINGS.fr.readerPause]);
        reader.triggerPrimaryAction();
        assert.deepEqual(shown(), ["play", STRINGS.fr.readerResume]);

        reader.clearReadingPlan();
        localStorage.setItem("devpedia-lang", "");
    });

    test("no popover attribute, which iOS 16 lacks", () => {
        assert.doesNotMatch(readText("js/reader-control.js"), /popover/);
    });
});

describe("styles, motion and texts", () => {
    test("an outline entry is 44px for a finger and below 1100px", () => {
        assert.match(styles("css/sidebar.css"),
            /\(pointer: coarse\)\s*\{\s*\.pageOutlineList a\s*\{[^}]*min-height:\s*44px/);
    });

    test("the current entry is told apart by more than its colour", () => {
        const css = styles("css/sidebar.css");

        const current = String.raw`\[aria-current="location"\]\s*\{`;

        const bar = String.raw`[^}]*border-inline-start-color:\s*var\(--accent\)`;

        assert.match(css, new RegExp(current + bar));
        assert.match(
            css,
            /forced-colors: active\)\s*\{\s*\.pageOutlineList a\s*\{[^}]*Canvas;/,
        );
        assert.match(css,
            /\[aria-current="location"\]\s*\{\s*border-inline-start-color:\s*Highlight;/);
    });

    test("the line between the outline and the reading buttons is gilded", () => {
        const [, control] = styles("css/reader.css")
            .match(/\.rightSidebar \.readerControl\s*\{([^}]*)\}/);

        assert.match(control, /border-top:\s*1px solid var\(--gold-line\);/);
    });

    test("the block leaves the page from 1100px", () => {
        assert.match(styles("css/sidebar.css"),
            /min-width: 1100px\)\s*\{\s*\.pageOutlineBlock\s*\{\s*display:\s*none/);
    });

    test("no script asks for a smooth scroll whatever the visitor's setting", () => {
        const files = fs.readdirSync(path.join(ROOT, "js"))
            .filter(name => name.endsWith(".js"));

        assert.deepEqual(
            files.filter(name => /behavior:\s*["']smooth/.test(readText(`js/${name}`))), []);
    });

    test("the name of the menu button exists in the 4 languages", () => {
        for (const lang of ["fr", "en", "es", "br"])
            assert.ok(STRINGS[lang].readerMore?.trim(), lang);
    });
});
