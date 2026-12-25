/*
 * Short descriptions of the chapters, one file per language: structure/graph-desc-*.json.
 * Nothing runs at import, so that Node can test this module.
 */

import { fetchError, fileName, graphError } from "./graph-errors.js";

const TIMEOUT_MS = 20000;

const tables = new Map();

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
        const file = fileName(path);
        if (!response.ok)
            throw graphError(`${path} : HTTP ${response.status}`, {
                key: "graphErrorHttp",
                file,
                params: { status: response.status },
            });
        table = await response.json();
        if (!table || typeof table !== "object" || Array.isArray(table))
            throw graphError(`${path} : un objet JSON était attendu`, {
                key: "graphErrorObject",
                file,
            });
    } catch (error) {
        throw fetchError(path, error, TIMEOUT_MS / 1000);
    }
    return table;
}

/**
 * @brief Descriptions of one language, downloaded once. A failure is forgotten, so that the
 * next call tries again.
 *
 * @param {string} language "fr", "en", "es" or "br"
 *
 * @returns {Promise<Object<string, string>>} plain text by chapterKey()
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
