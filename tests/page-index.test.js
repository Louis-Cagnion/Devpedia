/*
 * The index component (js/page-index.js): category and subject grids, numbered chapter list
 * and chapter counts, on the real struct files. linkedom lays nothing out: columns, sizes and
 * focus ring are only read in css/index-list.css.
 * Run with: node --test tests/page-index.test.js
 */
import assert from "node:assert/strict";
import { before, beforeEach, describe, test } from "node:test";

import { CATEGORIES, SUBJECTS, UNKNOWN_COLOR } from "../js/category-identity.js";
import { LANGUAGES, readStruct, readText, startSite, plain } from "./site-harness.js";

const STRINGS = JSON.parse(readText("structure/ui-strings.json"));
const NEW_STRINGS = {
    otherSubjects: ["Autres sujets", "Other subjects", "Otros temas", "Outros assuntos"],
    chapterCountOne: ["{n} chapitre", "{n} chapter", "{n} capítulo", "{n} capítulo"],
    chapterCountOther: ["{n} chapitres", "{n} chapters", "{n} capítulos", "{n} capítulos"],
    emptySubject: [
        "Ce sujet tient dans cette page", "This subject fits on this page",
        "Este tema cabe en esta página", "Este assunto cabe nesta página",
    ],
    contents: ["Sommaire", "Contents", "Sumario", "Sumário"],
};

let site;
let index;

const textsOf = lang => STRINGS[lang || "fr"];
const category = id => site.appState.categories.find(one => one.id === id);
const subject = (categoryId, id) => category(categoryId).subjects.find(one => one.id === id);
const all = (root, selector) => [...root.querySelectorAll(selector)];
const names = root => all(root, ".indexName").map(one => plain(one.textContent));
const hrefs = root => all(root, "a").map(one => one.getAttribute("href"));
const symbol = link => link.querySelector("use").getAttribute("href").split("#")[1];
const nothing = () => {};

/** @brief The chapters of a struct entry, counted apart from the code under test. */
const expectedCount = entry => (entry.chapters?.length ?? 0)
    + (entry.subjects ?? []).reduce((sum, one) => sum + expectedCount(one), 0);

/**
 * @brief Clicks a link.
 *
 * @param {Element} link
 * @param {Object} [properties] of the event: "button", "ctrlKey"...
 */
function click(link, properties = {}) {
    const event = new site.window.Event("click", { bubbles: true, cancelable: true });
    Object.assign(event, { button: 0, ...properties });
    link.dispatchEvent(event);
}

before(async () => {
    site = await startSite();
    index = await import("../js/page-index.js");
});

beforeEach(() => site.setLanguage(""));

describe("chapter counts", () => {
    test("equal those of struct.json, for each category and subject, in 4 languages", () => {
        for (const lang of LANGUAGES) {
            site.setLanguage(lang);
            const written = readStruct(lang).filter(one => one.id !== "acceuil");
            const read = index.listSiteCategories();

            assert.deepEqual(read.map(one => one.id), written.map(one => one.id), lang);
            read.forEach((one, at) => {
                assert.equal(index.countChapters(one), expectedCount(written[at]), one.id);
                (one.subjects ?? []).forEach((child, n) => assert.equal(
                    index.countChapters(child),
                    written[at].subjects[n].chapters.length,
                    child.id,
                ));
            });
        }
    });

    test("an entry without chapters nor subjects counts 0", () => {
        assert.equal(index.countChapters({ id: "new" }), 0);
    });

    test("agree in number: 0 is singular in French and Brazilian Portuguese only", () => {
        const expected = {
            "": ["0 chapitre", "1 chapitre", "2 chapitres", "168 chapitres"],
            en: ["0 chapters", "1 chapter", "2 chapters", "168 chapters"],
            es: ["0 capítulos", "1 capítulo", "2 capítulos", "168 capítulos"],
            br: ["0 capítulo", "1 capítulo", "2 capítulos", "168 capítulos"],
        };
        for (const lang of LANGUAGES) {
            site.setLanguage(lang);

            assert.deepEqual(
                [0, 1, 2, 168].map(index.formatChapterCount),
                expected[lang],
                lang,
            );
        }
    });
});

