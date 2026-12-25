/*
 * Short descriptions of the chapters, one file per language: structure/graph-desc-*.json.
 * Nothing runs at import, so that Node can test this module.
 */

const TIMEOUT_MS = 20000;

const tables = new Map();

/**
 * @brief Key of a chapter in the description files.
 *
 * @param {{c: string, s: ?string, p: string}} node a node of graph.json
 *
 * @returns {string} "category/subject/page", "category//page" without a subject
 */
export function descriptionKey({ c, s, p }) {
    return `${c}/${s ?? ""}/${p}`;
}

/**
 * @brief Downloads one description file and checks its shape.
 *
 * @param {string} path
 *
 * @returns {Promise<Object<string, string>>}
 */
async function fetchTable(path) {
    let table;
    try {
        const response = await fetch(path, { signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (!response.ok)
            throw new Error(`HTTP ${response.status}`);
        table = await response.json();
        if (!table || typeof table !== "object" || Array.isArray(table))
            throw new Error("un objet JSON était attendu");
    } catch (error) {
        throw new Error(`${path} : ${error.message}`, { cause: error });
    }
    return table;
}

/**
 * @brief Descriptions of one language, downloaded once. A failure is forgotten, so that the
 * next call tries again.
 *
 * @param {string} language "fr", "en", "es" or "br"
 *
 * @returns {Promise<Object<string, string>>} plain text by descriptionKey()
 */
export function loadDescriptions(language) {
    if (!tables.has(language)) {
        const table = fetchTable(`./structure/graph-desc-${language}.json`).catch(error => {
            tables.delete(language);
            throw error;
        });
        tables.set(language, table);
    }
    return tables.get(language);
}
