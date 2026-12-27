/*
 * Tests of a file which cannot be loaded: message and retry button in the frame, for every
 * page and at startup (js/utils.js, js/router.js, js/nav.js).
 * Run with: node --test tests/load-failure.test.js
 */
import assert from "node:assert/strict";
import { before, beforeEach, describe, test } from "node:test";

import { listPages, readText, startSite, plain } from "./site-harness.js";
import { fetchFileToTextOrJson } from "../js/utils.js";

const STRINGS = JSON.parse(readText("structure/ui-strings.json"));

let site;
let realFetch;
// Addresses holding one of these texts are refused.
let blocked = [];
let held = null;

/** @brief Stands for fetch: refuses the blocked addresses, keeps back the held one. */
async function fetchOrFail(url) {
    if (held && url.includes(held.part)) await held.promise;
    if (blocked.some(part => url.includes(part))) return { ok: false, status: 404 };
    return realFetch(url);
}

/** @brief The message shown in the frame, if any. */
const errorBox = () => site.document.querySelector("main .loadError");

/** @brief The page of one kind, the first of the struct. */
const pageOf = kind => listPages(site.appState.categories).find(page => page.kind === kind);

/** @brief Opens a page through the router, as the menu does. */
async function open({ kind, categoryId, subjectId, pageId }) {
    if (kind === "category") site.router.loadCategory(categoryId);
    else if (kind === "subject") site.router.navigateToSubject(categoryId, subjectId);
    else site.router.navigateToChapter(categoryId, subjectId, pageId);
    await site.settle();
}

/** @brief Presses the retry button and waits for the page. */
async function retry() {
    errorBox().querySelector("button").click();
    await site.settle();
}

before(async () => {
    site = await startSite();
    realFetch = globalThis.fetch;
    globalThis.fetch = fetchOrFail;
});

beforeEach(() => {
    blocked = [];
    held = null;
    site.appState.curCategory = "";
});

describe("fetchFileToTextOrJson", () => {
    test("an answer in failure throws instead of being shown", async () => {
        blocked = ["x.md"];

        await assert.rejects(fetchFileToTextOrJson("./x.md", "text"), /HTTP 404/);
    });

    test("an unreadable JSON and a lost network throw", async () => {
        globalThis.fetch = async () => ({ ok: true, json: async () => JSON.parse("<") });
        await assert.rejects(fetchFileToTextOrJson("./a.json", "json"), /a\.json/);
        globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); };
        await assert.rejects(fetchFileToTextOrJson("./a.json", "json"), /Failed to fetch/);
        globalThis.fetch = fetchOrFail;
    });
});

describe("a page which cannot be loaded", () => {
    for (const kind of ["chapter", "subject", "category"]) {
        test(`${kind}: message, cause, retry, then the page`, async () => {
            const page = pageOf(kind);
            blocked = [".md"];
            await open(page);

            const box = errorBox();
            assert.equal(box.getAttribute("role"), "alert");
            assert.ok(plain(box.textContent).includes(STRINGS.fr.loadFailed));
            assert.match(plain(box.textContent), /\.md : statut HTTP 404/);
            assert.equal(box.querySelector("button").textContent, STRINGS.fr.retry);
            assert.ok(site.document.querySelector(".menuDiv") !== null);

            blocked = [];
            await retry();
            assert.ok(errorBox() === null);
            assert.ok(site.document.querySelector("main .pageTitle") !== null);
        });
    }

    test("the home page too", async () => {
        blocked = ["acceuil.md"];
        site.router.generateHomePage();
        await site.settle();

        assert.ok(errorBox() !== null);
        blocked = [];
        await retry();
        assert.ok(site.document.querySelector("main .homeIndex") !== null);
    });

    test("the menu opens another page, which replaces the message", async () => {
        blocked = [".md"];
        await open(pageOf("category"));
        blocked = [];
        // The same entry again: not skipped as already shown.
        await open(pageOf("category"));

        assert.ok(errorBox() === null);
        assert.equal(site.document.querySelectorAll("main .page").length, 1);
    });

    test("a render overtaken by another shows no error", async () => {
        let release;
        held = { part: ".md", promise: new Promise(resolve => { release = resolve; }) };
        blocked = [".md"];
        site.router.navigateToChapter(...["categoryId", "subjectId", "pageId"]
            .map(key => pageOf("chapter")[key]));
        site.router.openGraphPage();
        release();
        await site.settle();

        assert.ok(errorBox() === null);
    });

    test("the struct of another language, for a page missing here", async () => {
        const page = pageOf("chapter");
        const categories = site.appState.categories;
        site.appState.categories = [];
        blocked = ["struct-en.json"];
        await open(page);

        assert.match(errorBox().textContent, /struct-en\.json/);
        blocked = [];
        site.appState.categories = categories;
        await retry();
        assert.ok(errorBox() === null);
    });
});

describe("startup", () => {
    /** @brief Runs js/nav.js anew on an empty body. */
    async function start(lang, ...refused) {
        localStorage.setItem("devpedia-lang", lang);
        site.document.body.replaceChildren();
        blocked = refused;
        await import(`../js/nav.js?${lang}-${refused.join()}`);
        await site.settle();
    }

    before(() => {
        Object.defineProperty(globalThis, "ResizeObserver", {
            value: class { observe() {} },
            configurable: true,
        });
        site.window.HTMLElement.prototype.getBoundingClientRect = () => ({ height: 0 });
    });

    test("struct blocked: the same message in the frame, then the site", async () => {
        await start("en", "struct-en.json");

        assert.ok(errorBox().textContent.includes(STRINGS.en.loadFailed));
        assert.equal(errorBox().querySelector("button").textContent, STRINGS.en.retry);
        const failure = STRINGS.en.loadFailed.replace(/\.$/, "");
        assert.equal(site.document.title, `${failure}, Devpedia`);
        blocked = [];
        await retry();
        assert.ok(errorBox() === null);
        assert.equal(site.document.querySelectorAll("main").length, 1);
        assert.ok(site.document.querySelector(".navBar") !== null);
    });

    for (const lang of ["", "en", "es", "br"]) {
        test(`texts blocked: written in the code, "${lang || "fr"}"`, async () => {
            await start(lang, "ui-strings.json");

            const strings = STRINGS[lang || "fr"];
            assert.ok(errorBox().textContent.includes(strings.loadFailed));
            assert.equal(errorBox().querySelector("button").textContent, strings.retry);
        });
    }
});
