/*
 * Data of the knowledge graph: loading of structure/graph.json and pure queries on it.
 * Nothing runs at import, so that Node can test this module.
 */

import { fetchError, fileName, graphError } from "./graph-errors.js";

const GRAPH_PATH = "./structure/graph.json";
const TIMEOUT_MS = 20000;

let graphPromise = null;

/**
 * @brief The error of a graph.json that does not download or has not the expected shape.
 *
 * @param {string} key of ui-strings.json
 * @param {string} message for the console
 * @param {object} [params] see graphError()
 *
 * @returns {Error}
 */
function invalidGraph(key, message, params) {
    const file = fileName(GRAPH_PATH);
    return graphError(`${GRAPH_PATH} : ${message}`, { key, file, params });
}

/**
 * @brief Throws on the first node or edge that does not match the shape of graph.json.
 *
 * @param {any} graph parsed graph.json
 */
function validateGraph(graph) {
    if (!Array.isArray(graph?.nodes) || !graph.nodes.length || !Array.isArray(graph.edges))
        throw invalidGraph("graphErrorShape", "« nodes » (non vide) ou « edges » manque");
    graph.nodes.forEach((node, i) => {
        const named = typeof node?.c === "string" && typeof node.p === "string";
        if (!named || !Number.isFinite(node.x) || !Number.isFinite(node.y)) {
            const params = { index: i, value: JSON.stringify(node) };
            const message = `nœud ${i} invalide (${params.value})`;
            throw invalidGraph("graphErrorNode", message, params);
        }
    });
    const isIndex = i => Number.isInteger(i) && i >= 0 && i < graph.nodes.length;
    graph.edges.forEach((edge, k) => {
        if (!isIndex(edge?.[0]) || !isIndex(edge[1]) || edge[0] === edge[1]) {
            const params = { index: k, value: JSON.stringify(edge) };
            const message = `relation ${k} invalide (${params.value})`;
            throw invalidGraph("graphErrorEdge", message, params);
        }
    });
}

/**
 * @brief Downloads and validates graph.json.
 *
 * @returns {Promise<{nodes: object[], edges: number[][]}>}
 */
async function fetchGraph() {
    let graph;
    try {
        const response = await fetch(GRAPH_PATH, {
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (!response.ok)
            throw invalidGraph("graphErrorHttp", `HTTP ${response.status}`, {
                status: response.status,
            });
        graph = await response.json();
    } catch (error) {
        throw fetchError(GRAPH_PATH, error, TIMEOUT_MS / 1000);
    }
    validateGraph(graph);
    return graph;
}

/**
 * @brief The graph of the site, downloaded once. A failure is forgotten, so that the next
 * call tries again.
 *
 * @returns {Promise<{nodes: object[], edges: number[][]}>} the same object for every caller
 */
export function loadGraph() {
    graphPromise ??= fetchGraph().catch(error => {
        graphPromise = null;
        throw error;
    });
    return graphPromise;
}

/**
 * @brief Identifier of a chapter, also its key in the description files.
 *
 * @param {{c: string, s: ?string, p: string}} node a node of graph.json
 *
 * @returns {string} "category/subject/page", "category//page" without a subject
 */
export function chapterKey({ c, s, p }) {
    return `${c}/${s ?? ""}/${p}`;
}

/**
 * @brief Chapters one link and, at depth 2, two links away from a chapter, whatever the
 * direction of the links.
 *
 * neighbors(graph, "web/http/c", 1) -> { first: [0, 4], second: [] }
 *
 * @param {{nodes: object[], edges: number[][]}} graph shape of graph.json
 * @param {string} id "category/subject/page", "category//page" without a subject
 * @param {1|2} depth
 *
 * @returns {{first: number[], second: number[]}} sorted node indices, without the chapter;
 * "second" has none of "first"
 */
export function neighbors(graph, id, depth) {
    if (depth !== 1 && depth !== 2)
        throw graphError(`graphe : profondeur ${depth} refusée (1 ou 2)`, {
            key: "graphErrorDepth",
            params: { depth },
        });
    const center = graph.nodes.findIndex(node => chapterKey(node) === id);
    if (center < 0)
        throw graphError(`graphe : chapitre inconnu « ${id} »`, {
            key: "graphErrorUnknownChapter",
            params: { id },
        });
    const adjacency = graph.nodes.map(() => []);
    for (const [a, b] of graph.edges) {
        adjacency[a].push(b);
        adjacency[b].push(a);
    }
    const seen = new Set([center]);
    const unseen = indices => {
        const found = [...new Set(indices)].filter(i => !seen.has(i)).sort((a, b) => a - b);
        found.forEach(i => seen.add(i));
        return found;
    };
    const first = unseen(adjacency[center]);
    const second = depth === 2 ? unseen(first.flatMap(i => adjacency[i])) : [];
    return { first, second };
}

/**
 * @brief Restricts the graph to some categories and to the relations between their chapters.
 *
 * @param {{nodes: object[], edges: number[][]}} graph shape of graph.json
 * @param {string[]} categories category identifiers
 *
 * @returns {{nodes: object[], edges: number[][]}} a new graph whose edges use the positions
 * in its own "nodes"
 */
export function filterGraph(graph, categories) {
    const kept = new Set(categories);
    const positions = new Map();
    const nodes = graph.nodes.filter((node, i) => {
        if (!kept.has(node.c))
            return false;
        positions.set(i, positions.size);
        return true;
    });
    const edges = graph.edges
        .filter(([a, b]) => positions.has(a) && positions.has(b))
        .map(([a, b, ...rest]) => [positions.get(a), positions.get(b), ...rest]);
    return { nodes, edges };
}

/**
 * @brief Lower case text without its accents.
 *
 * @param {string} text
 *
 * @returns {string}
 */
function fold(text) {
    return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/**
 * @brief Nodes whose title contains a text, ignoring case, accents and outer spaces.
 *
 * @param {{title: string}[]} nodes
 * @param {string} text
 *
 * @returns {{title: string}[]} in the received order, empty for a blank text
 */
export function searchNodes(nodes, text) {
    const wanted = fold(text.trim());
    return wanted ? nodes.filter(({ title }) => fold(title).includes(wanted)) : [];
}
