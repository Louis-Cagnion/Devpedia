/*
 * What the reader of the global graph asks to see: the chapters of the checked categories,
 * those around the chosen one, and the groups of a list. Pure functions.
 */
import { chapterKey, filterGraph, neighbors } from "./graph-data.js";

/**
 * @brief Chapters of the categories that stay checked.
 *
 * @param {{c: string}[]} chapters
 * @param {Set<string>} hidden identifiers of the unchecked categories
 *
 * @returns {{c: string}[]} in the received order
 */
export function keptChapters(chapters, hidden) {
    const categories = chapters.map(({ c }) => c).filter(c => !hidden.has(c));
    return filterGraph({ nodes: chapters, edges: [] }, categories).nodes;
}

/**
 * @brief Drawn chapters one link and, at depth 2, two links away from one of them. A path
 * through a chapter that is not drawn does not count.
 *
 * @param {{nodes: object[]}} graph shape of graph.json
 * @param {{index: number}[]} shown drawn chapters, each with its node index in the graph
 * @param {number[][]} edges relations between them, as positions in "shown"
 * @param {number} position of the chapter in "shown"
 * @param {1|2} depth
 *
 * @returns {{first: number[], second: number[]}} positions in "shown"
 */
export function aroundChapter(graph, shown, edges, position, depth) {
    const nodes = shown.map(({ index }) => graph.nodes[index]);
    const { c, s, p } = nodes[position];
    return neighbors({ nodes, edges }, chapterKey({ c, s, p }), depth);
}

/**
 * @brief Chapters grouped by category, groups and chapters in alphabetical order.
 *
 * @param {{title: string, category: string, color: string}[]} chapters
 * @param {string} locale language of the sort
 *
 * @returns {{category: string, color: string, chapters: object[]}[]}
 */
export function categoryGroups(chapters, locale) {
    const byText = (a, b) => a.localeCompare(b, locale);
    const groups = new Map();
    for (const chapter of [...chapters].sort((a, b) => byText(a.title, b.title))) {
        const { category, color } = chapter;
        const group = groups.get(category) ?? { category, color, chapters: [] };
        groups.set(category, group);
        group.chapters.push(chapter);
    }
    return [...groups.values()].sort((a, b) => byText(a.category, b.category));
}
