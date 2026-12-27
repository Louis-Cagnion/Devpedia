/*
 * Tests of scripts/version-assets.js on a copy of the real index.html, css/ and js/.
 * Run with: node --test tests/*.test.js
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";
import { fileURLToPath } from "node:url";

import { versionSite } from "../scripts/version-assets.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const copies = [];

/** @brief A fresh copy of the files the script reads. */
function stagedSite() {
    const site = fs.mkdtempSync(path.join(os.tmpdir(), "version-assets-"));
    copies.push(site);
    for (const name of ["index.html", "css", "js"])
        fs.cpSync(path.join(ROOT, name), path.join(site, name), { recursive: true });
    return site;
}

const read = (site, name) => fs.readFileSync(path.join(site, name), "utf-8");

describe("versionSite", () => {
    after(() => copies.forEach(site => fs.rmSync(site, { recursive: true })));

    test("every css, script and module address of the page takes the version", () => {
        const site = stagedSite();
        versionSite(site, "abc123");
        const html = read(site, "index.html");

        const map = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/)[1]);
        assert.equal(map.imports["./js/router.js"], "./js/router.js?v=abc123");
        assert.equal(
            map.imports["./js/vendor/d3.bundle.js"],
            "./js/vendor/d3.bundle.js?v=abc123",
        );
        assert.ok(html.indexOf("importmap") < html.indexOf("<script src="));
        assert.doesNotMatch(html, /(src|href)="(js|css)\/[^"?]*"/);
        const entries = [...read(ROOT, "index.html").matchAll(/type="module" src="([^"]+)"/g)];
        for (const [, url] of entries)
            assert.ok(html.includes(`<script type="module">import "./${url}";</script>`));
    });

    test("every preloaded module takes the address of the import map, declared first", () => {
        const site = stagedSite();
        versionSite(site, "abc123");
        const html = read(site, "index.html");

        const map = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/)[1]);
        const links = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)];
        assert.ok(links.length > 0, "no preloaded module");
        for (const [, url] of links)
            assert.equal(`./${url}`, map.imports[`./${url.split("?")[0]}`]);
        assert.ok(html.indexOf("importmap") < html.indexOf("modulepreload"));
    });

    test("every module entry is preloaded, once, at the address of the import map", () => {
        const site = stagedSite();
        versionSite(site, "abc123");
        const html = read(site, "index.html");

        const links = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)]
            .map(([, url]) => url);
        const entries = [...read(ROOT, "index.html").matchAll(/type="module" src="([^"]+)"/g)];
        assert.ok(entries.length > 0, "no module entry");
        for (const [, url] of entries)
            assert.equal(links.filter(link => link === `${url}?v=abc123`).length, 1, url);
        assert.equal(new Set(links).size, links.length, "a module preloaded twice");
    });

    test("every structure/ file fetched by the code takes the version", () => {
        const site = stagedSite();
        versionSite(site, "abc123");

        for (const name of fs.readdirSync(path.join(site, "js"))) {
            if (!name.endsWith(".js")) continue;
            const source = read(site, `js/${name}`);
            assert.doesNotMatch(source, /\.\/structure\/[^"'`\s?]+\.json["'`]/, name);
        }
        assert.match(read(site, "js/graph-data.js"), /graph\.json\?v=abc123"/);
        assert.match(read(site, "js/graph-descriptions.js"), /\}\.json\?v=abc123`/);
        assert.match(read(site, "js/nav.js"), /struct\.json\?v=abc123"/);
        assert.match(read(site, "js/i18n.js"), /ui-strings\.json\$\{search\}/);
    });

    test("the icon sprite fetched by the code takes the version", () => {
        const site = stagedSite();
        versionSite(site, "abc123");

        assert.match(read(site, "js/icons.js"), /"\.\/assets\/icons\/sprite\.svg\?v=abc123"/);
    });

    test("every ornament named by a stylesheet takes the version", () => {
        const site = stagedSite();
        versionSite(site, "abc123");
        const css = read(site, "css/ornaments.css");

        assert.match(css, /url\("\.\.\/assets\/ornaments\/frame\.svg\?v=abc123"\)/);
        assert.doesNotMatch(css, /assets\/ornaments\/[^"?]+"/);
    });

    test("an ornament address that is not found stops the deployment", () => {
        const site = stagedSite();
        fs.writeFileSync(path.join(site, "css/ornaments.css"), "html { color: red; }");

        assert.throws(() => versionSite(site, "abc123"), /css\/: nothing matches .*ornaments/);
    });

    test("a sprite address that is not found stops the deployment", () => {
        const site = stagedSite();
        const source = read(site, "js/icons.js")
            .replace('"./assets/icons/sprite.svg"', '"./assets/icons/other.svg"');
        fs.writeFileSync(path.join(site, "js/icons.js"), source);

        assert.throws(() => versionSite(site, "abc123"), /js\/: nothing matches .*sprite/);
    });

    test("an address that is not found stops the deployment", () => {
        const site = stagedSite();
        fs.writeFileSync(path.join(site, "index.html"), "<head></head>");

        assert.throws(() => versionSite(site, "abc123"), /index\.html: nothing matches/);
    });

    test("an entry written another way is not left without version", () => {
        const site = stagedSite();
        const html = read(site, "index.html")
            .replace("</head>", '<script defer src="js/tags.js"></script></head>');
        fs.writeFileSync(path.join(site, "index.html"), html);

        assert.throws(() => versionSite(site, "abc123"), /left without version/);
    });

    test("an empty version is refused", () => {
        assert.throws(() => versionSite(stagedSite(), ""), /refused/);
    });
});
