/*
 * Pregenerated audio is recorded from the Markdown alone (scripts/generate-audio.mjs) and
 * refused when the plan of the page differs (js/reader-pregen-audio.js): what the page of a
 * subject adds around its text must not change that plan.
 * Run with: node --test tests/section-audio.test.js
 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { before, test } from "node:test";

import { getContentDir } from "../js/utils.js";
import { startCapture } from "./reading-plan-fingerprint.js";
import { LANGUAGES, ROOT, listPages, readText } from "./site-harness.js";

let site;
let parser;
let reader;

/**
 * @brief Kinds of the plan the audio of a page is recorded from, its Markdown title replaced
 * by the one the page shows: a translated label may differ from it.
 */
function recordedKinds(page, title) {
    const file = `${getContentDir(site.appState.lang)}/${page.file}`;
    const text = readText(file).replace(/^# .*$/m, () => `# ${title}`);
    const holder = site.document.createElement("div");
    parser.parseAppendText(holder, page.pageId, parser.parseMdContent(text));
    const entries = [];
    reader.collectSegments(
        holder, site.document.documentElement.lang, page.subjectId, page.pageId, entries);
    return reader.collapseConsecutivePauses(entries).map(entry => entry.kind);
}

/** @brief Opens a subject page and returns the kinds of its reading plan. */
async function shownKinds(page) {
    globalThis.devpediaReadingPlan = null;
    site.router.navigateToSubject(page.categoryId, page.subjectId);
    await site.settle();
    return globalThis.devpediaReadingPlan.map(entry => entry.kind);
}

const subjectPages = () => listPages(site.appState.categories)
    .filter(page => page.kind === "subject");

before(async () => {
    site = await startCapture();
    parser = await import("../js/parser.js");
    reader = await import("../js/reader.js");
});

test("every subject page reads its title as the audio does, in 4 languages", async () => {
    const different = [];
    let count = 0;
    for (const lang of LANGUAGES) {
        site.setLanguage(lang);
        for (const page of subjectPages()) {
            const shown = await shownKinds(page);
            const title = site.document.querySelector("main .pageTitle").textContent;
            const recorded = recordedKinds(page, title);
            count++;
            if (shown.join() !== recorded.join())
                different.push(
                    `${lang || "fr"} ${page.pageId}: ${shown.length}/${recorded.length}`);
        }
    }

    assert.ok(count > 0);
    assert.deepEqual(different, []);
});

test("the DSL page matches its committed audio, in 4 languages", async t => {
    for (const lang of LANGUAGES) {
        site.setLanguage(lang);
        const page = subjectPages()
            .find(one => one.pageId === "domain-specific-languages-dsl");
        const audio = `audio/${lang || "fr"}/${page.file.replace(/\.md$/, ".json")}`;
        // A worktree made for writing content has no audio folder.
        if (!existsSync(path.join(ROOT, audio))) return t.skip(`${audio} is absent`);

        assert.deepEqual(
            await shownKinds(page),
            JSON.parse(readText(audio)).map(entry => entry.kind),
            audio,
        );
    }
});
