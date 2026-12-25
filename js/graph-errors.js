/*
 * Errors of the graphs: what a failure carries so that the screen words it in the language of
 * the interface. Its "message", in French, is only for the console.
 */
import { t } from "./i18n.js";

// Text of the errors whose cause the browser only words in English, by error name.
const FETCH_KEYS = {
    TimeoutError: "graphErrorTimeout",
    TypeError: "graphErrorNetwork",
    SyntaxError: "graphErrorJson",
};

/**
 * @brief An error that errorDetail() can translate.
 *
 * @param {string} message for the console
 * @param {{key: string, file: string=, params: object=, cause: Error=}} details "key" of
 * ui-strings.json, whose {fields} "params" fills; "cause" is the error of the browser
 *
 * @returns {Error}
 */
export function graphError(message, { key, file, params, cause }) {
    const error = new Error(message, { cause });
    return Object.assign(error, { key, file, params });
}

/**
 * @brief A fetched address as the screen names it, without "./" nor version.
 *
 * @param {string} path
 *
 * @returns {string}
 */
export function fileName(path) {
    return path.replace(/^\.\//, "").split("?")[0];
}

/**
 * @brief The error of a failed download or reading of a JSON file. One made by graphError()
 * is returned as it is.
 *
 * @param {string} path as given to fetch()
 * @param {Error} error
 * @param {number} seconds time limit of the download
 *
 * @returns {Error}
 */
export function fetchError(path, error, seconds) {
    if (error.key)
        return error;
    return graphError(`${path} : ${error.message}`, {
        key: FETCH_KEYS[error.name] ?? "graphErrorUnexpected",
        file: fileName(path),
        params: { seconds },
        cause: error,
    });
}

/**
 * @brief The reason of a failure as the screen shows it: the file at fault, the cause in the
 * language of the interface, then in brackets the text of the browser.
 *
 * @param {Error} error
 *
 * @returns {string}
 */
export function errorDetail(error) {
    const { key = "graphErrorUnexpected", file, params = {} } = error;
    // An error without key comes from the browser: it is its own cause.
    const browser = error.key ? error.cause : error;
    let detail = t(key);
    for (const [name, value] of Object.entries(params))
        detail = detail.replaceAll(`{${name}}`, () => value);
    if (browser)
        detail += ` (${browser.name}: ${browser.message})`;
    return file
        ? t("graphErrorInFile").replace("{file}", () => file).replace("{detail}", () => detail)
        : detail;
}
