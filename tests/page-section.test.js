/*
 * The pages of a category and of a subject (js/page-section.js): title, computed number of
 * chapters and index. linkedom lays nothing out: the styles are read in css/section.css.
 * Run with: node --test tests/page-section.test.js
 */
import assert from "node:assert/strict";
import { before, beforeEach, describe, test } from "node:test";

import { CATEGORIES } from "../js/category-identity.js";
import { LANGUAGES, luminance, readStruct, readText, startSite } from "./site-harness.js";

const STRINGS = JSON.parse(readText("structure/ui-strings.json"));
const CONTENT_DIRS = { "": "content", en: "content-en", es: "content-es", br: "content-br" };

let site;
let reader;

const find = selector => site.document.querySelector(selector);
const findAll = selector => [...site.document.querySelectorAll(selector)];
const categoriesOf = lang => readStruct(lang).filter(one => one.id !== "acceuil");
const nameOf = (lang, category) =>
    STRINGS[lang || "fr"].categoryLabels?.[category.id] ?? category.label;
const chaptersOf = entry => (entry.chapters?.length ?? 0)
    + (entry.subjects ?? []).reduce((sum, one) => sum + chaptersOf(one), 0);
const countText = (lang, count) => STRINGS[lang || "fr"]
    [count === 1 ? "chapterCountOne" : "chapterCountOther"].replace("{n}", count);
const open = id => site.openUrl(`?c=${id}&p=${id}`);
const openSubject = (categoryId, id) => site.openUrl(`?c=${categoryId}&s=${id}&p=${id}`);

/** @brief Clicks `target` with the main button and waits for the page it leads to. */
async function click(target) {
    const event = new site.window.Event("click", { bubbles: true, cancelable: true });
    Object.assign(event, { button: 0 });
    target.dispatchEvent(event);
    await site.settle();
}

before(async () => {
    site = await startSite();
    reader = await import("../js/reader.js");
});

beforeEach(() => site.setLanguage(""));