describe("category grid of the home page", () => {
    test("one real link per category, named and described, in 4 languages", () => {
        for (const lang of LANGUAGES) {
            site.setLanguage(lang);
            const texts = textsOf(lang);
            const grid = index.createCategoryGrid(nothing);
            const shown = site.appState.categories.filter(one => one.id !== "acceuil");

            assert.deepEqual(hrefs(grid), shown.map(one => `?c=${one.id}`), lang);
            assert.deepEqual(
                names(grid),
                shown.map(one => texts.categoryLabels?.[one.id] ?? one.label),
                lang,
            );
            assert.deepEqual(
                all(grid, ".indexSummary").map(one => plain(one.textContent)),
                shown.map(one => texts.categorySummaries[one.id]),
                lang,
            );
        }
    });

    test("icon and colour come from the identity table", () => {
        for (const link of all(index.createCategoryGrid(nothing), "a")) {
            const id = new URLSearchParams(link.getAttribute("href")).get("c");

            assert.equal(symbol(link), CATEGORIES[id].icon, id);
            assert.equal(
                link.closest("li").getAttribute("style"),
                `--identity-color: ${CATEGORIES[id].color}`,
            );
        }
    });

    test("follows the data: a category added to it is shown, neutral", t => {
        const before = all(index.createCategoryGrid(nothing), "a").length;
        site.appState.categories.push({ id: "new", label: "New", chapters: [] });
        t.after(() => site.appState.categories.pop());
        const link = all(index.createCategoryGrid(nothing), "a").at(-1);

        assert.equal(all(index.createCategoryGrid(nothing), "a").length, before + 1);
        assert.equal(symbol(link), "generic");
        assert.ok(link.querySelector(".indexSummary") === null);
        assert.match(link.closest("li").getAttribute("style"), new RegExp(UNKNOWN_COLOR));
    });

    test("without any category, says so instead of an empty list", () => {
        site.appState.categories = [];
        const grid = index.createCategoryGrid(nothing);

        assert.ok(grid.querySelector("ul") === null);
        assert.equal(grid.textContent, STRINGS.fr.noResults);
    });

    test("a plain click calls the action, a modified one is left to the browser", () => {
        const opened = [];
        const link = all(index.createCategoryGrid(id => opened.push(id)), "a")[1];

        click(link, { ctrlKey: true });
        click(link);

        assert.deepEqual(opened, ["langages"]);
    });
});

