/*
 * Tables of structure/ui-strings.json that name and describe the categories, groups and
 * subjects: complete in the 4 languages against structure/struct.json and the identity table.
 * French subject names come from struct.json itself, so "subjectLabels" is for the others.
 * Run with: node --test tests/ui-strings.test.js
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { CATEGORIES, SUBJECTS } from "../js/category-identity.js";
import { readStruct, readText } from "./site-harness.js";

const STRINGS = JSON.parse(readText("structure/ui-strings.json"));
const LANGUAGES = ["fr", "en", "es", "br"];
const SUMMARY_LENGTH = 90;

// The home page has no folder: it is no category.
const SITE = readStruct("").filter(category => category.folder);
const SITE_SUBJECTS = SITE.flatMap(category =>
    (category.subjects ?? []).map(subject => ({ category: category.id, id: subject.id })));

/** @brief The values of "lists", each once. */
const union = (...lists) => [...new Set(lists.flat())];

const EXPECTED = {
    groupLabels: union(Object.values(CATEGORIES)
        .flatMap(one => one.groups ?? [])
        .map(group => group.id)),
    categorySummaries: union(SITE.map(({ id }) => id), Object.keys(CATEGORIES)),
    subjectSummaries: union(
        SITE_SUBJECTS.map(({ category, id }) => `${category}/${id}`),
        Object.keys(SUBJECTS),
    ),
    subjectLabels: union(SITE_SUBJECTS.map(({ id }) => id)),
};

/**
 * @brief What is wrong with one text, or nothing.
 *
 * @param {*} value the entry read from the file
 * @param {number} limit the most characters allowed
 *
 * @returns {string|undefined}
 */
function fault(value, limit) {
    if (value === undefined)
        return "missing";
    if (typeof value !== "string" || !value.trim())
        return "empty or not a text";
    if (value.includes("\u2014"))
        return "holds an em dash";
    if ([...value].length > limit)
        return `${[...value].length} characters, ${limit} at most`;
}

/**
 * @brief Every fault of one table of one language, each line naming its key.
 *
 * @param {string} lang a key of ui-strings.json
 * @param {string} name a key of EXPECTED
 *
 * @returns {string[]}
 */
function faults(lang, name) {
    const table = STRINGS[lang]?.[name] ?? {};
    const limit = name.endsWith("Summaries") ? SUMMARY_LENGTH : Infinity;
    const wrong = EXPECTED[name]
        .map(key => [key, fault(table[key], limit)])
        .filter(([, problem]) => problem);
    const unknown = Object.keys(table)
        .filter(key => !EXPECTED[name].includes(key))
        .map(key => [key, "names nothing of the site"]);

    return [...wrong, ...unknown].map(([key, problem]) => `${lang} ${name}.${key}: ${problem}`);
}

/** @brief Fails with one line per fault, so that each key is named in the output. */
const assertNoFault = found =>
    assert.equal(found.length, 0, `\n${found.join("\n")}`);

for (const lang of LANGUAGES) {
    describe(`ui-strings.json, ${lang}`, () => {
        for (const name of Object.keys(EXPECTED)) {
            if (lang === "fr" && name === "subjectLabels")
                continue;
            test(name, () => assertNoFault(faults(lang, name)));
        }

        test("no glyph or emoji in the labels of the reader", () => {
            const drawn = Object.entries(STRINGS[lang])
                .filter(([key]) => key.startsWith("reader"))
                .filter(([, text]) => /[\p{So}\p{Sm}\p{Extended_Pictographic}]/u.test(text));

            assert.deepEqual(drawn, []);
        });
    });
}
