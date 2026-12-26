import { appState } from "./state.js";
import { fetchError, fileName, graphError } from "./graph-errors.js";

/**
 * @brief Finds a category by id or label.
 *
 * @param {{id?: string, label?: string}} toFind
 *
 * @returns {object|undefined}
 */
export function findCategory(toFind = {}) {
    return appState.categories.find(category => {
        if (toFind.id !== undefined)
            return category.id === toFind.id
        else
            return category.label === toFind.label
    });
}

/**
 * @brief Returns a category's subject matching `subjectId`.
 *
 * @param {Object} category
 * @param {string} subjectId
 *
 * @returns {Object}
 */
export function findSubject(category, subjectId) {
    return category.subjects?.find(subject => subject.id === subjectId);
}

/**
 * @brief Returns the content folder to fetch pages from: the translated `content-<lang>`
 * folder if a language other than French is selected, `content` otherwise.
 *
 * @param {string} [lang] "" for French, or one of structure/languages.json's codes; defaults
 *   to the currently selected language (appState.lang)
 *
 * @returns {string}
 */
export function getContentDir(lang = appState.lang) {
    return lang ? `content-${lang}` : "content";
}

/**
 * @brief Fetches `path` and parses its response as JSON or plain text.
 *
 * @param {string} path
 * @param {"text"|"json"} type
 *
 * @returns {Promise<string|object>} rejects, with an error errorDetail() can translate, on a
 *   network failure, an answer in failure or an unreadable JSON
 */
export async function fetchFileToTextOrJson(path, type) {
    try {
        const response = await fetch(path, {
            headers: {
                Accept: type === "text" ? "text/plain" : "application/json"
            }
        });
        const { status } = response;
        if (!response.ok)
            throw graphError(`${path} : HTTP ${status}`, {
                key: "graphErrorHttp",
                file: fileName(path),
                params: { status },
            });
        return await (type === "text" ? response.text() : response.json());
    } catch (error) {
        // No time limit is set here: the last argument is never shown.
        throw fetchError(path, error, 0);
    }
}

/**
 * @brief Removes, in place, the markdown backticks of every label of a struct's tree, which
 * the site displays as plain text.
 *
 * @param {Array} entries categories, subjects or chapters
 *
 * @returns {Array} `entries`
 */
export function withPlainLabels(entries) {
    entries.forEach(entry => {
        entry.label = entry.label.replaceAll("`", "");
        withPlainLabels(entry.subjects ?? []);
        withPlainLabels(entry.chapters ?? []);
    });
    return entries;
}
