/*
 * Text of the chapters: levels of the headings on the real content, headings of the lists of
 * the graph, and what css/content.css and css/reader.css must keep. Ids are checked by
 * anchors.test.js; widths and looks need a browser.
 * Run with: node --test tests/prose.test.js
 */
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";

import { chapterList } from "../js/graph-list.js";
import { resetTitle } from "../js/page-parts.js";
import { parseAppendText, parseMdContent } from "../js/parser.js";
import { getContentDir } from "../js/utils.js";
import {
    LANGUAGES,
    listPages,
    luminance,
    readStruct,
    readText,
    startSite,
} from "./site-harness.js";

const HEADINGS = "h1, h2, h3, h4, h5, h6";
const styles = file => readText(file).replace(/\/\*[\s\S]*?\*\//g, "");

let site;
let reader;

/** @brief Levels of the headings under `root`, in the order of the document. */
const levelsOf = root =>
    [...root.querySelectorAll(HEADINGS)].map(heading => Number(heading.localName[1]));

/** @brief Renders a markdown body; returns its element and its outline. */
function render(text) {
    const page = site.document.createElement("div");
    return { page, outline: parseAppendText(page, "page", text) };
}

/** @brief Tells whether some heading is more than one level below the one before it. */
const hasGap = levels =>
    levels.some((level, index) => level > (levels[index - 1] ?? 0) + 1);

before(async () => {
    site = await startSite();
    reader = await import("../js/reader.js");
});

describe("levels of the headings", () => {
    for (const lang of LANGUAGES) {
        test(`every page has one h1, first, and no gap (${lang || "fr"})`, () => {
            const files = listPages(readStruct(lang)).map(page => page.file);
            files.push("acceuil.md");
            const wrong = files.filter(file => {
                const text = parseMdContent(readText(`${getContentDir(lang)}/${file}`));
                const levels = levelsOf(render(text).page);
                return levels.lastIndexOf(1) !== 0 || hasGap(levels);
            });

            assert.ok(files.length > 490, `only ${files.length} pages`);
            assert.deepEqual(wrong, []);
        });
    }

    test("a depth skipped in the Markdown is closed, its siblings stay siblings", () => {
        const text = "# T\n### A\n### B\n##### C\n## D\n### E";
        const { page, outline } = render(text);

        assert.deepEqual(levelsOf(page), [1, 2, 2, 3, 2, 3]);
        assert.deepEqual(outline.map(entry => entry.level), [2, 2, 3, 2, 3]);
    });

    test("the six Markdown depths give the six levels", () => {
        const { page } = render("# A\n## B\n### C\n#### D\n##### E\n###### F");

        assert.deepEqual(levelsOf(page), [1, 2, 3, 4, 5, 6]);
    });

    test("a second title is a section, not another h1", () => {
        const { page, outline } = render("# A\n# B\n## C");

        assert.deepEqual(levelsOf(page), [1, 2, 3]);
        assert.equal(page.querySelectorAll(".pageTitle").length, 1);
        assert.deepEqual(outline.map(entry => entry.text), ["B", "C"]);
    });

    test("a page whose text has no title still gets its h1", () => {
        const { page } = render("Text.");
        page.className = "pageBody";
        const pageDiv = site.document.createElement("div");
        pageDiv.append(page);

        const title = resetTitle(pageDiv, "homeTitle");

        assert.ok(page.firstElementChild === title);
        assert.deepEqual(levelsOf(pageDiv), [1]);
        assert.equal(title.className, "pageTitle homeTitle");
    });

    test("a chapter and the graph lists below it follow each other without a gap", () => {
        const { page } = render("# A\n\nText.");
        page.append(chapterList("Linked", [
            { title: "B", category: "Tests", color: "#ffffff", href: "?c=tests&p=tdd" },
        ]));

        assert.deepEqual(levelsOf(page), [1, 2, 3]);
    });
});

describe("tables", () => {
    const TABLE = "# T\n\n| Mot | `Code` **C** | |\n|---|:-:|---|\n| a | b | c | d |";

    test("a value holds the name of its column, not the first cell nor a blank name", () => {
        const cells = [...render(TABLE).page.querySelectorAll("td")];

        assert.deepEqual(cells.map(cell => cell.getAttribute("data-label")),
            [null, "Code C", null, null]);
    });

    test("roles keep it a table once css shows its rows as cards", () => {
        const { page } = render(TABLE);
        const roles = {
            table: "table",
            thead: "rowgroup",
            tbody: "rowgroup",
            tr: "row",
            th: "columnheader",
            td: "cell",
        };

        for (const [tag, role] of Object.entries(roles)) {
            const found = [...page.querySelectorAll(tag)];
            assert.ok(found.length > 0, tag);
            assert.ok(found.every(one => one.getAttribute("role") === role), tag);
        }
    });

    test("alignment is left to css, even when the Markdown asks for one", () => {
        assert.equal(render(TABLE).page.querySelectorAll("[style]").length, 0);
    });

    test("the names shown on a phone are not read a second time", () => {
        const { page } = render(TABLE);
        const read = () => {
            const entries = [];
            reader.collectSegments(page.cloneNode(true), "fr", "tests", "tdd", entries);
            return entries.map(({ text, lang }) => [text, lang]);
        };
        const labelled = read();
        page.querySelectorAll("td").forEach(cell => cell.removeAttribute("data-label"));

        assert.match(labelled.map(([text]) => text).join(" "), /Code C/);
        assert.deepEqual(labelled, read());
    });

    test("css drops a header without any column name, wider than a phone", () => {
        const css = styles("css/content.css");
        const [, wide] = css.match(/@media \(min-width: 600px\)\s*\{([\s\S]*?\})\s*\}/);
        const [, selector] = wide.match(/([^{}]+)\{\s*display:\s*none;/);
        const hidden = text => [...render(text).page.querySelectorAll("thead")]
            .map(thead => thead.matches(selector.trim()));

        assert.deepEqual(hidden("# T\n\n| | |\n|---|---|\n| a | b |"), [true]);
        assert.deepEqual(hidden("# T\n\n| | B |\n|---|---|\n| a | b |"), [false]);
        assert.deepEqual(hidden(TABLE), [false]);
    });

    test("css centres every column but the first, and names the values on a phone", () => {
        const css = styles("css/content.css");
        const [, cells] = css.match(/\}\s*th, td\s*\{([^}]*)\}/);
        const [wide, phone] = css.split("@media (max-width: 599.98px)");

        assert.match(cells, /text-align:\s*center;/);
        assert.match(cells, /vertical-align:\s*middle;/);
        assert.match(wide, /:is\(th, td\):first-child\s*\{\s*text-align:\s*start;/);
        assert.match(
            phone,
            /td\[data-label\]::before\s*\{[^}]*attr\(data-label\) \/ ""/,
        );
    });
});

