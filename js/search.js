import { loadCategory, navigateToSubject, navigateToChapter } from "./router.js";
import { createTag } from "./tags.js";
import { t, tEntityLabel } from "./i18n.js";
import { stripDiacritics } from "./text.js";

/**
 * @brief Lowercases and strips accents from `text`, for accent-insensitive matching.
 *
 * @param {string} text
 *
 * @returns {string}
 */
function normalize(text) {
    return stripDiacritics(text.toLowerCase());
}

/**
 * @brief Flattens the category tree into a searchable list of categories, subjects and chapters.
 *
 * @param {Object} categories
 *
 * @returns {Array<{type: string, label: string, context: string, categoryId: string, subjectId: (string|null), chapterId: (string|null)}>}
 */
function buildIndex(categories) {
    const index = [];
    categories.forEach(category => {
        if (category.id === "acceuil")
            return;
        const categoryLabel = tEntityLabel("categoryLabels", category.id, category.label);
        index.push({ type: "category", label: categoryLabel, context: "", categoryId: category.id, subjectId: null, chapterId: null });
        (category.subjects ?? category.chapters ?? []).forEach(entry => {
            if (Array.isArray(entry.chapters)) {
                const subjectLabel = tEntityLabel("subjectLabels", entry.id, entry.label);
                index.push({ type: "subject", label: subjectLabel, context: categoryLabel, categoryId: category.id, subjectId: entry.id, chapterId: null });
                entry.chapters.forEach(chapter => {
                    index.push({ type: "chapter", label: chapter.label, context: `${categoryLabel} / ${subjectLabel}`, categoryId: category.id, subjectId: entry.id, chapterId: chapter.id });
                });
            } else {
                index.push({ type: "chapter", label: entry.label, context: categoryLabel, categoryId: category.id, subjectId: null, chapterId: entry.id });
            }
        });
    });
    return index;
}

function navigateToResult(result) {
    if (result.type === "category")
        loadCategory(result.categoryId);
    else if (result.type === "subject")
        navigateToSubject(result.categoryId, result.subjectId);
    else
        navigateToChapter(result.categoryId, result.subjectId, result.chapterId);
}

/** @brief Ctrl+K, or \u2318 K, from anywhere on the page goes to the search field. */
function bindSearchChord(searchBar) {
    document.addEventListener("keydown", (e) => {
        if (e.key.toLowerCase() !== "k" || !(e.ctrlKey || e.metaKey)) return;
        if (e.altKey || e.shiftKey) return;
        e.preventDefault();
        searchBar.focus();
        searchBar.select();
    });
}

/**
 * @brief Arrows walk from the field to the results, Enter in the field opens the first one and
 * Escape closes the list. Left and right arrows stay here: they would change chapter.
 *
 * @param {HTMLElement} container
 * @param {HTMLInputElement} searchBar
 * @param {HTMLElement} resultsList
 * @param {(query: string) => void} renderResults
 */
function bindResultsKeys(container, searchBar, resultsList, renderResults) {
    const close = () => resultsList.classList.remove("visible");
    container.addEventListener("keydown", (e) => {
        const inField = e.target === searchBar;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.stopPropagation();
            return;
        }
        if (e.key === "Escape") {
            // Focusing first: the field lists its results again when it takes the focus.
            if (inField) searchBar.blur();
            else searchBar.focus();
            close();
            return;
        }
        const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
        if (!step && !(e.key === "Enter" && inField && !e.isComposing)) return;
        e.preventDefault();
        const isOpen = resultsList.classList.contains("visible");
        if (!isOpen) {
            if (step) renderResults(searchBar.value);
            return;
        }
        const results = [...resultsList.querySelectorAll(".searchResultButton")];
        if (!results.length) return;
        if (!step) {
            results[0].click();
            // Left in the field, the arrows would move its caret instead of changing chapter.
            searchBar.blur();
            return;
        }
        // From the field, ArrowUp starts at the end of the list.
        const at = results.indexOf(e.target);
        const next = inField && step < 0 ? results.length - 1 : at + step;
        if (next < 0) searchBar.focus();
        else results[Math.min(next, results.length - 1)].focus();
    });
    // No related target: Safari gives no focus to a clicked button, which must still click.
    container.addEventListener("focusout", (e) => {
        if (e.relatedTarget && !container.contains(e.relatedTarget)) close();
    });
}

/**
 * @brief Wires the search input to a live dropdown of matching categories/subjects/chapters.
 *
 * @param {HTMLElement} container positioned-relative element the dropdown attaches to
 * @param {HTMLInputElement} searchBar
 * @param {Object} categories
 */
export function initSearch(container, searchBar, categories) {
    const index = buildIndex(categories);
    const resultsList = createTag("ul", { class: "searchResults" });
    container.append(resultsList);

    function renderResults(query) {
        resultsList.innerHTML = "";
        const trimmed = query.trim();
        if (!trimmed) {
            resultsList.classList.remove("visible");
            return;
        }
        const needle = normalize(trimmed);
        const matches = index.filter(entry => normalize(entry.label).includes(needle)).slice(0, 8);
        if (!matches.length) {
            resultsList.append(createTag("li", { class: "searchResultEmpty" }, { textContent: t("noResults") }));
        } else {
            matches.forEach(result => {
                const li = createTag("li");
                const button = createTag("button", { class: "searchResultButton" });
                button.append(createTag("span", { class: "searchResultLabel" }, { textContent: result.label }));
                if (result.context)
                    button.append(createTag("span", { class: "searchResultContext" }, { textContent: result.context }));
                button.addEventListener("click", () => {
                    navigateToResult(result);
                    searchBar.value = "";
                    resultsList.classList.remove("visible");
                });
                li.append(button);
                resultsList.append(li);
            });
        }
        resultsList.classList.add("visible");
    }

    searchBar.addEventListener("input", () => renderResults(searchBar.value));
    searchBar.addEventListener("focus", () => {
        if (searchBar.value.trim())
            renderResults(searchBar.value);
    });
    bindSearchChord(searchBar);
    bindResultsKeys(container, searchBar, resultsList, renderResults);
    document.addEventListener("click", (e) => {
        if (!container.contains(e.target))
            resultsList.classList.remove("visible");
    });
}
