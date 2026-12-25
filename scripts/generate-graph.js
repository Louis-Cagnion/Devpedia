#!/usr/bin/env node
/**
 * @brief Generates the data of the knowledge graph (links between chapters) into structure/:
 * graph.json (chapters, linked pairs, positions) and one graph-desc-<lang>.json per language.
 * Run with: node scripts/generate-graph.js (requires the d3-force dev dependency).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY }
    from "d3-force";
import { resolveLegacyCategory } from "../js/legacy-category-redirects.js";
import { splitFrontmatter } from "../js/frontmatter.js";
import { buildStruct, validateInternalLinks, INTERNAL_LINK_PATTERN }
    from "./generate-struct.js";

const ROOT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const TRANSLATIONS = ["en", "es", "br"];
const MAX_DESCRIPTION_LENGTH = 160;

/* Layout tuning: category centres sit on a circle, links across categories pull weakly. */
const LAYOUT = {
    categoryRadius: 600,
    categoryStrength: 0.15,
    sameCategoryLinkStrength: 0.1,
    crossCategoryLinkStrength: 0.005,
    charge: -30,
    collisionRadius: 8,
    ticks: 300,
};

/* Same code delimiters as js/parser.js, which does not export them: backticks only. */
const PARSER_FENCE = /^```/;
const PARSER_ESCAPE = /\\[\\`*_{}[\]()#+\-.!>|]/g;
const PARSER_CODE_SPAN = /(`{1,2})[\s\S]+?\1/g;

const FENCED_BLOCK = /^[ \t]*(`{3,}|~{3,}).*\n[\s\S]*?^[ \t]*\1[`~]*[ \t]*$/gm;
/* Headings and horizontal rules: they end a paragraph without needing a blank line. */
const STANDALONE_LINE = /^ {0,3}(#{1,6}(\s.*)?|([-*_])([ \t]*\3){2,}[ \t]*)$/gm;
/* First line of a quote, table, list, image, HTML block or indented code. */
const NON_PARAGRAPH_START = /^(\s*(>|\||[-*+]\s|\d+[.)]\s|!\[|<)| {4}|\t)/;

/**
 * @brief Lists every chapter of a content directory, home, category and subject pages
 * excluded, in struct.json order.
 *
 * @param {{categories: Array}} struct
 *
 * @returns {Array<{c: string, s: string|null, p: string, file: string}>} `file` is relative
 *   to the content directory
 */
function listChapters(struct) {
    const [, ...categories] = struct.categories;
    return categories.flatMap(category => {
        const groups = category.subjects ?? [{ id: null, chapters: category.chapters }];
        return groups.flatMap(group => group.chapters.map(chapter => ({
            c: category.id,
            s: group.id,
            p: chapter.id,
            file: path.join(category.folder, group.folder ?? "", `${chapter.id}.md`),
        })));
    });
}

/**
 * @brief Formats a chapter's unique id.
 *
 * @param {string} c
 * @param {string|null} s
 * @param {string} p
 *
 * @returns {string}
 */
const chapterKey = (c, s, p) => `${c}/${s ?? ""}/${p}`;

/**
 * @brief Removes the code blocks and code spans of a markdown text, as the site reads them:
 * a link written there is shown, not followed.
 *
 * @param {string} markdown
 *
 * @returns {string}
 */
function stripCode(markdown) {
    let inFence = false;
    return markdown.split("\n").map(line => {
        if (PARSER_FENCE.test(line)) {
            inFence = !inFence;
            return "";
        }
        if (inFence) return "";
        /* Escapes go first, so that an escaped backtick opens no span. */
        return line.replace(PARSER_ESCAPE, " ").replace(PARSER_CODE_SPAN, " ");
    }).join("\n");
}

/**
 * @brief Collects the pairs of chapters linked by at least one citation.
 *
 * @param {string} contentDir
 * @param {Array<{c: string, s: string|null, p: string, file: string}>} chapters
 *
 * @returns {Array<[number, number, number]>} sorted [i, j, sense], i < j, sense 2 if mutual
 */
function collectEdges(contentDir, chapters) {
    const indices = new Map(chapters.map(({ c, s, p }, i) => [chapterKey(c, s, p), i]));
    const citations = chapters.map(({ file }, source) => {
        const text = fs.readFileSync(path.join(contentDir, file), "utf-8");
        const targets = new Set();
        const links = stripCode(text).matchAll(INTERNAL_LINK_PATTERN);
        for (const [, categoryId, subjectId, pageId] of links) {
            /* Without `p`, the link targets a category page. */
            if (pageId === undefined) continue;
            const resolved = resolveLegacyCategory({
                categoryId,
                subjectId: subjectId ?? null,
                pageId,
            });
            const key = chapterKey(resolved.categoryId, resolved.subjectId, resolved.pageId);
            const target = indices.get(key);
            if (target !== undefined && target !== source) targets.add(target);
        }
        return targets;
    });

    const edges = [];
    citations.forEach((targets, source) => {
        for (const target of targets) {
            const isMutual = citations[target].has(source);
            /* A mutual pair is only recorded from its lower index. */
            if (isMutual && target < source) continue;
            edges.push([Math.min(source, target), Math.max(source, target), isMutual ? 2 : 1]);
        }
    });
    return edges.sort(([a, b], [c, d]) => a - c || b - d);
}

/**
 * @brief Computes a deterministic force layout, chapters gathered by category.
 *
 * @param {Array<{c: string}>} chapters
 * @param {Array<[number, number, number]>} edges
 *
 * @returns {Array<{x: number, y: number}>} one position per chapter, 1 decimal
 */
function computePositions(chapters, edges) {
    const categoryIds = [...new Set(chapters.map(chapter => chapter.c))];
    const centres = new Map(categoryIds.map((id, i) => {
        const angle = 2 * Math.PI * i / categoryIds.length;
        return [id, {
            x: LAYOUT.categoryRadius * Math.cos(angle),
            y: LAYOUT.categoryRadius * Math.sin(angle),
        }];
    }));
    const bodies = chapters.map(({ c }) => ({ c }));
    const links = edges.map(([source, target]) => ({ source, target }));
    const linkStrength = ({ source, target }) => source.c === target.c
        ? LAYOUT.sameCategoryLinkStrength
        : LAYOUT.crossCategoryLinkStrength;

    forceSimulation(bodies)
        .force("link", forceLink(links).strength(linkStrength))
        .force("charge", forceManyBody().strength(LAYOUT.charge))
        .force("collide", forceCollide(LAYOUT.collisionRadius))
        .force("x", forceX(body => centres.get(body.c).x).strength(LAYOUT.categoryStrength))
        .force("y", forceY(body => centres.get(body.c).y).strength(LAYOUT.categoryStrength))
        .stop()
        .tick(LAYOUT.ticks);

    const round = value => Math.round(value * 10) / 10;
    return bodies.map(({ x, y }) => ({ x: round(x), y: round(y) }));
}

/**
 * @brief Builds the graph of a validated struct.
 *
 * @param {string} contentDir
 * @param {{categories: Array}} struct
 *
 * @returns {{nodes: Array, edges: Array}}
 *
 * @throws {Error} listing every broken internal link, if any
 */
function graphFromStruct(contentDir, struct) {
    validateInternalLinks(contentDir, struct);
    const chapters = listChapters(struct);
    const edges = collectEdges(contentDir, chapters);
    const positions = computePositions(chapters, edges);
    const nodes = chapters.map(({ c, s, p }, i) => ({ c, s, p, ...positions[i] }));
    return { nodes, edges };
}

/**
 * @brief Builds the chapter graph of a content directory.
 *
 * @param {string} contentDir
 *
 * @returns {{nodes: Array, edges: Array}}
 *
 * @throws {Error} listing every broken internal link, if any
 */
export function buildGraph(contentDir) {
    return graphFromStruct(contentDir, buildStruct(contentDir));
}

/**
 * @brief Extracts the first prose paragraph of a markdown body.
 *
 * @param {string} body with LF line endings
 *
 * @returns {string} empty if there is none
 */
function firstParagraph(body) {
    const blocks = body
        .replace(FENCED_BLOCK, "")
        .replace(STANDALONE_LINE, "")
        .split(/\n\s*\n/)
        .map(block => block.replace(/^\n+/, ""));
    const block = blocks.find(text => text.trim() && !NON_PARAGRAPH_START.test(text));
    if (block === undefined) return "";
    const lines = block.split("\n");
    const end = lines.findIndex(line => NON_PARAGRAPH_START.test(line) && !/^\s/.test(line));
    return lines.slice(0, end === -1 ? lines.length : end).join("\n");
}

/**
 * @brief Removes the inline markup of a markdown paragraph, keeping the text of links and the
 * content of code spans untouched.
 *
 * @param {string} markdown
 *
 * @returns {string} on a single line
 */
function stripMarkdown(markdown) {
    const codeSpans = [];
    /* Code spans are set aside first, so that their `_`, `*` or `<` survive. */
    const text = markdown
        .replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, (_, fence, code) =>
            `\0${codeSpans.push(code.trim()) - 1}\0`)
        .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
        .replace(/\[((?:[^[\]]|\[[^\]]*\])*)\]\((?:[^()]|\([^()]*\))*\)/g, "$1")
        .replace(/<\/?[a-zA-Z][^>]*>/g, "")
        .replace(/(\*\*|__|~~)(?=\S)([\s\S]*?\S)\1/g, "$2")
        .replace(/(?<![\\*\p{L}\p{N}])\*(?=\S)([\s\S]*?[^\s\\])\*/gu, "$1")
        .replace(/(?<![\\\p{L}\p{N}])_(?=\S)([\s\S]*?[^\s\\])_(?![\p{L}\p{N}])/gu, "$1")
        .replace(/\\([\\`*_{}[\]()#+\-.!|<>~])/g, "$1");
    return text
        .replace(/\0(\d+)\0/g, (_, i) => codeSpans[i])
        .replace(/\s+/g, " ")
        .trim();
}

