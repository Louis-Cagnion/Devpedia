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

describe("block boundaries", () => {
    before(() => {
        globalThis.document = parseHTML("<html><body></body></html>").document;
    });

    test("a blank line ends a table, even before a line holding a pipe", () => {
        const { page } = render("| a |", "|---|", "| 1 |", "", "> `x | y`", "", "Un `|`.");

        assert.equal(page.querySelectorAll("tbody tr").length, 1);
        assert.equal(page.querySelector("blockquote p").innerHTML, "<code>x | y</code>");
        assert.equal(page.querySelectorAll("p").length, 2);
    });

    test("two tables separated by a blank line stay two tables", () => {
        const { page } = render("| a |", "|---|", "| 1 |", "", "| b |", "|---|", "| 2 |");

        assert.equal(page.querySelectorAll("table").length, 2);
    });

    test("quotes and list items separated by a blank line stay in one block", () => {
        const { page } = render("> un", "", "> deux", "", "- a", "", "- b");

        assert.equal(page.querySelectorAll("blockquote").length, 1);
        assert.equal(page.querySelectorAll("ul").length, 1);
    });

    test("a link in a heading shows its label alone in the outline", () => {
        const { outline } = render("# Titre", "## Voir [les sélecteurs](/?c=a&p=b)");

        assert.equal(outline[0].text, "Voir les sélecteurs");
    });
});