describe("css of the text", () => {
    test("the text takes the whole frame", () => {
        assert.doesNotMatch(styles("css/content.css"), /--measure|[0-9]ch[;)]\s*\n\s*line/);
    });

    test("the titles of a text and of an index have the segment and the line", () => {
        const content = styles("css/content.css");
        const index = styles("css/index-list.css");
        const titles = "\\.pageBody :is\\(h2, h3, h4, h5, h6\\)";

        assert.match(content, new RegExp(`${titles}::before\\s*\\{[^}]*border-top: 4px`));
        assert.match(content, new RegExp(`${titles}::after\\s*\\{[^}]*border-top: 1px`));
        assert.match(index, /\.indexTitle::before\s*\{[^}]*border-top: 4px/);
        assert.match(index, /\.indexTitle::after\s*\{[^}]*border-top: 1px/);
        assert.doesNotMatch(index, /\.indexContents::after/);
    });

    test("an entry of a grid draws the four lines around it", () => {
        const index = styles("css/index-list.css");

        assert.match(index, /\.indexItem::before\s*\{[^}]*border-inline-width: 1px/);
        assert.match(index, /\.indexItem::after\s*\{[^}]*border-block-width: 1px/);
    });

    test("previous and next share the whole line", () => {
        const content = styles("css/content.css");

        assert.doesNotMatch(content, /max-width: 22rem/);
        assert.match(
            content,
            /\.chapterNav > a, \.pageNavBottom > a\s*\{[^}]*flex: 1 1 /,
        );
    });

    test("paragraphs, lists and quotes have no slanted panel left", () => {
        for (const file of ["content", "charts", "home", "section", "index-list"])
            assert.doesNotMatch(styles(`css/${file}.css`), /clip-path/, file);
    });

    test("code shows its characters as typed, without ligatures", () => {
        const [, code] = styles("css/content.css").match(/(?:^|\})\s*code\s*\{([^}]*)\}/);

        assert.match(code, /font-variant-ligatures:\s*none;/);
    });

    test("the text read aloud stays legible on its highlight", () => {
        const tokens = Object.fromEntries(
            [...readText("css/base.css").matchAll(/(--[a-z0-9-]+):\s*(#[0-9a-f]{6});/g)]
                .map(match => [match[1], match[2]]));
        const channels = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
        const mix = (share, back) => {
            const [top, under] = [channels(tokens["--accent"]), channels(back)];
            const mixed = top.map((c, i) => Math.round(c * share + under[i] * (1 - share)));
            return `#${mixed.map(c => c.toString(16).padStart(2, "0")).join("")}`;
        };
        const contrast = (one, other) => {
            const [low, high] = [luminance(one), luminance(other)].sort((a, b) => a - b);
            return (high + 0.05) / (low + 0.05);
        };
        const rules = [...styles("css/reader.css").matchAll(
            /([^{}]+)\{[^}]*var\(--accent\) (\d+)%, ([^)]+)\)?\)/g)]
            .map(([, selector, share, back]) => [selector.trim(), Number(share) / 100, back]);
        const highlights = rules.filter(([selector]) => /readerActive/.test(selector));

        assert.ok(highlights.length >= 4, `only ${highlights.length} highlights`);
        for (const [selector, share, back] of highlights) {
            const token = back.match(/--[a-z0-9-]+/)?.[0];
            const under = token === "--code-inline-bg" ? "--bg-elevated-2" : token;
            const backs = under ? [under] : ["--bg", "--bg-elevated"];
            for (const name of backs)
                for (const text of ["--text", "--accent-strong"]) {
                    const ratio = contrast(tokens[text], mix(share, tokens[name]));
                    assert.ok(ratio >= 4.5, `${selector}: ${text} at ${ratio.toFixed(2)}`);
                }
        }
    });
});
