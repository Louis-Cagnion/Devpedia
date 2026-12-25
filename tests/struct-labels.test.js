/**
 * @brief Tests of the labels of structure/struct*.json, as the site displays them.
 * Run with: node --test tests/struct-labels.test.js
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

import { buildStruct } from "../scripts/generate-struct.js";
import { withPlainLabels } from "../js/utils.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const HOME_LABELS = { "": "Accueil", en: "Home", es: "Inicio", br: "Início" };

const readText = file => fs.readFileSync(path.join(ROOT, file), "utf-8");
const structFile = lang => `structure/struct${lang ? `-${lang}` : ""}.json`;

/** @brief Every category, subject and chapter of a list, depth first. */
function flatten(entries) {
    return entries.flatMap(entry =>
        [entry, ...flatten(entry.subjects ?? []), ...flatten(entry.chapters ?? [])]);
}

for (const [lang, homeLabel] of Object.entries(HOME_LABELS)) {
    describe(structFile(lang), () => {
        const read = () => JSON.parse(readText(structFile(lang))).categories;
        const raw = flatten(read());
        const shown = flatten(withPlainLabels(read()));

        test("no displayed label holds a backtick", () => {
            assert.ok(raw.some(({ label }) => label.includes("`")), "no case left to check");
            assert.deepEqual(
                shown.map(({ label }) => label),
                raw.map(({ label }) => label.replaceAll("`", "")),
            );
        });

        test("identifiers and folders are untouched", () => {
            const addresses = entries => entries.map(({ id, folder }) => [id, folder]);
            assert.deepEqual(addresses(shown), addresses(raw));
        });

        test("the home entry is named in its own language", () => {
            assert.equal(raw[0].label, homeLabel);
        });
    });
}

test("the generator names the home entry in French", () => {
    assert.equal(buildStruct().categories[0].label, "Accueil");
});

test("every script that reads a structure file cleans its labels", () => {
    const readers = fs.readdirSync(path.join(ROOT, "js"))
        .filter(name => name.endsWith(".js"))
        .filter(name => readText(`js/${name}`).includes("./structure/struct"));
    assert.ok(readers.length, "no reader found");
    for (const name of readers)
        assert.match(readText(`js/${name}`), /withPlainLabels\(/, name);
});
