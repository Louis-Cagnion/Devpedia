/*
 * Breadcrumb and previous/next links of a page (js/page-parts.js, js/router.js), on the real
 * site run by linkedom, which lays nothing out: sizes and widths are read in the stylesheets.
 * Run with: node --test tests/*.test.js
 */
import assert from "node:assert/strict";
import { before, beforeEach, describe, test } from "node:test";

import { readText, startSite, plain } from "./site-harness.js";

const STRINGS = JSON.parse(readText("structure/ui-strings.json"));
const CHAPTER = "?c=langages&s=c&p=pointeurs";
const SUBJECT = "?c=langages&s=c&p=c";
const CATEGORY = "?c=langages";
const LABELS = {
    breadcrumb: ["Fil d'Ariane", "Breadcrumb", "Ruta de navegación", "Trilha de navegação"],
    previousPage: ["Précédent", "Previous", "Anterior", "Anterior"],
    nextPage: ["Suivant", "Next", "Siguiente", "Próximo"],
    previousChapter: [
        "Chapitre précédent", "Previous chapter", "Capítulo anterior", "Capítulo anterior",
    ],
    nextChapter: [
        "Chapitre suivant", "Next chapter", "Capítulo siguiente", "Próximo capítulo",
    ],
};

let site;

const find = selector => site.document.querySelector(selector);
const findAll = selector => [...site.document.querySelectorAll(selector)];
const category = id => site.appState.categories.find(one => one.id === id);
const chapters = () => category("langages").subjects.find(one => one.id === "c").chapters;
const chapterUrl = id => `?c=langages&s=c&p=${id}`;
const crumbs = () => findAll("main .pageBreadcrumb ol > li")
    .map(item => item.querySelector("a, [aria-current]"));
const hrefs = () => crumbs().map(one => one.getAttribute("href"));

/**
 * @brief Clicks an element and waits for the page it asked for.
 *
 * @param {Element} target
 * @param {Object} [properties] of the event: "button", "ctrlKey"...
 *
 * @returns {Promise<{event: Event, clicks: number}>} `clicks` counts the click events seen by
 *   the document, a second one being a link activated again by the content link handler
 */
async function click(target, properties = {}) {
    let clicks = 0;
    const count = () => { clicks += 1; };
    site.document.addEventListener("click", count);
    const event = new site.window.Event("click", { bubbles: true, cancelable: true });
    Object.assign(event, { button: 0, ...properties });
    target.dispatchEvent(event);
    await site.settle();
    site.document.removeEventListener("click", count);
    return { event, clicks };
}

before(async () => {
    site = await startSite();
});

beforeEach(async () => {
    site.setLanguage("");
    await site.openUrl(CHAPTER);
});

