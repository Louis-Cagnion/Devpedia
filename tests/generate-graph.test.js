/*
 * Tests of scripts/generate-graph.js, on a small made-up content tree and on the repository's
 * own content. Run with: node --test tests/*.test.js
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";

import * as parser from "../js/parser.js";
import { buildStruct } from "../scripts/generate-struct.js";
import {
    buildDescriptions,
    buildGraph,
    generateGraphFiles,
} from "../scripts/generate-graph.js";

const ROOT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const LANGUAGES = ["fr", "en", "es", "br"];
const OUTPUT_FILES = ["graph.json", ...LANGUAGES.map(lang => `graph-desc-${lang}.json`)];
const MAX_DESCRIPTION_LENGTH = 160;

const QUALITY = "Qualité, performance et outils";
const QUALITY_ID = "qualite-performance-et-outils";

/* In struct.json order, which follows `order` and not the alphabet (see FIXTURE_FILES). */
const EXPECTED_NODES = [
    [QUALITY_ID, "git", "branches"],
    [QUALITY_ID, "git", "boucles"],
    [QUALITY_ID, "scripts", "boucles"],
    ["reseau", null, "sockets"],
    ["reseau", null, "adresses"],
    ["reseau", null, "isole"],
];
const EXPECTED_EDGES = [
    [0, 1, 2],
    [1, 4, 1],
    [2, 3, 1],
    [3, 4, 1],
];
const EXPECTED_KEYS = EXPECTED_NODES.map(([c, s, p]) => `${c}/${s ?? ""}/${p}`).sort();

const LONG_PARAGRAPH = "alpha beta gamma delta ".repeat(20).trim();

/**
 * @brief Formats one fabricated markdown file.
 *
 * @param {string} title
 * @param {string} body
 * @param {number} [order]
 *
 * @returns {string}
 */
function page(title, body, order) {
    const frontmatter = order === undefined ? "" : `---\norder: ${order}\n---\n\n`;
    return `${frontmatter}# ${title}\n\n${body}\n`;
}

const qualityLink = (subject, chapter) => `/?c=${QUALITY_ID}&s=${subject}&p=${chapter}`;

const FIXTURE_FILES = {
    "acceuil.md": page("Accueil", "Voir [les sockets](/?c=reseau&p=sockets)."),
    "Réseau/description.md": page(
        "Réseau",
        "Voir [les sockets](/?c=reseau&p=sockets) et [l'isolé](/?c=reseau&p=isole).",
        2,
    ),
    "Réseau/sockets.md": page(
        "Les sockets",
        "Une **socket** est un `point` de [connexion](/?c=reseau&p=adresses) entre *deux* "
            + "programmes.\n\n"
            + "Encore [les adresses](/?c=reseau&p=adresses), "
            + `[les boucles](${qualityLink("scripts", "boucles")}), `
            + "[la catégorie](/?c=reseau) et [la même](/?c=reseau&p=reseau).",
        1,
    ),
    /* Legacy address: `?c=git` is now a subject of the quality category. */
    "Réseau/adresses.md": page(
        "Les adresses",
        `${LONG_PARAGRAPH}\n\nVoir [les boucles](/?c=git&p=boucles).`,
        2,
    ),
    "Réseau/isole.md": page(
        "Isolé",
        "Texte court.\n\n[Moi](/?c=reseau&p=isole), [la catégorie](/?c=reseau), "
            + `[le sujet](${qualityLink("git", "git")}).`,
        3,
    ),
    [`${QUALITY}/description.md`]: page(QUALITY, "Présentation.", 1),
    [`${QUALITY}/Git/git.md`]: page(
        "Git",
        `Voir [les branches](${qualityLink("git", "branches")}).`,
        1,
    ),
    [`${QUALITY}/Git/branches.md`]: page(
        "Les branches",
        "Une branche.\n\n"
            + `[Les boucles](${qualityLink("git", "boucles")}), `
            + `[moi](${qualityLink("git", "branches")}), `
            + `[les scripts](${qualityLink("scripts", "scripts")}).`,
        1,
    ),
    [`${QUALITY}/Git/boucles.md`]: page(
        "Les boucles de Git",
        "Une boucle.\n\n[Les branches](/?c=git&p=branches).",
        2,
    ),
    [`${QUALITY}/Scripts/scripts.md`]: page("Scripts", "Présentation.", 2),
    [`${QUALITY}/Scripts/boucles.md`]: page("Les boucles de script", "Une autre boucle."),
};

/**
 * @brief Builds the translated twin of the fabricated tree. Every title differs from the
 * French one, main files of subjects included, so titles cannot reveal the structure.
 *
 * @param {string} lang
 *
 * @returns {Object<string, string>}
 */
function translatedFiles(lang) {
    return Object.fromEntries(Object.keys(FIXTURE_FILES).map(relativePath => [
        relativePath,
        page(`Title ${lang}`, `Paragraph ${lang} of **${relativePath}**.`),
    ]));
}

