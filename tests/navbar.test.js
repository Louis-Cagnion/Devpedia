/*
 * Top bar below 1100px, head of the left column from there, and the keyboard of the search.
 * linkedom lays nothing out and tracks no focus: matchMedia and focus() are stood in for.
 * Run with: node --test tests/navbar.test.js
 */
import assert from "node:assert/strict";
import { before, beforeEach, describe, test } from "node:test";

import { readText, startSite } from "./site-harness.js";

const STRINGS = JSON.parse(readText("structure/ui-strings.json"));
const NAVBAR_CSS = readText("css/navbar.css").replace(/\/\*[\s\S]*?\*\//g, "");

const wide = { matches: false, listeners: [] };
let site;
let focused = null;

/* Elements are compared by identity: a failing assert.equal() would print the whole page. */
const isElement = (actual, expected) => assert.ok(actual === expected,
    `${actual?.className ?? actual} instead of ${expected?.className ?? expected}`);

/** @brief Switches the width the site believes it has, as a browser would report it. */
function setWide(matches) {
    wide.matches = matches;
    wide.listeners.forEach(listener => listener(wide));
}

const find = selector => site.document.querySelector(selector);

const classesOf = selector => [...find(selector).children].map(one => one.className.split(" ")[0]);

/**
 * @brief Sends one key to an element.
 *
 * @param {Element} target
 * @param {Object} key properties of the event: "key", "ctrlKey"...
 *
 * @returns {Event} the event, once dispatched
 */
function press(target, key) {
    const event = new site.window.Event("keydown", { bubbles: true, cancelable: true });
    Object.assign(event, key);
    target.dispatchEvent(event);
    return event;
}

/** @brief Types a query in the search field and returns the buttons it lists. */
function search(query) {
    const input = find(".navBarSearch");
    input.value = query;
    input.dispatchEvent(new site.window.Event("input", { bubbles: true }));
    return [...site.document.querySelectorAll(".searchResultButton")];
}

const isListed = () => find(".searchResults").classList.contains("visible");

before(async () => {
    site = await startSite();
    site.document.body.replaceChildren();
    const prototype = site.window.HTMLElement.prototype;
    prototype.getBoundingClientRect = () => ({ height: 0 });
    prototype.focus = function () {
        focused = this;
        this.dispatchEvent(new site.window.Event("focus"));
    };
    prototype.blur = () => { focused = null; };
    prototype.select = () => {};
    prototype.click = function () {
        this.dispatchEvent(new site.window.Event("click", { bubbles: true }));
    };
    site.window.matchMedia = () => ({
        get matches() { return wide.matches; },
        addEventListener: (_, listener) => wide.listeners.push(listener),
    });
    globalThis.ResizeObserver = class {
        observe() {}
    };
    await import("../js/nav.js");
    await site.settle();
});

beforeEach(async () => {
    setWide(false);
    await site.openUrl("?c=tests&p=tdd");
    search("");
    focused = null;
});

describe("places of the bars", () => {
    test("below 1100px: menu, logo, search and language, on the top bar", () => {
        assert.deepEqual(
            classesOf(".navBar"),
            ["NavBarButton", "logo", "searchBox", "langSwitcher"],
        );
        assert.ok(!find(".sidebarHead .navBarSearch"));
    });

    test("from 1100px: logo, search, language and menu, above the tree", () => {
        setWide(true);

        assert.deepEqual(
            classesOf(".sidebarHead"),
            ["logo", "searchBox", "langSwitcher", "sidebarMenu"],
        );
        assert.deepEqual(classesOf(".leftSidebar"), ["sidebarHead", "sidebarScroll"]);
        assert.deepEqual(classesOf(".navBar"), ["NavBarButton"]);
    });

    test("back below 1100px, the bar gets them again", () => {
        setWide(true);
        setWide(false);

        assert.deepEqual(
            classesOf(".navBar"),
            ["NavBarButton", "logo", "searchBox", "langSwitcher"],
        );
        assert.deepEqual(classesOf(".sidebarHead"), ["sidebarMenu"]);
    });

    test("a moved control keeps the focus", () => {
        const input = find(".navBarSearch");
        Object.defineProperty(
            site.document,
            "activeElement",
            { get: () => input, configurable: true },
        );

        setWide(true);

        isElement(focused, input);
        delete site.document.activeElement;
    });

    test("from 1100px the top bar is not shown, so its height is 0", () => {
        assert.match(
            NAVBAR_CSS,
            /@media \(min-width: 1100px\) \{\s*\.navBar \{\s*display: none;/,
        );
    });
});

describe("categories row", () => {
    test("neither the row nor its overflow menu is built", () => {
        for (const selector of [".categories", ".categoriesDropdown", ".navGraphLink"])
            assert.ok(!find(selector), selector);
    });

    test("no style and no text is left of it", () => {
        assert.doesNotMatch(NAVBAR_CSS + readText("css/responsive.css"), /\.categories/);
        for (const table of Object.values(STRINGS))
            assert.deepEqual(["seeMore", "graphNav"].filter(key => key in table), []);
    });
});

describe("logo", () => {
    test("it is a link to the home page, followed in place", () => {
        const logo = find(".logo");
        const click = new site.window.Event("click", { bubbles: true, cancelable: true });
        Object.assign(click, { button: 0 });

        logo.dispatchEvent(click);

        assert.equal(logo.localName, "a");
        assert.equal(logo.getAttribute("href"), "./");
        assert.equal(logo.textContent, "Devpedia");
        assert.equal(click.defaultPrevented, true);
        assert.equal(site.appState.curCategory, "acceuil");
    });
});

describe("icons of the bars", () => {
    const symbolsOf = selector => [...find(selector).querySelectorAll("use")]
        .map(use => use.getAttribute("href").split("#")[1]);

    test("the logo draws an open book before the name, which alone names the link", () => {
        assert.deepEqual(symbolsOf(".logo"), ["book-open"]);
        // getAttribute(): the className of an SVG element is no string.
        assert.deepEqual([...find(".logo").children].map(one => one.getAttribute("class")),
            ["icon", "logoName"]);
        assert.equal(find(".logo .icon").getAttribute("aria-hidden"), "true");
        assert.equal(find(".logo").textContent, "Devpedia");
    });

    test("the menu button is an icon with a name", () => {
        assert.deepEqual(symbolsOf(".NavBarButton"), ["menu"]);
        assert.equal(find(".NavBarButton").textContent, "");
        assert.equal(find(".NavBarButton").getAttribute("aria-label"), STRINGS.fr.mainMenu);
    });

    test("the language button draws a globe beside the name of the language", () => {
        assert.deepEqual(symbolsOf(".langButton"), ["globe"]);
        assert.equal(find(".langButton").textContent, "Français");
    });
});

describe("Ctrl+K", () => {
    for (const modifier of ["ctrlKey", "metaKey"]) {
        test(`${modifier} + K opens the search from the text of a chapter`, async () => {
            await site.settle();
            const text = find(".pageBody p");

            const event = press(text, { key: "k", [modifier]: true });

            isElement(focused, find(".navBarSearch"));
            assert.equal(event.defaultPrevented, true);
        });
    }

    test("other chords are left to the browser", () => {
        const chords = [
            { key: "k" },
            { key: "k", ctrlKey: true, altKey: true },
            { key: "K", ctrlKey: true, shiftKey: true },
            { key: "j", ctrlKey: true },
        ];

        const events = chords.map(chord => press(site.document.body, chord));

        isElement(focused, null);
        assert.deepEqual(events.filter(event => event.defaultPrevented), []);
    });

    test("the field shows the chord of the system, and declares it", () => {
        assert.equal(find(".searchKeys").textContent, "Ctrl + K");
        assert.equal(find(".navBarSearch").getAttribute("aria-keyshortcuts"),
            "Control+K Meta+K");
        assert.equal(find(".navBarSearch").getAttribute("aria-label"), STRINGS.fr.search);
    });
});

describe("keyboard in the results", () => {
    test("arrows walk the results, and go back up to the field", () => {
        const input = find(".navBarSearch");
        const [first, second] = search("tests");

        press(input, { key: "ArrowDown" });
        isElement(focused, first);
        press(first, { key: "ArrowDown" });
        isElement(focused, second);
        press(second, { key: "ArrowUp" });
        isElement(focused, first);
        press(first, { key: "ArrowUp" });
        isElement(focused, input);
    });

    test("ArrowUp in the field goes to the last result, which ArrowDown keeps", () => {
        const results = search("tests");
        const last = results.at(-1);

        press(find(".navBarSearch"), { key: "ArrowUp" });
        press(last, { key: "ArrowDown" });

        isElement(focused, last);
    });

    test("Enter in the field opens the first result", () => {
        search("tdd");

        const event = press(find(".navBarSearch"), { key: "Enter" });

        assert.equal(event.defaultPrevented, true);
        assert.equal(isListed(), false);
        assert.equal(find(".navBarSearch").value, "");
    });

    test("after that Enter the arrows change chapter again: the field is left", () => {
        const input = find(".navBarSearch");
        search("tdd");
        input.focus();

        press(input, { key: "Enter" });

        isElement(focused, null);
    });

    test("Enter with no result does nothing", () => {
        search("zzzzzz");
        const address = site.window.location.href;

        press(find(".navBarSearch"), { key: "Enter" });
        press(find(".navBarSearch"), { key: "ArrowDown" });

        assert.equal(site.window.location.href, address);
        isElement(focused, null);
    });

    test("Escape on a result closes the list and returns to the field", () => {
        const [first] = search("tests");

        press(first, { key: "Escape" });

        assert.equal(isListed(), false);
        isElement(focused, find(".navBarSearch"));
    });

    test("Escape in the field closes the list and leaves the field", () => {
        const input = find(".navBarSearch");
        search("tests");
        input.focus();

        press(input, { key: "Escape" });

        assert.equal(isListed(), false);
        isElement(focused, null);
    });

    test("ArrowDown reopens a list closed by Escape", () => {
        const input = find(".navBarSearch");
        const [first] = search("tests");
        press(first, { key: "Escape" });

        press(input, { key: "ArrowDown" });

        assert.equal(isListed(), true);
    });

    test("left and right arrows on a result do not change chapter", () => {
        const [first] = search("tests");
        const address = site.window.location.href;

        press(first, { key: "ArrowRight" });
        press(first, { key: "ArrowLeft" });

        assert.equal(site.window.location.href, address);
    });

    test("elsewhere they still do", () => {
        const address = site.window.location.href;

        press(site.document.body, { key: "ArrowRight", target: site.document.body });

        assert.notEqual(site.window.location.href, address);
    });
});
