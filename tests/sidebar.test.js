/*
 * Menu, tree and dot marker of the left column (js/sidebar.js), and the drawer below 1100px,
 * on the bars js/nav.js really builds. linkedom lays nothing out and tracks no focus: the
 * geometry is read in css/sidebar.css, focus() and document.fonts are stood in for.
 * Run with: node --test tests/sidebar.test.js
 */
import assert from "node:assert/strict";
import { before, beforeEach, describe, test } from "node:test";

import { CATEGORIES } from "../js/category-identity.js";
import { readText, startSite } from "./site-harness.js";

const STRINGS = JSON.parse(readText("structure/ui-strings.json"));
const CSS = readText("css/sidebar.css").replace(/\/\*[\s\S]*?\*\//g, "");
const TREE = ".leftSidebar .sidebarTree";
// The shape Louis chose on the trial board (section 13 of the plan).
const SWITCH_PATH = "M1 0C1 11 21 11 21 22";
const CHAPTER = "?c=langages&s=c&p=pointeurs";

let site;
let focused = null;

const find = selector => site.document.querySelector(selector);
const findAll = selector => [...site.document.querySelectorAll(selector)];
const hrefs = selector => findAll(selector).map(link => link.getAttribute("href"));
const linkTo = (href, scope = TREE) => find(`${scope} a[href="${href}"]`);
const category = id => site.appState.categories.find(one => one.id === id);
const subject = (categoryId, id) => category(categoryId).subjects.find(one => one.id === id);

/* Elements are compared by identity: a failing assert.equal() would print the whole page. */
const isElement = (actual, expected) => assert.ok(actual === expected,
    `${actual?.className ?? actual} instead of ${expected?.className ?? expected}`);

/**
 * @brief Clicks an element as a mouse or the Enter key would.
 *
 * @param {Element} target
 * @param {Object} [properties] of the event: "button", "ctrlKey"...
 *
 * @returns {Promise<Event>} the event, once the page it asked for is shown
 */
async function click(target, properties = {}) {
    const event = new site.window.Event("click", { bubbles: true, cancelable: true });
    Object.assign(event, { button: 0, ...properties });
    target.dispatchEvent(event);
    await site.settle();
    return event;
}

/** @brief The tree entries whose aria-current is `value`, by address. */
const current = value => hrefs(`${TREE} a[aria-current="${value}"]`);

before(async () => {
    site = await startSite();
    site.document.body.replaceChildren();
    const prototype = site.window.HTMLElement.prototype;
    prototype.getBoundingClientRect = () => ({ height: 0 });
    prototype.focus = function () { focused = this; };
    prototype.blur = () => { focused = null; };
    prototype.select = () => {};
    Object.defineProperty(site.document, "activeElement", {
        get: () => focused?.isConnected ? focused : site.document.body,
        configurable: true,
    });
    globalThis.ResizeObserver = class {
        observe() {}
    };
    await import("../js/nav.js");
    await site.settle();
});

beforeEach(async () => {
    site.setLanguage("");
    // The drawer is left closed, whatever the last test did to it.
    if (find(".menuDiv").classList.contains("visible"))
        await click(find(".NavBarButton"));
    focused = null;
    await site.openUrl(CHAPTER);
});

describe("real links", () => {
    test("every entry of the tree is a link with the address of its page", () => {
        const expected = site.appState.categories
            .filter(one => one.id !== "acceuil")
            .map(one => `?c=${one.id}`)
            .concat(category("langages").subjects
                .map(one => `?c=langages&s=${one.id}&p=${one.id}`))
            .concat(subject("langages", "c").chapters
                .map(one => `?c=langages&s=c&p=${one.id}`));

        assert.deepEqual(hrefs(`${TREE} a`).sort(), expected.sort());
        assert.equal(findAll(`${TREE} button`).length, 0);
    });

    test("a plain click opens the page in place", async () => {
        const event = await click(linkTo("?c=langages&s=c&p=boucles"));

        assert.equal(event.defaultPrevented, true);
        assert.equal(site.appState.curPageId, "boucles");
        assert.equal(site.window.location.search, "?c=langages&s=c&p=boucles");
    });

    test("modified and middle clicks are left to the browser", async () => {
        const chords = [
            { ctrlKey: true },
            { metaKey: true },
            { shiftKey: true },
            { altKey: true },
            { button: 1 },
        ];
        for (const chord of chords) {
            for (const address of ["?c=langages&s=c&p=boucles", "?c=ia"]) {
                const event = await click(linkTo(address), chord);

                assert.equal(event.defaultPrevented, false, JSON.stringify(chord));
                assert.equal(site.appState.curPageId, "pointeurs", JSON.stringify(chord));
            }
        }
    });

    test("js/page-parts.js builds them, for the next tasks to use", async () => {
        const { createNavLink } = await import("../js/page-parts.js");
        let opened = 0;
        const link = createNavLink("?c=ia", () => { opened += 1; }, { class: "sample" });

        await click(link);
        await click(link, { ctrlKey: true });

        assert.equal(link.localName, "a");
        assert.equal(link.getAttribute("href"), "?c=ia");
        assert.equal(link.getAttribute("class"), "sample");
        assert.equal(opened, 1);
    });
});

describe("menu entries", () => {
    for (const [place, scope] of [["column", ".sidebarHead"], ["drawer", ".menuDiv"]]) {
        test(`Accueil, Explorer and Graphe, each with an icon, in the ${place}`, () => {
            const links = findAll(`${scope} .sidebarMenu a`);

            assert.deepEqual(links.map(link => link.getAttribute("href")),
                ["./", "./", "?view=graph"]);
            assert.deepEqual(links.map(link => link.textContent), [
                STRINGS.fr.home,
                STRINGS.fr.exploreKnowledge,
                STRINGS.fr.graphPageTitle,
            ]);
            assert.deepEqual(
                links.map(link => link.querySelector("use").getAttribute("href")
                    .split("#")[1]),
                ["house", "layers", "network"],
            );
        });
    }

    test("the entry of the page shown is marked", async () => {
        const marked = () => findAll(".sidebarHead .sidebarMenu a[aria-current]")
            .map(link => `${link.textContent}:${link.getAttribute("aria-current")}`);

        assert.deepEqual(marked(), []);
        await site.openUrl("/");
        assert.deepEqual(marked(), [`${STRINGS.fr.home}:page`]);
        await site.openUrl("?c=langages");
        assert.deepEqual(marked(), [`${STRINGS.fr.exploreKnowledge}:true`]);
        await site.openUrl("?c=langages&s=c&p=c");
        assert.deepEqual(marked(), []);
    });

    test("Accueil opens the home page in place", async () => {
        const event = await click(linkTo("./", ".sidebarHead"));

        assert.equal(event.defaultPrevented, true);
        assert.equal(site.appState.curPageId, "acceuil");
    });

    test("their texts exist in the 4 languages", () => {
        for (const lang of ["fr", "en", "es", "br"]) {
            for (const key of ["home", "exploreKnowledge", "mainMenu", "sidebarPosition"])
                assert.ok(STRINGS[lang][key]?.trim(), `${lang} ${key}`);
            assert.match(STRINGS[lang].sidebarPosition, /\{n\}.*\{total\}/, lang);
        }
    });
});

describe("tree", () => {
    test("the 12 categories show, each with its icon and colour", () => {
        const items = findAll(`${TREE} > li`);

        assert.equal(items.length, 12);
        for (const item of items) {
            const link = item.querySelector("a");
            const id = link.getAttribute("href").slice("?c=".length);
            const { color, icon } = CATEGORIES[id];
            assert.ok(item.getAttribute("style").includes(`--category-color: ${color}`), id);
            assert.ok(link.querySelector("use").getAttribute("href").endsWith(`#${icon}`), id);
        }
    });

    test("only the branch of the page shown is open", () => {
        assert.deepEqual(hrefs(`${TREE} a[aria-expanded="true"]`),
            ["?c=langages", "?c=langages&s=c&p=c"]);
        assert.equal(findAll(`${TREE} ul`).length, 2);
    });

    test("the home page opens no branch", async () => {
        await site.openUrl("/");

        assert.equal(findAll(`${TREE} > li`).length, 12);
        assert.equal(findAll(`${TREE} ul`).length, 0);
    });

    test("one entry is the current page, its parents are on the path", async () => {
        assert.deepEqual(current("page"), [CHAPTER]);
        assert.deepEqual(current("true"), ["?c=langages", "?c=langages&s=c&p=c"]);

        await site.openUrl("?c=langages&s=c&p=c");
        assert.deepEqual(current("page"), ["?c=langages&s=c&p=c"]);
        assert.deepEqual(current("true"), ["?c=langages"]);

        await site.openUrl("?c=langages");
        assert.deepEqual(current("page"), ["?c=langages"]);
        assert.deepEqual(current("true"), []);
    });

    test("the current chapter states its position", () => {
        const { chapters } = subject("langages", "c");
        const at = chapters.findIndex(one => one.id === "pointeurs");
        const expected = STRINGS.fr.sidebarPosition
            .replace("{n}", at + 1)
            .replace("{total}", chapters.length);

        assert.deepEqual(findAll(`${TREE} .sidebarPosition`).map(one => one.textContent),
            [expected]);
    });

    test("a second click on the page shown folds its branch, a third opens it", async () => {
        await site.openUrl("?c=langages");
        const link = () => linkTo("?c=langages");
        site.fetched.length = 0;

        await click(link());
        assert.equal(link().getAttribute("aria-expanded"), "false");
        assert.equal(findAll(`${TREE} ul`).length, 0);
        await click(link());
        assert.equal(link().getAttribute("aria-expanded"), "true");

        assert.deepEqual(site.fetched, [], "the page shown was read again");
    });

    test("an open category which is not the page shown is opened, not folded", async () => {
        await click(linkTo("?c=langages"));

        assert.equal(site.appState.curPageId, "langages");
        assert.equal(linkTo("?c=langages").getAttribute("aria-expanded"), "true");
    });

    test("a subject without chapters has no list to open", async () => {
        await site.openUrl("?c=langages&s=xml&p=xml");
        const link = linkTo("?c=langages&s=xml&p=xml");

        assert.equal(link.getAttribute("aria-current"), "page");
        assert.equal(link.hasAttribute("aria-expanded"), false);
        assert.equal(link.parentNode.querySelector("ul"), null);
    });

    test("the focus stays on the same entry when the tree is rebuilt", async () => {
        const address = "?c=langages&s=c&p=boucles";
        linkTo(address).focus();

        await click(linkTo(address));

        isElement(focused, linkTo(address));
    });

    test("the current entry is scrolled to again once the fonts arrived", async () => {
        const scrolled = [];
        let arrive;
        site.document.fonts = { ready: new Promise(done => { arrive = done; }) };
        site.window.HTMLElement.prototype.scrollIntoView = function () {
            scrolled.push(this.getAttribute("href"));
        };
        await site.openUrl("?c=langages&s=c&p=boucles");
        scrolled.length = 0;

        arrive();
        await site.settle();

        delete site.document.fonts;
        site.window.HTMLElement.prototype.scrollIntoView = () => {};
        assert.ok(scrolled.includes("?c=langages&s=c&p=boucles"), scrolled.join());
    });
});

describe("dot marker", () => {
    test("one switch per level leads to the entry of the path", () => {
        const switches = findAll(`${TREE} .sidebarSwitch`);

        assert.deepEqual(
            switches.map(one => one.parentNode.querySelector("a").getAttribute("href")),
            ["?c=langages&s=c&p=c", CHAPTER],
        );
        for (const one of switches) {
            assert.ok(one.parentNode.classList.contains("onPath"));
            assert.equal(one.getAttribute("aria-hidden"), "true");
            assert.equal(one.getAttribute("width"), "22");
            assert.equal(one.getAttribute("height"), "22");
            assert.equal(one.getAttribute("viewBox"), "0 0 22 22");
            assert.equal(one.querySelector("path").getAttribute("d"), SWITCH_PATH);
        }
    });

    test("no switch on a category page, one in a category without subjects", async () => {
        await site.openUrl("?c=langages");
        assert.equal(findAll(`${TREE} .sidebarSwitch`).length, 0);

        await site.openUrl("?c=tests&p=tdd");
        assert.equal(findAll(`${TREE} .sidebarSwitch`).length, 1);
    });

    test("the entries above the one of the path carry the line to its switch", () => {
        const chapters = subject("langages", "c").chapters.map(one => one.id);
        const above = findAll(`${TREE} ul ul > li.feeds > a`)
            .map(link => link.getAttribute("href").split("p=")[1]);

        assert.deepEqual(above, chapters.slice(0, chapters.indexOf("pointeurs")));
    });

    test("the stylesheet draws it 2px wide, without any category number", () => {
        assert.match(CSS, /\.sidebarSwitch\s*\{[^}]*stroke-width:\s*2px/);
        assert.doesNotMatch(CSS, /counter\(|counter-increment|counter-reset/);
    });

    test("an entry is 44px high for a finger", () => {
        assert.match(CSS, /@media[^{]*\(pointer: coarse\)[^{]*\{[^}]*\{[^}]*44px/);
    });
});

describe("drawer", () => {
    const button = () => find(".NavBarButton");
    const isOpen = () => find(".menuDiv").classList.contains("visible");
    const state = () => [isOpen(), button().getAttribute("aria-expanded")];
    const open = () => click(button());

    test("its button has a name and says whether the drawer is open", async () => {
        assert.equal(button().getAttribute("aria-label"), STRINGS.fr.mainMenu);
        assert.equal(button().getAttribute("aria-controls"), find(".menuDiv").id);
        assert.deepEqual(state(), [false, "false"]);

        await open();
        assert.deepEqual(state(), [true, "true"]);
        await open();
        assert.deepEqual(state(), [false, "false"]);
    });

    test("opening it focuses the entry of the page shown", async () => {
        await open();

        isElement(focused, linkTo(CHAPTER, ".menuDiv"));
    });

    test("Escape closes it and gives the focus back to the button", async () => {
        await open();
        const event = new site.window.Event("keydown", { bubbles: true, cancelable: true });

        focused.dispatchEvent(Object.assign(event, { key: "Escape" }));

        assert.deepEqual(state(), [false, "false"]);
        isElement(focused, button());
    });

    test("a click beside it closes it and gives the focus back to the button", async () => {
        await open();

        await click(find(".menuScrim"));

        assert.deepEqual(state(), [false, "false"]);
        isElement(focused, button());
    });

    test("a click on a field beside it closes it and leaves the field alone", async () => {
        await open();
        const input = find(".navBarSearch");
        input.focus();

        await click(input);

        assert.equal(isOpen(), false);
        isElement(focused, input);
    });

    test("a click inside keeps it open, even on an entry that is rebuilt", async () => {
        await site.openUrl("?c=langages");
        await open();

        await click(linkTo("?c=langages", ".menuDiv"));

        assert.deepEqual(state(), [true, "true"]);
        isElement(focused, linkTo("?c=langages", ".menuDiv"));
    });

    test("opening a page from it closes it, the focus on the button", async () => {
        await open();

        await click(linkTo("?c=langages&s=c&p=boucles", ".menuDiv"));

        assert.deepEqual(state(), [false, "false"]);
        isElement(focused, button());
    });

    test("the focus leaving it closes it", async () => {
        await open();
        const event = new site.window.Event("focusout", { bubbles: true });

        focused.dispatchEvent(Object.assign(event, { relatedTarget: find("main") }));

        assert.deepEqual(state(), [false, "false"]);
    });
});
