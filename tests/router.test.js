/*
 * Tests of js/router.js run on a linkedom document: focus after the mobile menu, media keys
 * while a page loads, history entries on "Back" to a page of another language.
 * Run with: node --test tests/*.test.js
 */
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { parseHTML } from "linkedom";

const ORIGIN = "http://localhost/";
const HELD = "held.md";

/** @brief A struct with one category holding the given chapter ids. */
const struct = (...ids) => ({
    categories: [{
        id: "cat",
        folder: "cat",
        label: "Cat",
        chapters: ids.map(id => ({ id, label: id })),
    }],
});

const FILES = {
    "./structure/ui-strings.json": { fr: new Proxy({}, { get: (_, key) => String(key) }) },
    "./structure/struct.json": struct("one", "held", "french"),
};

const { window, document } = parseHTML("<html lang='en'><body></body></html>");
const pushed = [];
const spoken = [];
const mediaActions = {};
let focused = null;

/** @brief Moves the fake address, as the browser does before "popstate" and on pushState. */
function goTo(url) {
    window.location = new URL(url, ORIGIN);
}

/** @brief Lets pending promises and zero-delay timers run. */
const settle = () => new Promise(resolve => setTimeout(resolve, 20));

/** @brief Gives the router the browser globals it reads, linkedom lacking most of them. */
function installBrowser() {
    const synth = {
        getVoices: () => [{}],
        speak: utterance => spoken.push(utterance.text),
        cancel() {},
        addEventListener() {},
        removeEventListener() {},
    };
    const storage = { getItem: key => key === "devpedia-lang" ? "en" : null, setItem() {} };
    goTo("/");
    Object.getPrototypeOf(document.createTextNode("")).splitText = function (offset) {
        const rest = document.createTextNode(this.textContent.slice(offset));
        this.textContent = this.textContent.slice(0, offset);
        this.after(rest);
        return rest;
    };
    window.speechSynthesis = synth;
    window.matchMedia = () => ({ matches: false, addEventListener() {} });
    window.scrollTo = () => {};
    window.innerHeight = 800;
    window.HTMLElement.prototype.scrollIntoView = () => {};
    window.HTMLElement.prototype.getBoundingClientRect = () => ({ top: 0, bottom: 0 });
    window.HTMLElement.prototype.focus = function () { focused = this; };
    // As in a browser, an element hidden with its menu loses the focus to <body>.
    Object.defineProperty(document, "activeElement", {
        get: () => focused && focused.isConnected
            && !focused.closest(".menuDiv:not(.visible)") ? focused : document.body,
    });
    const globals = {
        window,
        document,
        Node: window.Node,
        localStorage: storage,
        sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
        history: {
            pushState: (_, __, url) => {
                pushed.push(url);
                goTo(url);
            },
        },
        speechSynthesis: synth,
        SpeechSynthesisUtterance: class {
            constructor(text) { this.text = text; }
            addEventListener() {}
        },
        Audio: class {
            addEventListener() {}
            pause() {}
        },
        navigator: {
            mediaSession: {
                setActionHandler: (name, handler) => { mediaActions[name] = handler; },
            },
        },
        MediaMetadata: class {},
        getComputedStyle: () => ({ getPropertyValue: () => "", position: "static" }),
        fetch: async path => {
            if (path.endsWith(HELD)) return new Promise(() => {});
            const data = FILES[path] ?? (path.endsWith(".md") ? "# Title\n\nA.\n\nB." : null);
            return {
                ok: data !== null,
                text: async () => data,
                json: async () => data,
            };
        },
    };
    for (const [name, value] of Object.entries(globals))
        Object.defineProperty(globalThis, name, { value, configurable: true });
}

describe("router", () => {
    let router;
    let reader;

    before(async () => {
        installBrowser();
        const { appState } = await import("../js/state.js");
        const { initI18n } = await import("../js/i18n.js");
        const { initSidebars } = await import("../js/sidebar.js");
        router = await import("../js/router.js");
        reader = await import("../js/reader.js");
        appState.lang = "en";
        appState.categories = struct("one", "held").categories;
        await initI18n();
        const { leftSidebar, rightSidebar, menuDiv } = initSidebars(appState.categories);
        document.body.append(
            leftSidebar,
            document.createElement("main"),
            rightSidebar,
            menuDiv,
        );
    });

    test("opening the graph from the mobile menu focuses the graph page", () => {
        const menu = document.querySelector(".menuDiv");
        for (const [attempt, shown] of [["first opening", false], ["already shown", true]]) {
            menu.classList.add("visible");
            menu.querySelector(".menuGraphLink").focus();

            router.openGraphPage();

            // Not assert.equal: printing two linkedom nodes on failure never ends.
            assert.ok(
                document.activeElement === document.querySelector(".graphPage .pageTitle"),
                `${attempt}, graph shown before: ${shown}`,
            );
            assert.equal(document.activeElement.getAttribute("tabindex"), "-1");
        }
    });

    test("opening the graph from outside the menu leaves the focus alone", async () => {
        router.navigateToChapter("cat", null, "one");
        await settle();
        document.body.focus();

        router.openGraphPage();

        assert.ok(document.activeElement === document.body);
    });

    test("media keys read nothing while the next page loads", async () => {
        router.navigateToChapter("cat", null, "one");
        await settle();
        await reader.startReading();
        assert.ok(spoken.length > 0, "the page was being read");

        router.navigateToChapter("cat", null, "held");
        spoken.length = 0;
        for (const action of ["nexttrack", "previoustrack", "play"])
            mediaActions[action]();
        await settle();

        assert.deepEqual(spoken, []);
        assert.equal(reader.getReaderStatus().isPlaying, false);
    });

    test("back to a page of another language adds no history entry", async () => {
        goTo("?c=cat&p=french");
        pushed.length = 0;

        window.dispatchEvent(new window.Event("popstate"));
        await settle();

        assert.ok(document.querySelector(".frenchDiv"), "the French page is shown");
        assert.deepEqual(pushed, []);
    });

    test("a link to a page of another language adds one history entry", async () => {
        router.navigateToChapter("cat", null, "one");
        await settle();
        pushed.length = 0;

        router.navigateToChapter("cat", null, "french");
        await settle();

        assert.deepEqual(pushed, ["?c=cat&p=french"]);
    });
});
