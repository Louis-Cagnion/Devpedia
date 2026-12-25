#!/usr/bin/env node
/*
 * Records, for every chapter in every language, the reading plan the site builds (number and
 * kind of entries) and its heading ids, then compares two records. Pregenerated audio is
 * refused when a plan changes (js/reader-pregen-audio.js). Both records must come from the
 * same content: a page whose file changed is marked so.
 * Run with:
 *   node tests/reading-plan-fingerprint.js write <record.json outside the repository>
 *   node tests/reading-plan-fingerprint.js compare <before.json> <after.json>
 * Exit status: 0 written or identical, 1 differences, 2 bad usage or unreadable record.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import nodeModule from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { getContentDir } from "../js/utils.js";
import { LANGUAGES, ROOT, listPages, startSite } from "./site-harness.js";

const USAGE = "usage: node tests/reading-plan-fingerprint.js "
    + "write <record.json> | compare <before.json> <after.json>";

/* Stands for js/reader-pregen-audio.js, which receives the very plan the audio must match. */
const PLAN_RECEIVER = `export async function fetchPregenAudio(plan) {
    globalThis.devpediaReadingPlan = plan;
    return null;
}`;

const KIND_LETTERS = { speak: "s", pause: "p" };

/** @brief A short digest telling whether two records read the same file. */
const digest = text => createHash("sha256").update(text).digest("hex").slice(0, 16);

/**
 * @brief Loads the site so that every reading plan it builds can be read. To be called before
 * any other load of js/reader.js in the process.
 *
 * @param {object} [options] as for startSite()
 *
 * @returns {Promise<object>} startSite()'s result
 */
export async function startCapture(options) {
    if (!nodeModule.registerHooks)
        throw new Error(`Node 22.15 or later is needed, this is ${process.version}`);
    nodeModule.registerHooks({
        load: (url, context, nextLoad) =>
            url.split("?")[0].endsWith("/js/reader-pregen-audio.js")
                ? { format: "module", source: PLAN_RECEIVER, shortCircuit: true }
                : nextLoad(url, context),
    });
    return startSite(options);
}

/**
 * @brief Opens a chapter in the site's current language and records it.
 *
 * @param {object} site startCapture()'s result
 * @param {object} page a chapter of listPages()
 *
 * @returns {Promise<{kinds: string, anchors: string[], source: string}>} one letter of
 *   KIND_LETTERS per plan entry, the heading ids in order and a digest of the file
 */
export async function captureChapter(site, page) {
    const file = `${getContentDir(site.appState.lang)}/${page.file}`;
    globalThis.devpediaReadingPlan = null;
    site.fetched.length = 0;
    site.router.navigateToChapter(page.categoryId, page.subjectId, page.pageId);
    await site.settle();
    const plan = globalThis.devpediaReadingPlan;
    if (!plan || site.fetched.join() !== file)
        throw new Error(`${file}: no reading plan for this page (read: ${site.fetched})`);
    return {
        kinds: plan.map(entry => KIND_LETTERS[entry.kind] ?? `[${entry.kind}]`).join(""),
        anchors: [...site.document.querySelectorAll(".pageBody [id]")].map(node => node.id),
        source: digest(site.readMarkdown(file)),
    };
}

/**
 * @brief Describes what differs in one page between two records.
 *
 * @param {object|undefined} before captureChapter()'s result
 * @param {object|undefined} after the same
 *
 * @returns {string[]} empty when plan and ids are identical
 */
function pageDifferences(before, after) {
    if (!before) return ["page only in the second record"];
    if (!after) return ["page missing from the second record"];
    const firstGap = (one, two) => {
        let index = 0;
        while (index < one.length && one[index] === two[index]) index++;
        return index;
    };
    const differences = [];
    if (before.kinds !== after.kinds) {
        differences.push(`plan of ${before.kinds.length} -> ${after.kinds.length} entries, `
            + `first difference at entry ${firstGap(before.kinds, after.kinds)}`);
    }
    if (JSON.stringify(before.anchors) !== JSON.stringify(after.anchors)) {
        const index = firstGap(before.anchors, after.anchors);
        differences.push(`anchors changed, first: ${before.anchors[index] ?? "(none)"} -> `
            + `${after.anchors[index] ?? "(none)"}`);
    }
    if (differences.length && before.source !== after.source)
        differences.push("its file changed between the two records");
    return differences;
}

/**
 * @brief Compares the pages of two records.
 *
 * @param {Object<string, object>} before page name to captureChapter()'s result
 * @param {Object<string, object>} after the same
 *
 * @returns {string[]} one line per differing page, sorted by name
 */
export function compareRecords(before, after) {
    const names = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
    return names.flatMap(name => {
        const differences = pageDifferences(before[name], after[name]);
        return differences.length ? [`${name}: ${differences.join("; ")}`] : [];
    });
}

/**
 * @brief Resolves the path of a record to write, refusing one inside the repository.
 *
 * @param {string} argument absolute or relative path, its folder existing
 *
 * @returns {string}
 */
export function recordPath(argument) {
    const asked = path.resolve(argument);
    const target = fs.existsSync(asked)
        ? fs.realpathSync(asked)
        : path.join(fs.realpathSync(path.dirname(asked)), path.basename(asked));
    const fromRoot = path.relative(fs.realpathSync(ROOT), target);
    const outside = fromRoot === ".." || fromRoot.startsWith(`..${path.sep}`)
        || path.isAbsolute(fromRoot);
    if (!outside)
        throw new Error(`${argument}: a record must be written outside the repository`);
    return target;
}

/** @brief Records every chapter of every language into `target`. */
async function writeRecord(target) {
    const site = await startCapture();
    const pages = {};
    for (const lang of LANGUAGES) {
        site.setLanguage(lang);
        const chapters = listPages(site.appState.categories)
            .filter(page => page.kind === "chapter");
        for (const page of chapters) {
            const name = [lang || "fr", page.categoryId, page.subjectId, page.pageId]
                .filter(Boolean)
                .join("/");
            pages[name] = await captureChapter(site, page);
        }
        console.log(`${lang || "fr"}: ${chapters.length} chapters`);
    }
    fs.writeFileSync(target, JSON.stringify({ pages }));
    console.log(`${Object.keys(pages).length} pages written to ${target}`);
    return 0;
}

/** @brief Reads the pages of a record, which must hold at least one. */
function readRecord(file) {
    let pages;
    try {
        ({ pages } = JSON.parse(fs.readFileSync(file, "utf-8")));
    } catch (error) {
        throw new Error(`${file}: unreadable record (${error.message})`);
    }
    if (!pages || !Object.keys(pages).length)
        throw new Error(`${file}: no page in this record`);
    return pages;
}

/** @brief Prints the differences between two record files and returns the exit status. */
function printComparison(beforeFile, afterFile) {
    const before = readRecord(beforeFile);
    const lines = compareRecords(before, readRecord(afterFile));
    lines.forEach(line => console.log(line));
    console.log(lines.length
        ? `${lines.length} page(s) differ`
        : `${Object.keys(before).length} pages identical`);
    return lines.length ? 1 : 0;
}

/** @brief Runs one command of the usage line and returns the exit status. */
async function main([command, ...files]) {
    if (command === "write" && files.length === 1) return writeRecord(recordPath(files[0]));
    if (command === "compare" && files.length === 2) return printComparison(...files);
    throw new Error(USAGE);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main(process.argv.slice(2)).then(
        status => { process.exitCode = status; },
        error => {
            console.error(error.message);
            process.exitCode = 2;
        },
    );
}
