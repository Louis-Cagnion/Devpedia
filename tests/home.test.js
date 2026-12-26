/*
 * The home page (js/page-home.js): wordmark, presentation, in-page reader, quick access and
 * index of the categories. linkedom lays nothing out: the widths are read in css/home.css.
 * Run with: node --test tests/home.test.js
 */
import assert from "node:assert/strict";
import { before, beforeEach, describe, test } from "node:test";

import { LANGUAGES, readStruct, readText, startSite } from "./site-harness.js";

const STRINGS = JSON.parse(readText("structure/ui-strings.json"));
const NEW_STRINGS = {
    categoryCountOne: ["{n} catégorie", "{n} category", "{n} categoría", "{n} categoria"],
    categoryCountOther: [
        "{n} catégories", "{n} categories", "{n} categorías", "{n} categorias",
    ],
    quickAccess: ["Accès rapide", "Quick access", "Acceso rápido", "Acesso rápido"],
    startWithBasics: [
        "Commencer par les bases", "Start with the basics",
        "Empezar por lo básico", "Começar pelo básico",
    ],
};
const BASICS = "?c=fondamentaux&s=bases-de-l-informatique&p=code-programmes-et-fichiers";

let site;
let index;
let focused = null;
let scrolls = [];
let pushes = [];
let reducedMotion = false;

const find = selector => site.document.querySelector(selector);
const findAll = selector => [...site.document.querySelectorAll(selector)];
const textsOf = lang => STRINGS[lang || "fr"];
const chaptersOf = entry => (entry.chapters?.length ?? 0)
    + (entry.subjects ?? []).reduce((sum, one) => sum + chaptersOf(one), 0);

/** @brief Clicks `target` with the main button and waits for the page it leads to. */
async function click(target) {
    const event = new site.window.Event("click", { bubbles: true, cancelable: true });
    Object.assign(event, { button: 0 });
    target.dispatchEvent(event);
    await site.settle();
    return event;
}

before(async () => {
    site = await startSite();
    index = await import("../js/page-index.js");
    const prototype = site.window.HTMLElement.prototype;
    prototype.focus = function () { focused = this; };
    prototype.scrollIntoView = function (options) { scrolls.push([this, options]); };
    site.window.matchMedia = () => ({ matches: reducedMotion, addEventListener() {} });
    const { pushState } = globalThis.history;
    globalThis.history.pushState = (state, title, url) => {
        pushes.push(url);
        pushState(state, title, url);
    };
});

beforeEach(async () => {
    site.setLanguage("");
    await site.openUrl("?c=tests&p=tdd");
    await site.openUrl("/");
    focused = null;
    scrolls = [];
    pushes = [];
    reducedMotion = false;
});