/**
 * @brief Cuts a text at a whole word so that it fits a description, "…" included.
 *
 * @param {string} text single-spaced
 *
 * @returns {string}
 */
function truncate(text) {
    if (text.length <= MAX_DESCRIPTION_LENGTH) return text;
    return `${text.slice(0, text.lastIndexOf(" ", MAX_DESCRIPTION_LENGTH - 1))}…`;
}

/**
 * @brief Reads the description of each chapter in one language.
 *
 * @param {Array<{c: string, s: string|null, p: string, file: string}>} chapters
 * @param {string} contentDir
 *
 * @returns {Object<string, string>} description per chapter id
 *
 * @throws {Error} naming the file if it is missing or has no paragraph
 */
function describeChapters(chapters, contentDir) {
    return Object.fromEntries(chapters.map(({ c, s, p, file }) => {
        const filePath = path.join(contentDir, file);
        if (!fs.existsSync(filePath))
            throw new Error(`Fichier de chapitre introuvable : ${filePath}`);
        const raw = fs.readFileSync(filePath, "utf-8").replace(/\r\n?/g, "\n");
        const description = stripMarkdown(firstParagraph(splitFrontmatter(raw).body));
        if (!description)
            throw new Error(`Aucun paragraphe à citer en description dans ${filePath}`);
        return [chapterKey(c, s, p), truncate(description)];
    }));
}

