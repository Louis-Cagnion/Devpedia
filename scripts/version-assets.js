#!/usr/bin/env node
/**
 * @brief Adds `?v=<version>` to the addresses of the css, js, structure/, icon sprite and
 * ornament files of a staged copy of the site, so that a browser cache never mixes two
 * deployments. Rewrites in place.
 * Run with: node scripts/version-assets.js <site directory> <version>
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const STYLESHEET = /(<link\b[^>]*\bhref=")(css\/[^"?]+\.css)(")/g;
const MODULE_PRELOAD = /(<link rel="modulepreload" href=")(js\/[^"?]+\.js)(")/g;
const CLASSIC_SCRIPT = /(<script src=")(js\/[^"?]+\.js)(")/g;
const MODULE_SCRIPT = /<script type="module" src="(js\/[^"?]+\.js)"><\/script>/g;
const LOCAL_ASSET = /\b(?:src|href)="(?:\.\/)?(?:js|css)\/[^"?]*"/;
/* Whole addresses between quotes; js/i18n.js builds its own from its module address. */
const ADDRESSES_IN_JS = [
    { name: "structure/", pattern: /(\.\/structure\/[^"'`\s?]+\.json)(?=["'`])/g },
    { name: "icon sprite", pattern: /(\.\/assets\/icons\/sprite\.svg)(?=["'`])/g },
];
/* Font files carry their version in their name, ornaments do not. */
const ADDRESSES_IN_CSS = [
    { name: "ornament", pattern: /(url\(\s*["']?\.\.\/assets\/ornaments\/[^"'()\s?]+)/g },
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
 * The preload scanner does not read inline imports, so each entry is also preloaded.
 * A preloaded module takes the very address the map gives it.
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
    page = replaceSome(page, MODULE_PRELOAD, append, "index.html");
    const entryLinks = [];
    page = replaceSome(
        page,
        MODULE_SCRIPT,
        (_, url) => {
            entryLinks.push(`<link rel="modulepreload" href="${url}${query}">`);
            return `<script type="module">import "./${url}";</script>`;
        },
        "index.html",
    );
    // Ahead of the other preloads, so still after the stylesheets.
    page = page.replace(
        '<link rel="modulepreload"',
        first => `${entryLinks.join("\n    ")}\n    ${first}`,
    );
    const left = page.match(LOCAL_ASSET);
    if (left) throw new Error(`index.html: address left without version: ${left[0]}`);
    const imports = Object.fromEntries(modules.map(url => [`./${url}`, `./${url}${query}`]));
    const importMap = `<script type="importmap">${JSON.stringify({ imports })}</script>`;
    // The map must come before the first script.
    return page.replace("<script", () => `${importMap}\n    <script`);
}

/**
 * @brief Files of one folder of the site, subfolders included.
 *
 * @param {string} siteDir
 * @param {string} folder
 * @param {string} extension with its dot
 *
 * @returns {string[]} sorted paths relative to the site, with "/"
 */
function listFiles(siteDir, folder, extension) {
    return fs.readdirSync(path.join(siteDir, folder), { recursive: true })
        .filter(name => name.endsWith(extension))
        .map(name => `${folder}/${name.split(path.sep).join("/")}`)
        .sort();
}

/**
 * @brief Versions the addresses written inside files, each kind found at least once.
 *
 * @param {string} siteDir
 * @param {string[]} files paths relative to the site, all in the same folder
 * @param {{name: string, pattern: RegExp}[]} addresses patterns global
 * @param {string} query "?v=..."
 *
 * @returns {string} what was versioned, for the log
 *
 * @throws {Error} if a kind of address is found in no file
 */
function versionAddresses(siteDir, files, addresses, query) {
    const folder = files[0]?.split("/")[0];
    const counts = addresses.map(() => 0);
    for (const name of files) {
        const file = path.join(siteDir, name);
        const source = fs.readFileSync(file, "utf-8");
        const versioned = addresses.reduce(
            (text, { pattern }, kind) => text.replace(pattern, address => {
                counts[kind] += 1;
                return `${address}${query}`;
            }),
            source,
        );
        if (versioned !== source) fs.writeFileSync(file, versioned);
    }
    addresses.forEach(({ pattern }, kind) => {
        if (!counts[kind]) throw new Error(`${folder}/: nothing matches ${pattern}`);
    });
    return addresses.map(({ name }, kind) => `${counts[kind]} ${name}`).join(" and ")
        + ` addresses in ${folder}/`;
}

/**
 * @brief Versions a staged site: index.html and the file addresses written in js/ and css/.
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
    const modules = listFiles(siteDir, "js", ".js");
    const sheets = listFiles(siteDir, "css", ".css");

    const inScripts = versionAddresses(siteDir, modules, ADDRESSES_IN_JS, query);
    const inSheets = versionAddresses(siteDir, sheets, ADDRESSES_IN_CSS, query);

    const index = path.join(siteDir, "index.html");
    const page = versionPage(fs.readFileSync(index, "utf-8"), query, modules);
    fs.writeFileSync(index, page);
    console.log(`Version ${version}: ${modules.length} modules mapped, `
        + `${inScripts}, ${inSheets}.`);
}

const isMainModule = process.argv[1]
    && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMainModule) {
    const [siteDir, version] = process.argv.slice(2);
    if (!siteDir) throw new Error("usage: version-assets.js <site directory> <version>");
    versionSite(siteDir, version);
}
