/*
 * Protected reading caret: the text of every kind of page can receive the caret, and no edit
 * gets through. linkedom edits nothing by itself: what is checked is that each `beforeinput`
 * of an editable region is cancelled, which is what stops the edit in a browser.
 * Run with: node --test tests/caret.test.js
 */
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";

import { startSite } from "./site-harness.js";

/* One block of each kind the parser renders. */
const SAMPLE = [
    "# Title",
    "Text with a [link](/?c=tests&p=tdd), `code` and **strong**.",
    "## Heading",
    "- item\n- other",
    "> quote",
    "| a | b |\n|---|---|\n| c | d |",
    "```js\nconst x = 1;\n```",
].join("\n\n");

const TEXT_SELECTOR = "h1, h2, h3, h4, h5, h6, p, li, th, td, a, code, strong";

const INPUT_TYPES = [
    "insertText",
    "insertParagraph",
    "insertReplacementText",
    "insertFromPaste",
    "insertFromDrop",
    "deleteContentBackward",
    "deleteByCut",
    "deleteByDrag",
    "formatBold",
    "historyUndo",
];

const PAGES = {
    "home page": "/",
    "category page": "?c=langages",
    "subject page": "?c=langages&s=c&p=c",
    "chapter page": "?c=tests&p=tdd",
};

/** @brief Reports whether an element opens a region the browser lets the visitor type in. */
function isEditableHost(element) {
    return element.hasAttribute("contenteditable")
        && element.getAttribute("contenteditable") !== "false";
}

/** @brief Reports whether an element or one of its ancestors opens an editable region. */
function acceptsCaret(element) {
    for (let node = element; node?.hasAttribute; node = node.parentNode) {
        if (node.hasAttribute("contenteditable")) return isEditableHost(node);
    }
    return false;
}

describe("protected reading caret", () => {
    let site;

    before(async () => {
        site = await startSite({ readMarkdown: () => SAMPLE });
    });

    for (const [name, address] of Object.entries(PAGES)) {
        test(`the text of a ${name} takes the caret and cannot be edited`, async () => {
            await site.openUrl(address);
            const texts = [...site.document.querySelectorAll(".pageBody")]
                .flatMap(body => [...body.querySelectorAll(TEXT_SELECTOR)])
                // The folding outline is interface, not page text: the caret steps over it.
                .filter(element => !element.closest(".pageOutlineBlock"));
            const outOfReach = texts.filter(element => !acceptsCaret(element))
                .map(element => element.tagName);

            assert.ok(texts.length >= 10, `only ${texts.length} text elements on the page`);
            assert.deepEqual(outOfReach, [], "the caret cannot be placed there");

            const editable = [...site.document.querySelectorAll("*")]
                .filter(isEditableHost)
                .flatMap(host => [host, ...host.querySelectorAll("*")]);
            const accepted = new Set();
            for (const element of editable) {
                for (const inputType of INPUT_TYPES) {
                    const event = new site.window.Event(
                        "beforeinput", { bubbles: true, cancelable: true });
                    element.dispatchEvent(Object.assign(event, { inputType }));
                    if (!event.defaultPrevented)
                        accepted.add(`${element.tagName}.${element.className} ${inputType}`);
                }
            }

            assert.deepEqual([...accepted], [], "these edits would change the page");
        });
    }
});