/**
 * @brief Builds the chapter descriptions of one language.
 *
 * @param {string} frContentDir
 * @param {string} langContentDir
 *
 * @returns {Object<string, string>} description per chapter id
 *
 * @throws {Error} naming the file if it is missing or has no paragraph
 */
export function buildDescriptions(frContentDir, langContentDir) {
    return describeChapters(listChapters(buildStruct(frContentDir)), langContentDir);
}

/**
 * @brief Writes graph.json and the four graph-desc-<lang>.json, once all of them are built.
 *
 * @param {{rootDir: string, outDir: string}} dirs `rootDir` holds content/ and
 *   content-<lang>/, `outDir` exists
 *
 * @returns {{nodes: Array, edges: Array}} the written graph
 *
 * @throws {Error} on a broken link or an unusable chapter file
 */
export function generateGraphFiles({ rootDir, outDir }) {
    const contentDir = path.join(rootDir, "content");
    const struct = buildStruct(contentDir);
    const graph = graphFromStruct(contentDir, struct);
    const chapters = listChapters(struct);
    const files = {
        "graph.json": graph,
        "graph-desc-fr.json": describeChapters(chapters, contentDir),
    };
    for (const lang of TRANSLATIONS) {
        const langDir = path.join(rootDir, `content-${lang}`);
        files[`graph-desc-${lang}.json`] = describeChapters(chapters, langDir);
    }
    for (const [name, data] of Object.entries(files))
        fs.writeFileSync(path.join(outDir, name), `${JSON.stringify(data)}\n`, "utf-8");
    return graph;
}

const isMainModule = process.argv[1]
    && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMainModule) {
    const { nodes, edges } = generateGraphFiles({
        rootDir: ROOT_DIR,
        outDir: path.join(ROOT_DIR, "structure"),
    });
    console.log(`Graphe généré dans structure/ : ${nodes.length} chapitres, `
        + `${edges.length} relations.`);
}