/**
 * @brief Writes files under a directory, creating their folders.
 *
 * @param {string} dir
 * @param {Object<string, string>} files relative path to content
 */
function writeTree(dir, files) {
    for (const [relativePath, text] of Object.entries(files)) {
        const filePath = path.join(dir, relativePath);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, text, "utf-8");
    }
}

const makeTempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), "devpedia-graph-"));
const removeDir = dir => fs.rmSync(dir, { recursive: true, force: true });
const nodeTuples = graph => graph.nodes.map(({ c, s, p }) => [c, s, p]);

describe("code delimiters", () => {
    test("the scripts read them from js/parser.js, without a copy of their own", () => {
        const source = ["generate-graph", "generate-struct"]
            .map(name => new URL(`../scripts/${name}.js`, import.meta.url))
            .map(url => fs.readFileSync(url, "utf-8"))
            .join("\n");
        for (const name of ["codeFenceRegex", "inlineLiteralRegex"]) {
            assert.ok(parser[name] instanceof RegExp, `js/parser.js exports ${name}`);
            assert.match(source, new RegExp(`\\b${name}\\b`), `the script uses ${name}`);
        }
        assert.doesNotMatch(source, /const PARSER_/);
    });
});

describe("generate-graph on a fabricated content tree", () => {
    let rootDir;
    let contentDir;

    before(() => {
        rootDir = makeTempDir();
        contentDir = path.join(rootDir, "content");
        writeTree(contentDir, FIXTURE_FILES);
        for (const lang of LANGUAGES.slice(1))
            writeTree(path.join(rootDir, `content-${lang}`), translatedFiles(lang));
    });

    after(() => removeDir(rootDir));

    test("nodes are the chapters only, in struct.json order, with positions", async () => {
        const graph = await buildGraph(contentDir);

        assert.deepEqual(Object.keys(graph).sort(), ["edges", "nodes"]);
        assert.deepEqual(nodeTuples(graph), EXPECTED_NODES);
        for (const node of graph.nodes) {
            assert.deepEqual(Object.keys(node).sort(), ["c", "p", "s", "x", "y"]);
            assert.ok(Number.isFinite(node.x) && Number.isFinite(node.y));
        }
    });

    /* Also covers legacy addresses, self links, category and subject page links, repeated
       links and the isolated chapter (index 5, absent from every edge). */
    test("edges are deduplicated, sorted, with sense 2 for mutual citations", async () => {
        const graph = await buildGraph(contentDir);

        assert.deepEqual(graph.edges, EXPECTED_EDGES);
    });

    test("a code span ending with a backslash does not hide the link after it", async (t) => {
        const codeDir = makeTempDir();
        t.after(() => removeDir(codeDir));
        writeTree(codeDir, {
            ...FIXTURE_FILES,
            "Réseau/isole.md": page(
                "Isolé",
                "Après `\\`, voir [les sockets](/?c=reseau&p=sockets) et `ls`.",
                3,
            ),
        });

        const graph = await buildGraph(codeDir);

        assert.ok(graph.edges.some(([from, to]) => from === 3 && to === 5));
    });

    test("a link written in a code block or a code span makes no edge", async (t) => {
        const codeDir = makeTempDir();
        t.after(() => removeDir(codeDir));
        const body = [
            "```md",
            "[Sockets](/?c=reseau&p=sockets)",
            "```",
            "````",
            "/?c=reseau&p=sockets",
            "````",
            "Écrire `[Sockets](/?c=reseau&p=sockets)` ou ``/?c=reseau&p=sockets``.",
            `Un \\\` isolé, [les boucles](${qualityLink("git", "boucles")}) \\\` compte.`,
            "Et [`les adresses`](/?c=reseau&p=adresses) aussi.",
        ].join("\n");
        writeTree(codeDir, { ...FIXTURE_FILES, "Réseau/isole.md": page("Isolé", body, 3) });

        const graph = await buildGraph(codeDir);

        const expected = [...EXPECTED_EDGES, [1, 5, 1], [4, 5, 1]]
            .sort(([a, b], [c, d]) => a - c || b - d);
        assert.deepEqual(graph.edges, expected);
    });

    test("a broken link throws an error naming the file and the link", async (t) => {
        const brokenDir = makeTempDir();
        t.after(() => removeDir(brokenDir));
        writeTree(brokenDir, {
            ...FIXTURE_FILES,
            "Réseau/isole.md": page("Isolé", "[Rien](/?c=reseau&p=absent).", 3),
        });

        await assert.rejects(
            async () => buildGraph(brokenDir),
            error => {
                assert.ok(error instanceof Error);
                const brokenFile = path.join("Réseau", "isole.md");
                assert.ok(error.message.includes(brokenFile), error.message);
                assert.ok(error.message.includes("/?c=reseau&p=absent"), error.message);
                return true;
            },
        );
    });

    test("descriptions are the first paragraph without Markdown markup", async () => {
        const descriptions = await buildDescriptions(contentDir, contentDir);

        assert.deepEqual(Object.keys(descriptions).sort(), EXPECTED_KEYS);
        assert.equal(
            descriptions["reseau//sockets"],
            "Une socket est un point de connexion entre deux programmes.",
        );
        assert.equal(descriptions["reseau//isole"], "Texte court.");
    });

    test("a long description is cut at a whole word, within 160 characters", async () => {
        const descriptions = await buildDescriptions(contentDir, contentDir);
        const description = descriptions["reseau//adresses"];

        assert.ok(description.length <= MAX_DESCRIPTION_LENGTH, `${description.length}`);
        assert.ok(description.length > 140, `cut far too short: ${description.length}`);
        assert.ok(description.endsWith("…"), description);
        const kept = description.slice(0, -1).trimEnd();
        assert.ok(LONG_PARAGRAPH.startsWith(`${kept} `), `not cut at a whole word: ${kept}`);
    });

    test("translated descriptions follow the French structure", async () => {
        const descriptions = await buildDescriptions(
            contentDir,
            path.join(rootDir, "content-en"),
        );

        assert.deepEqual(Object.keys(descriptions).sort(), EXPECTED_KEYS);
        assert.equal(
            descriptions[`${QUALITY_ID}/scripts/boucles`],
            `Paragraph en of ${QUALITY}/Scripts/boucles.md.`,
        );
    });

    test("generateGraphFiles writes five files, identical between two runs", async (t) => {
        const outDirs = [makeTempDir(), makeTempDir()];
        t.after(() => outDirs.forEach(removeDir));
        for (const outDir of outDirs)
            await generateGraphFiles({ rootDir, outDir });

        const [first, second] = outDirs;
        assert.deepEqual(fs.readdirSync(first).sort(), [...OUTPUT_FILES].sort());
        for (const name of OUTPUT_FILES) {
            const bytes = fs.readFileSync(path.join(first, name));
            assert.ok(bytes.equals(fs.readFileSync(path.join(second, name))), name);
        }

        const read = name => JSON.parse(fs.readFileSync(path.join(first, name), "utf-8"));
        assert.deepEqual(nodeTuples(read("graph.json")), EXPECTED_NODES);
        assert.deepEqual(read("graph.json").edges, EXPECTED_EDGES);
        for (const lang of LANGUAGES) {
            const descriptions = read(`graph-desc-${lang}.json`);
            assert.deepEqual(Object.keys(descriptions).sort(), EXPECTED_KEYS, lang);
            const expected = lang === "fr" ? "Texte court." : `Paragraph ${lang} of `
                + "Réseau/isole.md.";
            assert.equal(descriptions["reseau//isole"], expected);
        }
    });
});

