/*
 * Anchors: the id each heading receives, the links of the page outline, and every anchor the
 * content links to. The expected ids are those of the interface before its redesign: an
 * address with a fragment must keep naming the same heading. Heading levels and classes are
 * not checked.
 * Run with: node --test tests/anchors.test.js
 */
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";

import { parseAppendText, parseMdContent } from "../js/parser.js";
import { parseNavParams } from "../js/nav-url.js";
import { resolveLegacyCategory } from "../js/legacy-category-redirects.js";
import { getContentDir } from "../js/utils.js";
import { LANGUAGES, listPages, readStruct, readText, startSite } from "./site-harness.js";

/* One heading per rule of the ids, with the id it must receive. Code is read as the HTML
   shown: "&" gives "amp" and "<" gives "lt". */
const HEADINGS = [
    ["# Les pointeurs : l'adresse d'une variable", "les-pointeurs-l-adresse-d-une-variable"],
    ["## Qu'est-ce qu'un pointeur ?", "qu-est-ce-qu-un-pointeur"],
    ["## L'opérateur `&`", "l-operateur-amp"],
    ["### `#include <...>` ou `#include \"...\"`", "include-lt-gt-ou-include"],
    ["## Le [lien](/?c=tests&p=tdd) **gras**", "le-lien-gras"],
    ["## Les pièges", "les-pieges"],
    ["### Les pièges", "les-pieges-2"],
    ["## Les pièges", "les-pieges-3"],
    ["## La loi de p^k", "la-loi-de-pk"],
    ["## ???", "section"],
    ["## Ω", "section-2"],
    ["##### Niveau le plus bas", "niveau-le-plus-bas"],
];

/* Fragments the content already linked to that named no heading before the redesign, mostly a
   slug written from the raw title: no "amp" or "lt" from its code, "dun" for "d'un". */
const DEAD_FRAGMENTS = new Set([
    "1-le-preprocesseur",
    "a-indexacao-combinada-vvtvn-e-a-costura-uv",
    "avaliacao-em-curto-circuito-de",
    "combined-vvtvn-indexing-and-uv-seams",
    "deballage-unpacking",
    "el-control-de-tareas-jobs-ctrl-z-fg-bg",
    "el-here-document-delim-redirigir-un-bloque-de-texto-sin-archivo",
    "evaluacion-en-cortocircuito-de",
    "evaluation-en-court-circuit-de",
    "here-documents-delim-redirecting-a-block-of-text-with-no-file",
    "htmlspecialchars-se-proteger-des-failles-xss",
    "job-control-ctrl-z-fg-bg",
    "la-indexacion-combinada-vvtvn-y-la-costura-uv",
    "la-transposee-echanger-lignes-et-colonnes",
    "le-controle-de-taches-jobs-ctrl-z-fg-bg",
    "le-here-document-delim-rediriger-un-bloc-de-texte-sans-fichier",
    "les-limites-honnêtes",
    "lindexation-combinee-vvtvn-et-la-couture-uv",
    "mesurer-la-qualite-dun-modele",
    "o-controle-de-tarefas-jobs-ctrl-z-fg-bg",
    "o-here-document-delim-redirecionar-um-bloco-de-texto-sem-arquivo",
    "piege-les-entrees-non-mises-a-lechelle-faussent-la-marge",
    "portafolio-de-trayectorias-independientes-la-ley-de-p-k",
    "portfolio-de-trajectoires-independantes-la-loi-de-p-k",
    "portfolio-de-trajetorias-independentes-a-lei-de-p-k",
    "portfolios-of-independent-trajectories-the-p-k-law",
    "short-circuit-evaluation-of",
    "une-requete-une-methode-une-adresse-parfois-des-donnees",
    "what-its-for-and-what-it-isnt",
]);

/**
 * @brief Lists the anchor links of one language's pages that name no heading of their target.
 *
 * @param {Document} document
 * @param {string} lang "" for French
 *
 * @returns {{links: number, dead: Array<{source: string, fragment: string}>}}
 */
function deadAnchorLinks(document, lang) {
    const pages = listPages(readStruct(lang));
    const fileOf = new Map(pages.map(page =>
        [`${page.categoryId}/${page.subjectId}/${page.pageId}`, page.file]));
    const rendered = new Map();
    const render = file => {
        if (!rendered.has(file)) {
            const element = document.createElement("div");
            const text = parseMdContent(readText(`${getContentDir(lang)}/${file}`));
            parseAppendText(element, "page", text);
            rendered.set(file, element);
        }
        return rendered.get(file);
    };
    const report = { links: 0, dead: [] };
    for (const source of [...pages.map(page => page.file), "acceuil.md"]) {
        for (const link of render(source).querySelectorAll("a[href*='#']")) {
            const href = link.getAttribute("href");
            if (/^https?:/.test(href)) continue;
            const [address, fragment] = href.split("#");
            let target = source;
            if (address) {
                const asked = parseNavParams(new URL(address, "http://localhost/").href);
                const page = resolveLegacyCategory(asked);
                const subjectId = page.pageId === page.categoryId ? null : page.subjectId;
                target = fileOf.get(`${page.categoryId}/${subjectId}/${page.pageId}`);
                // A link to a page that does not exist is for links.test.js.
                if (!target) continue;
            }
            report.links++;
            const ids = [...render(target).querySelectorAll("[id]")].map(node => node.id);
            if (!ids.includes(fragment)) report.dead.push({ source, fragment });
        }
    }
    return report;
}

describe("anchors", () => {
    let site;

    before(async () => {
        const lines = [...HEADINGS.map(([line]) => line), "```", "## code", "```"];
        const sample = lines.join("\n\n");
        site = await startSite({ readMarkdown: () => sample });
    });

    test("headings keep their ids, and the page outline links to them", async () => {
        await site.openUrl("?c=tests&p=tdd");
        const ids = [...site.document.querySelectorAll(".pageBody [id]")].map(node => node.id);
        assert.deepEqual(ids, HEADINGS.map(([, id]) => id));

        const outline = site.document.querySelector(".rightSidebar .pageOutlineList");
        const targets = [...outline.querySelectorAll("a")]
            .map(link => link.getAttribute("href"));
        // The page title is not part of the outline.
        assert.deepEqual(targets, HEADINGS.slice(1).map(([, id]) => `#${id}`));
    });

    for (const lang of LANGUAGES) {
        test(`every anchor linked from a page exists (${lang || "fr"})`, () => {
            const { links, dead } = deadAnchorLinks(site.document, lang);

            assert.ok(links > 0, "no anchor link was found: the check reads nothing");
            assert.deepEqual(dead.filter(link => !DEAD_FRAGMENTS.has(link.fragment)), []);
        });
    }
});
