/*
 * Publication: every local file the site cites exists, and its folder is part of the copy
 * that .github/workflows/pages.yml publishes.
 * Run with: node --test tests/publication.test.js
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";

import { getContentDir } from "../js/utils.js";
import { LANGUAGES, ROOT, readText } from "./site-harness.js";

const topFolder = cited => cited.split("/")[0];
const isLocal = address => !/^([a-z]+:|\/\/|#)/i.test(address);

/** @brief Root-relative addresses cited by the page, the stylesheets and the manifest. */
function citedFiles() {
    const page = [...readText("index.html").matchAll(/\b(?:href|src)="([^"]+)"/g)]
        .map(match => match[1]);
    const styles = fs.readdirSync(path.join(ROOT, "css"), { recursive: true })
        .filter(name => name.endsWith(".css"))
        .flatMap(name => [...readText(`css/${name}`).matchAll(/url\(\s*["']?([^"')]+)/g)]
            .filter(match => isLocal(match[1]))
            .map(match => path.posix.join("css", path.posix.dirname(name), match[1])));
    const icons = JSON.parse(readText("manifest.json")).icons.map(icon => icon.src);
    return [...page, ...styles, ...icons]
        .filter(isLocal)
        .map(address => path.posix.normalize(address));
}

/** @brief Folders the scripts build addresses from, the content ones included. */
function citedByScripts() {
    const written = fs.readdirSync(path.join(ROOT, "js"))
        .filter(name => name.endsWith(".js"))
        .flatMap(name => [...readText(`js/${name}`).matchAll(/["'`]\.\/([\w-]+)\//g)])
        .map(match => match[1])
        // "./vendor/" and the like are relative to js/, not to the site.
        .filter(folder => fs.existsSync(path.join(ROOT, folder)));
    return [...written, ...LANGUAGES.map(getContentDir)];
}

/** @brief What the "Stage site" step copies to the published folder. */
function publishedPaths() {
    // A command continued with "\\" is read as one line.
    const workflow = readText(".github/workflows/pages.yml").replace(/\\\n\s*/g, "");
    return [...workflow.matchAll(/^\s*cp (?:-R )?(.+?) _site\/\S*\s*$/gm)]
        .flatMap(match => match[1].split(/\s+/));
}

describe("publication", () => {
    test("every file cited by the site exists", () => {
        const absent = citedFiles().filter(file => !fs.existsSync(path.join(ROOT, file)));

        assert.deepEqual(absent, []);
    });

    test("every folder cited by the site is published", () => {
        const published = publishedPaths();
        const folders = new Set(published.map(topFolder));
        const missing = [...citedFiles(), ...citedByScripts()]
            .filter(cited => !published.includes(cited) && !folders.has(topFolder(cited)));

        assert.ok(published.length > 5, `copy step not read: ${published}`);
        assert.deepEqual([...new Set(missing.map(topFolder))], []);
    });
});
