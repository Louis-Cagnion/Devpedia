/*
 * Tests of js/parser.js on a linkedom document: backslashes inside and outside code spans.
 * Run with: node --test tests/*.test.js
 */
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { parseHTML } from "linkedom";

import { parseAppendText } from "../js/parser.js";

/**
 * @brief Renders a markdown body into a fresh element.
 *
 * @param {...string} lines
 *
 * @returns {{page: HTMLElement, outline: Array<{text: string}>}}
 */
function render(...lines) {
    const page = document.createElement("div");
    const outline = parseAppendText(page, "page", lines.join("\n"));
    return { page, outline };
}

describe("backslashes and code spans", () => {
    before(() => {
        globalThis.document = parseHTML("<html><body></body></html>").document;
    });

    test("a code span ending with a backslash shows it in a heading and the outline", () => {
        const { page, outline } = render("# Titre", "## Couper par `\\`");

        assert.equal(page.querySelector("h2").innerHTML, "Couper par <code>\\</code>");
        assert.equal(outline[0].text, "Couper par \\");
    });

    test("backslashes in code spans stay literal in running text", () => {
        const { page } = render("Un `\\` puis `\\*` et ``a \\` b``.");

        assert.equal(
            page.querySelector("p").innerHTML,
            "Un <code>\\</code> puis <code>\\*</code> et <code>a \\` b</code>.",
        );
    });

    test("escapes outside code spans still remove their backslash", () => {
        const { page } = render("\\*a\\* \\`b\\` \\\\ `c`");

        assert.equal(page.querySelector("p").innerHTML, "*a* `b` \\ <code>c</code>");
    });

    test("an escaped pipe in a table cell is a bare pipe, inside code too", () => {
        const { page } = render("| a | b |", "|---|---|", "| `x \\| y` | \\| |");
        const cells = [...page.querySelectorAll("td")].map(cell => cell.innerHTML);

        assert.deepEqual(cells, ["<code>x | y</code>", "|"]);
    });
});
