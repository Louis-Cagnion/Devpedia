/*
 * Tests of the code blocks (js/code-copy.js, css/code.css): copy button, line numbers and
 * colours, on the real router, parser and reader.
 * Run with: node --test tests/code-copy.test.js
 */
import assert from "node:assert/strict";
import { before, beforeEach, describe, test } from "node:test";

import { listPages, luminance, readText, startSite } from "./site-harness.js";

const SOURCE = "def f():\n\treturn 1\n\n    # end\n\n";
const PAGE = "# Title\n\nText.\n\n"
    + `\`\`\`python\n${SOURCE}\`\`\`\n\n\`\`\`bash\nls -l\n\`\`\`\n`;
const STRINGS = JSON.parse(readText("structure/ui-strings.json"));
const CSS = readText("css/code.css");

let site;
let written;
let selected;

/** @brief Stands for hljs: one span over the two first lines, as for a multiline string. */
function highlight(code) {
    const text = code.textContent;
    const cut = text.indexOf("\n", text.indexOf("\n") + 1);
    const span = code.ownerDocument.createElement("span");
    span.className = "hljs-string";
    span.textContent = text.slice(0, cut);
    code.textContent = text.slice(cut);
    code.prepend(span);
}

/** @brief The code blocks of the displayed page. */
const blocks = () => [...site.document.querySelectorAll(".pageBody .codeBlock")];

/** @brief Clicks the copy button of a block and lets the clipboard answer. */
async function copy(block) {
    block.querySelector("button").click();
    await site.settle();
}

describe("place of the copy button", () => {
    const button = { bottom: 36, left: 500 };
    let fitsBesideCode;

    before(async () => {
        ({ fitsBesideCode } = await import("../js/code-copy.js"));
    });

    test("beside the code when its first lines end before the button", () => {
        assert.equal(fitsBesideCode([{ top: 16, right: 200 }], button), true);
        assert.equal(fitsBesideCode([], button), true);
    });

    test("above the code when a line beside it would pass under it", () => {
        assert.equal(fitsBesideCode([{ top: 16, right: 600 }], button), false);
        assert.equal(fitsBesideCode([{ top: 16, right: 495 }], button), false);
        const second = [{ top: 16, right: 100 }, { top: 30, right: 600 }];
        assert.equal(fitsBesideCode(second, button), false);
    });

    test("a long line below the button does not count", () => {
        const lines = [{ top: 16, right: 100 }, { top: 37, right: 900 }];
        assert.equal(fitsBesideCode(lines, button), true);
    });

    test("css lays the button over the code only when it is beside it", () => {
        assert.match(CSS, /\.codeBlockBeside \.codeBar\s*\{[^}]*position: absolute;/);
        assert.match(CSS, /\.codeBlock\s*\{[^}]*position: relative;/);
    });
});