describe("presentation", () => {
    test("the content is the title and two paragraphs, in 4 languages", () => {
        for (const dir of ["content", "content-en", "content-es", "content-br"]) {
            const blocks = readText(`${dir}/acceuil.md`).trim().split(/\n\s*\n/);

            assert.equal(blocks.length, 3, dir);
            assert.equal(blocks[0], "# Devpedia", dir);
            for (const paragraph of blocks.slice(1))
                assert.doesNotMatch(paragraph, /^(#|\||-)/, dir);
        }
    });

    test("one h1, the two-coloured wordmark, inside the text", () => {
        const titles = findAll("main h1");

        assert.equal(titles.length, 1);
        assert.equal(titles[0].textContent, "Devpedia");
        assert.equal(titles[0].querySelector(".logoEnd").textContent, "pedia");
        assert.ok(titles[0].closest(".pageBody") !== null);
        assert.equal(findAll("main h2.pageTitle").length, 0);
    });

    test("no search field in the page", () => {
        assert.equal(findAll("main input").length, 0);
    });
});

describe("index of the categories", () => {
    test("grid and computed counts, in 4 languages", async () => {
        for (const lang of LANGUAGES) {
            site.setLanguage(lang);
            await site.openUrl("?c=tests&p=tdd");
            await site.openUrl("/");
            const categories = readStruct(lang).filter(one => one.id !== "acceuil");
            const chapters = categories.reduce((sum, one) => sum + chaptersOf(one), 0);
            const texts = textsOf(lang);

            assert.equal(findAll(".homeIndex .indexLink").length, categories.length, lang);
            assert.equal(
                find(".homeIndex h2").textContent, texts.exploreKnowledge, lang);
            assert.equal(
                find(".homeCounts").textContent,
                texts.categoryCountOther.replace("{n}", categories.length) + " · "
                    + texts.chapterCountOther.replace("{n}", chapters),
                lang,
            );
        }
    });

    test("the counts follow the data", async t => {
        const before = find(".homeCounts").textContent;
        site.appState.categories.push(
            { id: "new", label: "New", chapters: [{ id: "a", label: "A" }] });
        t.after(() => site.appState.categories.pop());
        await site.openUrl("?c=tests&p=tdd");
        await site.openUrl("/");

        assert.notEqual(find(".homeCounts").textContent, before);
        assert.match(find(".homeCounts").textContent, /^13 catégories · /);
    });

    test("number of categories agrees in number, in 4 languages", () => {
        const expected = {
            "": ["0 catégorie", "1 catégorie", "12 catégories"],
            en: ["0 categories", "1 category", "12 categories"],
            es: ["0 categorías", "1 categoría", "12 categorías"],
            br: ["0 categoria", "1 categoria", "12 categorias"],
        };
        for (const lang of LANGUAGES) {
            site.setLanguage(lang);

            assert.deepEqual(
                [0, 1, 12].map(index.formatCategoryCount), expected[lang], lang);
        }
    });

    test("a category of the grid opens its page", async () => {
        await click(find(".homeIndex .indexLink"));

        assert.equal(site.appState.curPageId, "fondamentaux");
        assert.ok(find(".homeIndex") === null);
    });
});

describe("quick access", () => {
    const links = () => findAll(".homeAccess a");

    test("three real links under a title", () => {
        assert.equal(find(".homeAccess h2").textContent, STRINGS.fr.quickAccess);
        assert.deepEqual(
            links().map(link => link.getAttribute("href")), [BASICS, "./", "?view=graph"]);
        assert.deepEqual(links().map(link => link.textContent), [
            STRINGS.fr.startWithBasics,
            STRINGS.fr.exploreKnowledge,
            STRINGS.fr.graphPageTitle,
        ]);
    });

    test("the basics chapter exists in the 4 structures", () => {
        for (const lang of LANGUAGES) {
            const chapter = readStruct(lang)
                .find(one => one.id === "fondamentaux").subjects
                .find(one => one.id === "bases-de-l-informatique").chapters
                .find(one => one.id === "code-programmes-et-fichiers");

            assert.ok(chapter, lang);
        }
    });

    test("basics and graph open their page", async () => {
        await click(links()[0]);
        assert.equal(site.appState.curPageId, "code-programmes-et-fichiers");

        await site.openUrl("/");
        await click(links()[2]);
        assert.ok(find(".graphPage") !== null);
    });

    test("Explorer scrolls to the index and focuses it, with no new address", async () => {
        const page = find(".homePage");

        const event = await click(links()[1]);

        assert.equal(event.defaultPrevented, true);
        assert.ok(find(".homePage") === page, "the page was rendered again");
        assert.ok(focused === find(".homeIndex h2"));
        assert.equal(focused.getAttribute("tabindex"), "-1");
        assert.deepEqual(scrolls.at(-1)[1], { behavior: "smooth", block: "start" });
        assert.ok(scrolls.at(-1)[0] === focused);
        assert.deepEqual(pushes, []);
    });

    test("with less motion asked for, the jump is instant", async () => {
        reducedMotion = true;

        await click(links()[1]);

        assert.equal(scrolls.at(-1)[1].behavior, "auto");
    });
});

describe("Explorer in the menu", () => {
    const entry = () => find(".leftSidebar .exploreLink");

    test("on the home page, goes to the index without rendering it again", async () => {
        const page = find(".homePage");

        await click(entry());

        assert.ok(find(".homePage") === page);
        assert.ok(focused === find(".homeIndex h2"));
        assert.deepEqual(pushes, []);
    });

    test("elsewhere, opens the home page and then goes to the index", async () => {
        await site.openUrl("?c=tests&p=tdd");
        pushes = [];

        await click(entry());

        assert.equal(site.appState.curPageId, "acceuil");
        assert.ok(focused === find(".homeIndex h2"));
        assert.equal(pushes.length, 1);
    });
});

describe("reader of the presentation", () => {
    test("one control, the same one from one display to the next", async () => {
        const control = find(".homeReader .readerControl");

        await site.openUrl("?c=tests&p=tdd");
        await site.openUrl("/");

        assert.equal(findAll("main .readerControl").length, 1);
        assert.ok(find(".homeReader .readerControl") === control);
        assert.ok(find(".homeReader").closest(".pageBody") === null);
    });

    test("it reads the title and the paragraphs, nothing else", async () => {
        const { collectSegments } = await import("../js/reader.js");
        const entries = [];

        collectSegments(find(".homePage"), "fr", "acceuil", "acceuil", entries);

        assert.equal(entries[0].text, "Devpedia");
        assert.ok(entries.length > 2);
        for (const entry of entries)
            assert.ok(entry.group.closest(".pageBody"), entry.text);
    });

    // scripts/generate-audio.mjs plans from the parsed text alone: the two must agree.
    test("its plan is the one of the pre-generated audio, in 4 languages", async () => {
        const { collectSegments } = await import("../js/reader.js");
        const { parseAppendText, parseMdContent } = await import("../js/parser.js");
        const { decorateHomePage } = await import("../js/page-home.js");
        const actions = { onChapter() {}, onCategory() {}, onGraph() {} };
        const planOf = root => {
            const entries = [];
            collectSegments(root, "fr", "acceuil", "acceuil", entries);
            return entries.map(entry => entry.text);
        };
        for (const dir of ["content", "content-en", "content-es", "content-br"]) {
            const parsed = () => {
                const page = site.document.createElement("div");
                const body = site.document.createElement("div");
                body.className = "pageBody";
                page.append(body);
                const text = parseMdContent(readText(`${dir}/acceuil.md`));
                parseAppendText(body, "acceuil", text);
                return page;
            };
            const decorated = parsed();
            decorateHomePage(decorated, actions);

            assert.deepEqual(planOf(decorated), planOf(parsed()), dir);
        }
    });
});

describe("strings and styles", () => {
    const css = () => readText("css/home.css").replace(/\/\*[\s\S]*?\*\//g, "");

    test("the new strings exist in the four languages", () => {
        ["fr", "en", "es", "br"].forEach((lang, at) => {
            for (const [key, texts] of Object.entries(NEW_STRINGS))
                assert.equal(STRINGS[lang][key], texts[at], `${lang} ${key}`);
        });
    });

    test("the stylesheet is linked, and takes every colour from a token", () => {
        assert.match(readText("index.html"), /href="css\/home\.css"/);
        assert.doesNotMatch(css(), /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
    });

    test("the reader shows from 1100px, where the right column gives its room", () => {
        assert.match(css(), /\.homeReader \{\s*display: none;/);
        const wide = css().slice(css().indexOf("@media (min-width: 1100px)"));
        assert.match(wide, /\.homeReader \{\s*display: block;/);
        assert.match(wide, /:has\(\.homePage\) \.rightSidebar \{\s*display: none;/);
    });
});
