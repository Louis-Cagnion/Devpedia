#!/usr/bin/env node
/**
 * @brief Adds `?v=<version>` to the addresses of the css, js, structure/ and icon sprite files
 * of a staged copy of the site, so that a browser cache never mixes two deployments.
 * Rewrites in place.
 * Run with: node scripts/version-assets.js <site directory> <version>
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const STYLESHEET = /(<link\b[^>]*\bhref=")(css\/[^"?]+\.css)(")/g;
const CLASSIC_SCRIPT = /(<script src=")(js\/[^"?]+\.js)(")/g;
const MODULE_SCRIPT = /<script type="module" src="(js\/[^"?]+\.js)"><\/script>/g;
const LOCAL_ASSET = /\b(?:src|href)="(?:\.\/)?(?:js|css)\/[^"?]*"/;
/* Whole addresses between quotes; js/i18n.js builds its own from its module address. */
const ADDRESSES_IN_JS = [
    { name: "structure/", pattern: /(\.\/structure\/[^"'`\s?]+\.json)(?=["'`])/g },
    { name: "icon sprite", pattern: /(\.\/assets\/icons\/sprite\.svg)(?=["'`])/g },
];

/**
 * @brief Replaces every match of a pattern, which must match at least once.
 *
 * @param {string} text
 * @param {RegExp} pattern global
 * @param {Function} replace as for String.replace()
 * @param {string} where named in the error
 *
 * @returns {string}
 */
function replaceSome(text, pattern, replace, where) {
    let count = 0;
    const result = text.replace(pattern, (...match) => {
        count += 1;
        return replace(...match);
    });
    if (!count) throw new Error(`${where}: nothing matches ${pattern}`);
    return result;
}

/**
 * @brief Versions index.html. Module entries become inline imports, which follow the import
 * map like every other import: a browser without import maps still loads each module once.
 *
 * @param {string} html
 * @param {string} query "?v=..."
 * @param {string[]} modules paths relative to the site, every .js file of js/
 *
 * @returns {string}
 */
function versionPage(html, query, modules) {
    const append = (_, before, url, after) => `${before}${url}${query}${after}`;
    let page = replaceSome(html, STYLESHEET, append, "index.html");
    page = replaceSome(page, CLASSIC_SCRIPT, append, "index.html");
    page = replaceSome(
        page,
        MODULE_SCRIPT,
        (_, url) => `<script type="module">import "./${url}";</script>`,
        "index.html",
    );
    const left = page.match(LOCAL_ASSET);
    if (left) throw new Error(`index.html: address left without version: ${left[0]}`);
    const imports = Object.fromEntries(modules.map(url => [`./${url}`, `./${url}${query}`]));
    const importMap = `<script type="importmap">${JSON.stringify({ imports })}</script>`;
    // The map must come before the first script.
    return page.replace("<script", () => `${importMap}\n    <script`);
}

/**
 * @brief Versions a staged site: index.html and the file addresses written in js/.
 *
 * @param {string} siteDir holds index.html, css/ and js/
 * @param {string} version letters and digits, typically the commit hash
 *
 * @throws {Error} on an unusable version, or if an expected address is not found
 */
export function versionSite(siteDir, version) {
    if (!/^[0-9A-Za-z]+$/.test(version ?? ""))
        throw new Error(`version "${version}" refused: letters and digits expected`);
    const query = `?v=${version}`;
    const modules = fs.readdirSync(path.join(siteDir, "js"), { recursive: true })
        .filter(name => name.endsWith(".js"))
        .map(name => `js/${name.split(path.sep).join("/")}`)
        .sort();

    const counts = ADDRESSES_IN_JS.map(() => 0);
    for (const module of modules) {
        const file = path.join(siteDir, module);
        const source = fs.readFileSync(file, "utf-8");
        const versioned = ADDRESSES_IN_JS.reduce(
            (text, { pattern }, kind) => text.replace(pattern, address => {
                counts[kind] += 1;
                return `${address}${query}`;
            }),
            source,
        );
        if (versioned !== source) fs.writeFileSync(file, versioned);
    }
    ADDRESSES_IN_JS.forEach(({ pattern }, kind) => {
        if (!counts[kind]) throw new Error(`js/: nothing matches ${pattern}`);
    });

    const index = path.join(siteDir, "index.html");
    const page = versionPage(fs.readFileSync(index, "utf-8"), query, modules);
    fs.writeFileSync(index, page);
    console.log(`Version ${version}: ${modules.length} modules mapped, `
        + ADDRESSES_IN_JS.map(({ name }, kind) => `${counts[kind]} ${name}`).join(" and ")
        + " addresses in js/.");
}

const isMainModule = process.argv[1]
    && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMainModule) {
    const [siteDir, version] = process.argv.slice(2);
    if (!siteDir) throw new Error("usage: version-assets.js <site directory> <version>");
    versionSite(siteDir, version);
}