describe("generate-graph on the repository content", () => {
    /* Measured on 28/12/2026: measure again when content/ changes. */
    test("graph matches the reference values", async () => {
        const { nodes, edges } = await buildGraph(path.join(ROOT_DIR, "content"));
        const ids = nodes.map(({ c, s, p }) => `${c}/${s ?? ""}/${p}`);
        const degrees = new Array(nodes.length).fill(0);
        for (const [i, j] of edges) {
            degrees[i] += 1;
            degrees[j] += 1;
        }
        const subjects = nodes.filter(node => node.s !== null).map(({ c, s }) => `${c}/${s}`);

        assert.equal(new Set(nodes.map(node => node.c)).size, 12, "categories");
        /* struct.json lists 58 subjects; langages/xml has no chapter, hence no node. */
        const { categories } = buildStruct(path.join(ROOT_DIR, "content"));
        assert.equal(categories.flatMap(category => category.subjects ?? []).length, 58);
        assert.equal(new Set(subjects).size, 57, "subjects with chapters");
        assert.equal(nodes.length, 557, "chapters");
        assert.equal(new Set(ids).size, 557, "distinct chapter ids");
        assert.equal(edges.length, 2498, "linked pairs");
        assert.equal(edges.filter(([, , sense]) => sense === 2).length, 245, "mutual pairs");
        assert.equal(
            edges.filter(([i, j]) => nodes[i].c !== nodes[j].c).length,
            1045,
            "pairs across categories",
        );
        assert.equal(degrees.filter(degree => degree === 0).length, 7, "isolated chapters");
        assert.equal(Math.max(...degrees), 57, "most neighbours");
        assert.equal(
            degrees[ids.indexOf("infrastructure-devops/infrastructure/api-et-http")],
            49,
        );
    });

    test("files in structure/ are up to date with the content", async (t) => {
        const outDir = makeTempDir();
        t.after(() => removeDir(outDir));
        await generateGraphFiles({ rootDir: ROOT_DIR, outDir });

        for (const name of OUTPUT_FILES) {
            const committed = path.join(ROOT_DIR, "structure", name);
            assert.ok(fs.existsSync(committed), `structure/${name} is missing`);
            assert.ok(
                fs.readFileSync(committed).equals(fs.readFileSync(path.join(outDir, name))),
                `structure/${name} is stale: run node scripts/generate-graph.js`,
            );
        }
    });
});