describe("subject grid of a category", () => {
    const titles = root => all(root, "h2").map(one => one.textContent);
    const gridOf = id => index.createCategoryIndex(category(id), nothing, nothing);

    test("groups of the table, titled in 4 languages, subjects in the site's order", () => {
        for (const lang of LANGUAGES) {
            site.setLanguage(lang);
            const { groups } = CATEGORIES.langages;
            const grid = gridOf("langages");

            assert.deepEqual(
                titles(grid),
                groups.map(({ id }) => textsOf(lang).groupLabels[id]),
                lang,
            );
            assert.deepEqual(
                all(grid, "ul").map(list => hrefs(list)),
                groups.map(group => group.subjects.map(
                    id => `?c=langages&s=${id}&p=${id}`)),
                lang,
            );
        }
    });

    test("names, descriptions, icons and colours of the subjects, in 4 languages", () => {
        for (const lang of LANGUAGES) {
            site.setLanguage(lang);
            const texts = textsOf(lang);
            for (const link of all(gridOf("langages"), "a")) {
                const id = new URLSearchParams(link.getAttribute("href")).get("s");
                const identity = SUBJECTS[`langages/${id}`];

                assert.equal(
                    plain(link.querySelector(".indexName").textContent),
                    texts.subjectLabels?.[id] ?? subject("langages", id).label,
                    lang,
                );
                assert.equal(
                    plain(link.querySelector(".indexSummary").textContent),
                    texts.subjectSummaries[`langages/${id}`],
                    lang,
                );
                assert.equal(symbol(link), identity.icon, id);
                assert.match(
                    link.closest("li").getAttribute("style"),
                    new RegExp(identity.color),
                );
            }
        }
    });

    test("a two-colour logo takes its second colour", () => {
        const item = gridOf("langages").querySelector("a[href*='s=python']").closest("li");

        assert.match(item.getAttribute("style"), /--icon-accent: #5a9fd4/);
    });

    test("below 4 subjects, one list without title", () => {
        const grid = gridOf("qualite-performance-et-outils");

        assert.equal(titles(grid).length, 0);
        assert.equal(all(grid, "ul").length, 1);
        assert.equal(all(grid, "a").length, 3);
    });

    test("a subject absent from the table goes under the other subjects, generic", () => {
        for (const lang of LANGUAGES) {
            site.setLanguage(lang);
            category("langages").subjects.push({ id: "new", label: "New", chapters: [] });
            const grid = gridOf("langages");
            const last = all(grid, "ul").at(-1);

            assert.equal(titles(grid).at(-1), textsOf(lang).otherSubjects, lang);
            assert.deepEqual(names(last), ["New"]);
            assert.equal(symbol(last.querySelector("a")), "generic");
            assert.ok(last.querySelector(".indexSummary") === null);
        }
    });

    test("a group whose subjects the data does not have is not shown", () => {
        const found = category("langages");
        found.subjects = found.subjects.filter(
            one => !["javascript", "html", "css"].includes(one.id));
        const grid = gridOf("langages");

        assert.ok(!titles(grid).includes(STRINGS.fr.groupLabels.web));
        assert.equal(all(grid, "ul").length, 3);
    });

    test("a plain click calls the action with category and subject", () => {
        const opened = [];
        const grid = index.createCategoryIndex(
            category("langages"),
            (...ids) => opened.push(ids),
            nothing,
        );

        click(grid.querySelector("a"));

        assert.deepEqual(opened, [["langages", "c"]]);
    });
});

describe("numbered chapter list", () => {
    const listOf = (categoryId, subjectId, onChapter = nothing) => index.createChapterList(
        categoryId,
        subjectId,
        subject(categoryId, subjectId).chapters,
        onChapter,
    );

    test("a subject: heading and one numbered link per chapter", () => {
        const list = listOf("langages", "c");
        const { chapters } = subject("langages", "c");

        assert.equal(list.querySelector("h2").textContent, STRINGS.fr.contents);
        assert.ok(list.querySelector("hr") === null);
        assert.equal(all(list, "ol").length, 1);
        assert.deepEqual(
            hrefs(list),
            chapters.map(one => `?c=langages&s=c&p=${one.id}`),
        );
        assert.deepEqual(names(list), chapters.map(one => one.label));
        assert.deepEqual(
            all(list, ".indexNumber").map(one => one.textContent),
            chapters.map((_, at) => String(at + 1)),
        );
        assert.match(list.getAttribute("style"), new RegExp(SUBJECTS["langages/c"].color));
    });

    test("a category without subject lists its own chapters", () => {
        const list = index.createCategoryIndex(category("tests"), nothing, nothing);
        const { chapters } = category("tests");

        assert.deepEqual(hrefs(list), chapters.map(one => `?c=tests&p=${one.id}`));
        assert.match(list.getAttribute("style"), new RegExp(CATEGORIES.tests.color));
    });

    test("an empty subject says so, in 4 languages, with no empty list", () => {
        for (const lang of LANGUAGES) {
            site.setLanguage(lang);
            const list = listOf("langages", "xml");

            assert.ok(list.querySelector("ol") === null, lang);
            assert.ok(list.querySelector("h2") === null, lang);
            assert.equal(
                list.querySelector(".indexEmpty").textContent,
                textsOf(lang).emptySubject,
                lang,
            );
        }
    });

    test("a plain click calls the action with the chapter", () => {
        const opened = [];
        const list = listOf("langages", "c", chapter => opened.push(chapter));

        click(list.querySelector("a"), { button: 1 });
        click(list.querySelector("a"));

        assert.deepEqual(opened, [subject("langages", "c").chapters[0]]);
    });

    test("number and chevron are hidden from screen readers", () => {
        const link = listOf("langages", "c").querySelector("a");

        assert.equal(link.querySelector(".indexNumber").getAttribute("aria-hidden"), "true");
        assert.equal(symbol(link), "chevron-right");
    });
});

describe("strings and styles", () => {
    const css = () => readText("css/index-list.css").replace(/\/\*[\s\S]*?\*\//g, "");

    test("the new strings exist in the four languages", () => {
        ["fr", "en", "es", "br"].forEach((lang, at) => {
            for (const [key, texts] of Object.entries(NEW_STRINGS))
                assert.equal(STRINGS[lang][key], texts[at], `${lang} ${key}`);
        });
    });

    test("the component does not import the router", () => {
        assert.doesNotMatch(readText("js/page-index.js"), /router\.js"/);
    });

    test("the stylesheet is linked, and takes every colour from a token", () => {
        assert.match(readText("index.html"), /href="css\/index-list\.css"/);
        assert.doesNotMatch(css(), /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
    });

    test("columns: 1, then 2 from 600px, 3 from 800px, 4 from 1440px", () => {
        assert.match(css(), /--index-columns: 1;/);
        for (const [width, columns] of [[600, 2], [800, 3], [1440, 4]])
            assert.match(css(), new RegExp(
                `@media \\(min-width: ${width}px\\) \\{\\s*\\.indexGrid \\{\\s*`
                + `--index-columns: ${columns};`));
        assert.match(css(), /repeat\(\s*auto-fit/);
        assert.match(css(), /@container/);
    });

    test("labels may break, targets and focus are kept", () => {
        assert.match(css(), /overflow-wrap: anywhere/);
        assert.match(css(), /@media \(pointer: coarse\)[\s\S]*min-height: 44px/);
        assert.match(css(), /:focus-visible/);
        assert.doesNotMatch(css(), /^\s*(height|width):\s*\d/m);
    });
});
