/*
 * The title of the browser tab, "Page, Devpedia", for every view and in the language shown
 * (js/page-parts.js, js/router.js), on the real site run by linkedom.
 * Run with: node --test tests/tab-title.test.js
 */
import assert from "node:assert/strict";
import { before, beforeEach, describe, test } from "node:test";

import { LANGUAGES, readText, startSite } from "./site-harness.js";

const STRINGS = JSON.parse(readText("structure/ui-strings.json"));
const CHAPTER = "?c=langages&s=c&p=pointeurs";
const VIEWS = {
    category: "?c=langages&p=langages",
    subject: "?c=langages&s=c&p=c",
    chapter: CHAPTER,
    graph: "?view=graph",
};

let site;

const heading = () => site.document.querySelector("main .pageTitle").textContent;

before(async () => {
    site = await startSite();
});

beforeEach(() => site.setLanguage(""));

describe("title of the tab", () => {
    test("the home page is named after the site alone, in 4 languages", async () => {
        for (const lang of LANGUAGES) {
            site.setLanguage(lang);
            await site.openUrl(VIEWS.chapter);
            await site.openUrl("");

            assert.equal(site.document.title, "Devpedia", lang);
        }
    });

    for (const [view, url] of Object.entries(VIEWS)) {
        test(`${view}: title of the page, then the site, in 4 languages`, async () => {
            for (const lang of LANGUAGES) {
                site.setLanguage(lang);
                await site.openUrl("");
                await site.openUrl(url);

                assert.ok(heading(), lang);
                assert.equal(site.document.title, `${heading()}, Devpedia`, lang);
            }
        });
    }

    test("the graph page is named in the language shown", async () => {
        site.setLanguage("en");
        // The graph page is not rendered again while it is the one shown.
        await site.openUrl("");
        await site.openUrl(VIEWS.graph);

        assert.equal(site.document.title, `${STRINGS.en.graphPageTitle}, Devpedia`);
    });

    test("\"Back\" gives the title of the page it returns to", async () => {
        await site.openUrl(CHAPTER);
        const chapterTitle = site.document.title;
        await site.openUrl(VIEWS.category);
        assert.notEqual(site.document.title, chapterTitle);

        site.window.location = new URL(CHAPTER, "http://localhost/");
        site.window.dispatchEvent(new site.window.Event("popstate"));
        await site.settle();

        assert.equal(site.document.title, chapterTitle);
    });

    test("a page which cannot be loaded says so, in 4 languages", async t => {
        const fetchPage = globalThis.fetch;
        globalThis.fetch = async url => url.endsWith(".md")
            ? { ok: false, status: 404 }
            : fetchPage(url);
        t.after(() => { globalThis.fetch = fetchPage; });
        t.mock.method(console, "warn", () => {});
        for (const lang of LANGUAGES) {
            site.setLanguage(lang);
            await site.openUrl(CHAPTER);
            const failure = STRINGS[lang || "fr"].loadFailed.replace(/\.$/, "");

            assert.equal(site.document.title, `${failure}, Devpedia`, lang);
        }
    });
});
