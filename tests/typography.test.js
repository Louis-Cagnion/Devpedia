/*
 * Tests of the non-breaking spaces French punctuation needs on screen.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { bindFrenchPunctuation } from "../js/text.js";

const NBSP = "\u00a0";

test("guillemets stay on the line of the words they enclose", () => {
    assert.equal(
        bindFrenchPunctuation("un « exponentiel » se résout"),
        `un «${NBSP}exponentiel${NBSP}» se résout`,
    );
});

test("high punctuation stays on the line of the word before it", () => {
    assert.equal(
        bindFrenchPunctuation("NP-complets : pourquoi ? Oui ; non !"),
        `NP-complets${NBSP}: pourquoi${NBSP}? Oui${NBSP}; non${NBSP}!`,
    );
});

test("text without French spacing is left as it is", () => {
    const text = "«sin espacio», a: b? ?c=python&p=x";
    assert.equal(bindFrenchPunctuation(text), text);
});