describe("code blocks", () => {
    before(async () => {
        site = await startSite({
            readMarkdown: file => file.endsWith(".md") ? PAGE : readText(file),
        });
        site.window.hljs.highlightElement = highlight;
        site.document.createRange = () => ({
            selectNodeContents(node) { this.node = node; },
        });
        site.window.getSelection = () => ({
            removeAllRanges() {},
            addRange: range => { selected = range.node; },
        });
    });

    beforeEach(async () => {
        written = [];
        selected = null;
        navigator.clipboard = { writeText: async text => { written.push(text); } };
        const chapter = listPages(site.appState.categories)
            .find(page => page.kind === "chapter");
        site.router.navigateToChapter(chapter.categoryId, chapter.subjectId, chapter.pageId);
        await site.settle();
    });

    test("the button is outside pre, not editable and reachable by Tab", () => {
        assert.equal(blocks().length, 2);
        for (const block of blocks()) {
            const button = block.querySelector("button");
            assert.equal(button.textContent, STRINGS.fr.copyCode);
            assert.equal(button.getAttribute("type"), "button");
            assert.ok(button.closest("pre") === null);
            assert.ok(button.closest("[contenteditable=false]") !== null);
            assert.ok(button.getAttribute("tabindex") === null);
        }
    });

    test("the copied text is the source, without the newline of the parser", async () => {
        await copy(blocks()[0]);
        await copy(blocks()[1]);

        assert.deepEqual(written, [SOURCE.slice(0, -1), "ls -l"]);
    });

    test("the result shows in the button and is announced", async () => {
        const block = blocks()[0];
        const status = block.querySelector("[role=status]");
        assert.equal(status.textContent, "");
        await copy(block);

        assert.equal(block.querySelector("button").textContent, STRINGS.fr.codeCopied);
        assert.equal(status.textContent, STRINGS.fr.codeCopied);
    });

    test("a refused clipboard selects the code and says so", async () => {
        navigator.clipboard = { writeText: async () => { throw new Error("denied"); } };
        const block = blocks()[0];
        await copy(block);

        assert.ok(selected === block.querySelector("code"));
        assert.equal(block.querySelector("button").textContent, STRINGS.fr.copyFailed);
        assert.equal(block.querySelector("[role=status]").textContent, STRINGS.fr.copyFailed);
    });

    test("without clipboard at all the code is selected too", async () => {
        delete navigator.clipboard;
        await copy(blocks()[0]);

        assert.ok(selected !== null);
    });

    test("each line is numbered without adding any text", () => {
        const code = blocks()[0].querySelector("code");
        const lines = [...code.querySelectorAll(".codeLine")];

        assert.equal(code.textContent, SOURCE);
        assert.deepEqual(lines.map(line => line.dataset.line), ["1", "2", "3", "4", "5"]);
        assert.deepEqual(
            lines.map(line => line.textContent),
            ["def f():", "\treturn 1", "", "    # end", ""],
        );
        // The highlighting of a span over two lines is kept on both.
        assert.equal(lines[0].querySelector(".hljs-string").textContent, "def f():");
        assert.equal(lines[1].querySelector(".hljs-string").textContent, "\treturn 1");
    });

    test("the column of a tabbed block keeps the tab stops", () => {
        const style = blocks()[0].querySelector("code").getAttribute("style");

        assert.match(style, /--gutter:\s*8ch/);
    });

    test("a block of one line has no number", () => {
        const code = blocks()[1].querySelector("code");

        assert.ok(code.querySelector(".codeLine") === null);
        assert.equal(code.textContent, "ls -l\n");
    });

    test("nothing of the button is in the reading plan", async () => {
        const { collectSegments, collapseConsecutivePauses } = await import("../js/reader.js");
        const entries = [];
        const body = site.document.querySelector("main .pageBody");
        collectSegments(body, "fr", "tests", "tdd", entries);
        const plan = collapseConsecutivePauses(entries);

        assert.equal(plan.filter(entry => entry.kind === "pause").length, 1);
        assert.ok(plan.every(entry => !entry.text?.includes(STRINGS.fr.copyCode)));
    });
});

describe("css/code.css", () => {
    test("the page loads it", () => {
        assert.match(readText("index.html"), /href="css\/code\.css"/);
    });

    test("numbers are generated, unread, and stay in view", () => {
        const rule = CSS.match(/\.codeLine::before\s*\{[^}]*\}/)[0];

        assert.match(rule, /content:\s*attr\(data-line\)\s*\/\s*""/);
        assert.match(rule, /position:\s*sticky/);
        assert.match(rule, /user-select:\s*none/);
        assert.doesNotMatch(CSS, /line-height/);
    });

    test("<code> gives its scrolling to <pre> over the theme of highlight.js", () => {
        // Two classes: "pre code.hljs", loaded later, has one.
        assert.match(CSS, /\.page \.codeBlock pre code \{[^}]*overflow:\s*visible/);
    });

    test("regexp and template tags read at 4.5:1 on the blocks", () => {
        const background = readText("css/base.css").match(/--bg-deep:\s*(#\w{6})/)[1];
        const rule = CSS.match(/[^{}]*\.hljs-regexp[^{}]*\{[^}]*\}/)[0];
        const color = rule.match(/color:\s*(#\w{6})/)[1];
        const [low, high] = [luminance(color), luminance(background)].sort((a, b) => a - b);

        assert.match(rule, /\.hljs-template-tag/);
        assert.ok((high + 0.05) / (low + 0.05) >= 4.5, color);
    });
});