describe("descriptions of the categories", () => {
    test("their title is the name of the category, in 4 languages", () => {
        for (const lang of LANGUAGES) {
            for (const category of categoriesOf(lang)) {
                const file = `${CONTENT_DIRS[lang]}/${category.folder}/description.md`;
                const titles = readText(file).split("\n").filter(one => /^# /.test(one));

                assert.deepEqual(titles, [`# ${nameOf(lang, category)}`], file);
            }
        }
    });
});

describe("category page", () => {
    test("12 pages: one h1 with name and icon, computed count, in 4 languages", async () => {
        for (const lang of LANGUAGES) {
            site.setLanguage(lang);
            const categories = categoriesOf(lang);
            assert.equal(categories.length, 12, lang);
            for (const category of categories) {
                await open(category.id);
                const at = `${lang || "fr"} ${category.id}`;
                const identity = CATEGORIES[category.id];

                assert.equal(findAll("main h1").length, 1, at);
                assert.equal(find("main h1").textContent, nameOf(lang, category), at);
                assert.ok(find("main h2.pageTitle") === null, at);
                assert.match(find("main h1 use").getAttribute("href"),
                    new RegExp(`#${identity.icon}$`), at);
                assert.ok(find("main h1").getAttribute("style")
                    .includes(`--identity-color: ${identity.color}`), at);
                assert.equal(find("main .categoryMeta").textContent,
                    countText(lang, chaptersOf(category)), at);
            }
        }
    });

    test("the icon stays apart from the name, once the reader has wrapped both", async () => {
        const spaced = [...readText("css/section.css")
            .replace(/\/\*[\s\S]*?\*\//g, "")
            .matchAll(/([^{}]+)\{([^{}]*)\}/g)]
            .filter(([, , body]) =>
                /display:\s*flex;/.test(body) && /gap:\s*0\.4em;/.test(body))
            .map(([, selector]) => selector.trim());
        await open("langages");
        const holder = find("main h1 .icon").parentNode;

        assert.equal(holder.className, "readerSegment");
        assert.ok(spaced.some(selector => holder.matches(selector)), spaced.join());
    });

    test("the count follows the data", async t => {
        const tests = site.appState.categories.find(one => one.id === "tests");
        tests.chapters.push({ id: "new", label: "New" });
        t.after(() => tests.chapters.pop());
        await open("tests");

        assert.equal(find(".categoryMeta").textContent, countText("", tests.chapters.length));
    });

    test("subjects by group, after the text, before the bottom row", async () => {
        await open("langages");
        const parts = [...find("main .page").children].map(one => one.className);
        const order = ["pageBreadcrumb", "pageBody", "categoryMeta", "pageIndex",
            "pageNavBottom"];
        const places = order.map(name => parts.indexOf(name));

        assert.ok(places.every(at => at >= 0), parts.join());
        assert.deepEqual(places, [...places].sort((a, b) => a - b), parts.join());
        assert.equal(parts.at(-1), "pageNavBottom");
        assert.equal(findAll("main .pageIndex h2").length, 4);
        assert.equal(findAll("main .indexLink").length, 13);
        assert.equal(findAll("main .rule-strong").length, 0);
    });

    test("3 subjects: no group; no subject: numbered chapters", async () => {
        await open("qualite-performance-et-outils");
        assert.equal(findAll("main .pageIndex h2").length, 0);
        assert.equal(findAll("main .indexLink").length, 3);

        await open("tests");
        assert.equal(findAll("main .indexRow").length, 13);
        assert.equal(find("main .indexContents").textContent, STRINGS.fr.contents);
        assert.equal(findAll("main .rule-strong").length, 0);
    });

    test("the old list of buttons is gone", async () => {
        await open("langages");

        assert.ok(find(".childList") === null);
        for (const file of ["js/router.js", "js/reader.js", "css/content.css",
            "css/layout.css", "css/responsive.css"])
            assert.doesNotMatch(readText(file), /childList|childButton|generateChild/, file);
    });

    test("a subject and a chapter of the index open their page", async () => {
        await open("langages");
        assert.equal(find(".indexLink").getAttribute("href"), "?c=langages&s=c&p=c");
        await click(find(".indexLink"));
        assert.equal(site.appState.curPageId, "c");
        assert.equal(site.window.location.search, "?c=langages&s=c&p=c");

        await open("tests");
        const link = find(".indexRow");
        await click(link);
        assert.equal(site.window.location.search, link.getAttribute("href"));
        assert.ok(find(".chapterPage") !== null);
    });

    test("count and index are not read aloud", async () => {
        for (const id of ["langages", "tests"]) {
            await open(id);
            const entries = [];
            reader.collectSegments(find("main .page"), "fr-FR", id, id, entries);
            const read = entries.map(one => one.highlightTarget ?? one.element);

            assert.ok(read.length > 1, id);
            assert.ok(read[0].closest("h1") !== null, id);
            assert.ok(read.every(one => one.closest(".pageBody") !== null), id);
        }
    });
});

describe("subject page", () => {
    test("C, one chapter, none: h1, single numbered list or sentence", async () => {
        const cases = [
            ["langages", "c", 31],
            ["securite", "renforcer-lauthentification", 1],
            ["langages", "xml", 0],
        ];
        for (const [categoryId, id, count] of cases) {
            await openSubject(categoryId, id);
            const subject = categoriesOf("").find(one => one.id === categoryId)
                .subjects.find(one => one.id === id);

            assert.equal(findAll("main h1").length, 1, id);
            assert.equal(find("main h1").textContent, subject.label, id);
            assert.ok(find("main h2.pageTitle") === null, id);
            assert.equal(findAll("main .indexRow").length, count, id);
            assert.equal(findAll("main .indexList").length, count ? 1 : 0, id);
            assert.ok(find("main .categoryMeta") === null, id);
            assert.equal(find("main .page").lastElementChild.className,
                "pageNavBottom", id);
            if (!count)
                assert.equal(find(".indexEmpty").textContent, STRINGS.fr.emptySubject);
        }
    });

    test("a chapter of the list opens", async () => {
        await openSubject("langages", "c");
        const link = find(".indexRow");
        await click(link);

        assert.equal(site.window.location.search, link.getAttribute("href"));
        assert.ok(find(".chapterPage") !== null);
    });
});

describe("styles", () => {
    test("the stylesheet is linked and takes every colour from a token", () => {
        const css = readText("css/section.css").replace(/\/\*[\s\S]*?\*\//g, "");

        assert.match(readText("index.html"), /href="css\/section\.css"/);
        assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
        assert.match(css, /\.icon\s*\{[^}]*var\(--identity-color\)/);
    });

    test("title and icon colours reach 3, the level of large text (WCAG 1.4.3)", () => {
        const background = luminance(readText("css/base.css").match(/--bg: (#\w{6})/)[1]);
        for (const [id, { color }] of Object.entries(CATEGORIES)) {
            const ratio = (luminance(color) + 0.05) / (background + 0.05);

            assert.ok(ratio >= 3, `${id}: ${ratio.toFixed(2)}`);
        }
    });
});