describe("breadcrumb", () => {
    test("leads from the home page to the chapter shown", () => {
        const nav = find("main nav.pageBreadcrumb");

        assert.equal(nav.getAttribute("aria-label"), STRINGS.fr.breadcrumb);
        assert.deepEqual(hrefs(), ["./", CATEGORY, SUBJECT, null]);
        assert.equal(crumbs()[0].textContent, STRINGS.fr.home);
        assert.match(crumbs()[0].querySelector("use").getAttribute("href"), /#house$/);
        assert.equal(crumbs()[3].getAttribute("aria-current"), "page");
        assert.equal(crumbs()[3].localName, "span");
        assert.equal(findAll("main .pageBreadcrumb [aria-current]").length, 1);
    });

    test("its separators are hidden from screen readers", () => {
        const separators = findAll("main .pageBreadcrumb .breadcrumbSeparator");

        assert.equal(separators.length, 3);
        for (const separator of separators)
            assert.equal(separator.getAttribute("aria-hidden"), "true");
    });

    test("is on subject and category pages, not on the home page", async () => {
        await site.openUrl(SUBJECT);
        assert.deepEqual(hrefs(), ["./", CATEGORY, null]);

        await site.openUrl(CATEGORY);
        assert.deepEqual(hrefs(), ["./", null]);

        await site.openUrl("/");
        assert.ok(find("main .pageBreadcrumb") === null);
    });

    test("a plain click opens the page in place, once", async () => {
        for (const [at, address, pageId] of [
            [2, SUBJECT, "c"],
            [1, CATEGORY, "langages"],
            [0, "", "acceuil"],
        ]) {
            const { event, clicks } = await click(crumbs()[at]);

            assert.equal(event.defaultPrevented, true, pageId);
            assert.equal(clicks, 1, pageId);
            assert.equal(site.appState.curPageId, pageId);
            assert.equal(site.window.location.search, address);
            await site.openUrl(CHAPTER);
        }
    });

    test("a modified or middle click is left to the browser", async () => {
        for (const chord of [{ ctrlKey: true }, { metaKey: true }, { button: 1 }]) {
            const { event, clicks } = await click(crumbs()[1], chord);

            assert.equal(event.defaultPrevented, false, JSON.stringify(chord));
            assert.equal(clicks, 1, JSON.stringify(chord));
            assert.equal(site.appState.curPageId, "pointeurs", JSON.stringify(chord));
        }
    });
});

describe("previous and next", () => {
    const rows = [".pageNav", ".pageNavBottom"];
    const link = (row, side) => find(`main ${row} a.${side}Button`);
    const kind = (row, side) => link(row, side).querySelector(".chapterNavKind").textContent;

    test("are links to the neighbouring chapters, above and below the page", async () => {
        const list = chapters();
        const at = list.findIndex(one => one.id === "pointeurs");

        for (const row of rows) {
            for (const [side, step, key] of [
                ["prev", -1, "previousChapter"],
                ["next", 1, "nextChapter"],
            ]) {
                const neighbour = list[at + step];

                assert.equal(link(row, side).getAttribute("href"), chapterUrl(neighbour.id));
                assert.equal(kind(row, side), STRINGS.fr[key]);
                assert.equal(
                    plain(link(row, side).querySelector(".chapterNavTitle").textContent),
                    neighbour.label,
                );
                const arrow = link(row, side).querySelector(".chapterNavArrow");
                assert.equal(arrow.getAttribute("aria-hidden"), "true");
                assert.equal(arrow.textContent, "");
                assert.ok(arrow.querySelector("use").getAttribute("href")
                    .endsWith(side === "prev" ? "#arrow-left" : "#arrow-right"));
            }
        }
    });

    test("say only previous or next when the target is no chapter", async () => {
        await site.openUrl(SUBJECT);

        assert.equal(kind(".pageNav", "prev"), STRINGS.fr.previousPage);
        assert.equal(kind(".pageNav", "next"), STRINGS.fr.nextChapter);

        await site.openUrl(CATEGORY);

        assert.equal(kind(".pageNav", "next"), STRINGS.fr.nextPage);
    });

    test("announce a change of section", async () => {
        await site.openUrl(chapterUrl(chapters().at(-1).id));

        assert.equal(
            link(".pageNav", "next").querySelector(".chapterNavNotice").textContent,
            STRINGS.fr.newSection,
        );
        assert.ok(link(".pageNav", "prev").querySelector(".chapterNavNotice") === null);
    });

    test("a plain click follows in place, a modified one is left to the browser", async () => {
        const address = link(".pageNav", "next").getAttribute("href");

        const modified = await click(link(".pageNav", "next"), { ctrlKey: true });
        assert.equal(modified.event.defaultPrevented, false);
        assert.equal(site.appState.curPageId, "pointeurs");

        const plain = await click(link(".pageNavBottom", "next"));
        assert.equal(plain.clicks, 1);
        assert.equal(site.window.location.search, address);
    });

    test("no page offers to go back", async () => {
        for (const address of ["/", CATEGORY, SUBJECT, CHAPTER]) {
            await site.openUrl(address);

            assert.ok(find("main [class*='ReturnButton']") === null, address);
        }
    });
});

describe("strings and styles", () => {
    test("the labels exist in the four languages, the one of Back is gone", () => {
        ["fr", "en", "es", "br"].forEach((lang, at) => {
            for (const [key, texts] of Object.entries(LABELS))
                assert.equal(STRINGS[lang][key], texts[at], `${lang} ${key}`);
            assert.equal(STRINGS[lang].return, undefined, lang);
        });
    });

    test("the top row is removed on a phone", () => {
        assert.match(
            readText("css/responsive.css"),
            /@media \(max-width: 599\.98px\) \{\s*\.pageNav \{\s*display: none;/,
        );
    });

    test("the breadcrumb has no box nor forced capitals", () => {
        const rules = readText("css/content.css").match(/[^{}]*readcrumb[^{}]*\{[^}]*\}/g);

        assert.doesNotMatch(rules.join(""), /text-transform|background-color:\s*var/);
    });
});

describe("swipe", () => {
    /** @brief Slides one finger to the left from "target" and reports the address after. */
    async function swipeLeft(target) {
        const touch = (type, clientX) => {
            const event = new site.window.Event(type, { bubbles: true });
            const fingers = [{ clientX, clientY: 300 }];
            Object.assign(event, { touches: fingers, changedTouches: fingers });
            target.dispatchEvent(event);
        };
        touch("touchstart", 300);
        touch("touchend", 180);
        await site.settle();
        return site.window.location.search;
    }

    test("started in a field, it keeps the chapter", async t => {
        for (const markup of ['input type="search"', "textarea"]) {
            const field = site.document.createElement(markup.split(" ")[0]);
            if (markup.includes("search")) field.setAttribute("type", "search");
            site.document.body.append(field);
            t.after(() => field.remove());

            assert.equal(await swipeLeft(field), CHAPTER, markup);
        }
    });

    test("started in the text, it opens the next chapter", async () => {
        assert.notEqual(await swipeLeft(find("main .pageBody p")), CHAPTER);
    });
});
