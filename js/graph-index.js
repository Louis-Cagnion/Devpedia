/*
 * List equivalent to the global graph: every chapter, the search results or the neighbours of
 * the chosen one, grouped by category. Rows are only built when their group is opened.
 */
import { categoryIcon, menuSummary } from "./graph-controls.js";
import { categoryGroups } from "./graph-explore.js";
import { graphBox, graphButton } from "./graph-list.js";
import { searchNodes } from "./graph-data.js";
import { t } from "./i18n.js";
import { createTag } from "./tags.js";

// Above this many chapters, a search or a neighbourhood starts with its groups closed.
const OPEN_UP_TO = 60;

/**
 * @brief Creates the list. A chapter's title is a link that opens it, the button beside it
 * shows it on the graph.
 *
 * @param {{open: boolean, onLocate: (index: number) => void, onClear: Function}} options
 * "open" unfolds the list from the start, "onLocate" gets the graph index of a chapter
 *
 * @returns {{element: HTMLElement, render: (model: object) => void, focusFirst: Function}}
 * "render" takes {chapters, shown, query, chosen, near}: every chapter, those drawn, the
 * searched text, the chosen chapter or null, and {first, second} positions in "shown"
 */
export function createIndex({ open, onLocate, onClear }) {
    const label = createTag("span", { role: "status" });
    const summary = menuSummary("list", label);
    const body = createTag("div", { class: "graphMenuPanel graphIndexBody" });
    const element = createTag("details", { class: "graphMenu graphIndex" });
    element.open = open;
    element.append(summary, body);
    // Categories opened by hand in the full list, kept from one rendering to the next.
    const opened = new Set();
    let drawnKey = null;
    let chosenIndex = null;
    // Whether the list was unfolded before a search unfolded it, null outside a search.
    let openBeforeSearch = null;
    // Searched text of the previous rendering, null before the first.
    let drawnQuery = null;

    /** @brief Item of a chapter: its link, a note and the button that shows it. */
    function row(chapter, note) {
        const { href, title, index } = chapter;
        const link = createTag("a", { class: "contentLink", href }, { textContent: title });
        const locate = graphButton("", () => onLocate(index), {
            class: "relatedButton graphLocate",
            "aria-label": t("graphLocate").replace("{title}", title),
            "aria-pressed": String(index === chosenIndex),
        });
        locate.dataset.index = index;
        const item = createTag("li");
        item.append(link);
        if (note)
            item.append(createTag("span", { class: "graphNote" }, { textContent: note }));
        item.append(locate);
        return item;
    }

    /** @brief Foldable group of one category, filled when first opened. */
    function group({ category, color, chapters }, { unfolded, remember, noteOf }) {
        const { c } = chapters[0];
        const list = createTag("ul");
        const details = createTag("details", { class: "graphGroup" });
        const heading = createTag("summary");
        heading.append(categoryIcon(c, color), `${category} (${chapters.length})`);
        details.append(heading, list);
        const fill = () => {
            if (!list.childElementCount)
                list.append(...chapters.map(chapter => row(chapter, noteOf(chapter))));
        };
        details.addEventListener("toggle", () => {
            if (details.open)
                fill();
            if (remember)
                opened[details.open ? "add" : "delete"](category);
        });
        if (unfolded || (remember && opened.has(category))) {
            fill();
            details.open = true;
        }
        return details;
    }

    /** @brief Groups of some chapters; "remember" keeps what the reader opens. */
    function groups(chapters, { remember = false, noteOf = () => "" } = {}) {
        const unfolded = !remember && chapters.length <= OPEN_UP_TO;
        return categoryGroups(chapters, document.documentElement.lang)
            .map(one => group(one, { unfolded, remember, noteOf }));
    }

    const message = text => createTag("div", { class: "graphMessage" }, { textContent: text });

    /** @brief Content of a search: the matches among the drawn chapters. */
    function results({ chapters, shown, query }) {
        const found = searchNodes(shown, query);
        const hiddenCount = searchNodes(chapters, query).length - found.length;
        label.textContent = t("graphListResults").replace("{n}", found.length);
        return [
            ...(found.length
                ? []
                : [message(t("graphNoMatch").replace("{query}", () => query))]),
            ...(hiddenCount
                ? [message(t("graphHiddenMatches").replace("{n}", hiddenCount))]
                : []),
            ...groups(found),
        ];
    }

    /** @brief Content of a selection: the chapters around the chosen one. */
    function around({ shown, chosen, near }) {
        const far = new Set(near.second.map(position => shown[position].index));
        const linked = [...near.first, ...near.second].map(position => shown[position]);
        label.textContent = t("graphListAll");
        const heading = t("graphListAround")
            .replace("{n}", linked.length)
            .replace("{title}", () => chosen.title);
        const clear = graphButton(t("graphClearSelection"), () => {
            onClear();
            summary.focus({ preventScroll: true });
        });
        const why = chosen.degree ? "graphNeighborsHidden" : "graphIsolated";
        const noteOf = ({ index }) => (far.has(index) ? t("graphTwoLinks") : "");
        return [
            message(heading),
            clear,
            ...(linked.length ? groups(linked, { noteOf }) : [message(t(why))]),
        ];
    }

    /** @brief Content without search nor selection: every drawn chapter. */
    function all({ shown }) {
        label.textContent = t("graphListAll");
        return shown.length
            ? groups(shown, { remember: true })
            : [message(t("graphNoCategory"))];
    }

    /** @brief Rebuilds the content only when what it lists has changed. */
    function render(model) {
        const query = model.query.trim();
        const { shown, chosen, near } = model;
        chosenIndex = chosen?.index ?? null;
        // A selection leaves search results as they are, and the focus with them.
        const key = JSON.stringify([
            query,
            shown.map(({ index }) => index),
            query ? null : [chosenIndex, near],
        ]);
        if (key !== drawnKey) {
            drawnKey = key;
            const view = query ? results : chosen ? around : all;
            const content = view({ ...model, query });
            body.replaceChildren(message(t("graphListHint")), ...content);
            foldFor(query);
        }
        for (const button of body.querySelectorAll(".graphLocate"))
            button.setAttribute(
                "aria-pressed",
                String(Number(button.dataset.index) === chosenIndex),
            );
    }

    /** @brief Unfolds the list for a typed search, and gives it back its state afterwards. */
    function foldFor(query) {
        // The text of the first rendering was kept from an earlier visit, not typed.
        const typed = drawnQuery !== null && query !== drawnQuery;
        drawnQuery = query;
        if (query) {
            if (!typed)
                return;
            openBeforeSearch ??= element.open;
            element.open = true;
        } else if (openBeforeSearch !== null) {
            element.open = openBeforeSearch;
            openBeforeSearch = null;
        }
    }

    /** @brief Moves the focus to the first chapter listed, opening its group. */
    function focusFirst() {
        element.open = true;
        const first = body.querySelector(".graphGroup");
        if (!first)
            return;
        first.open = true;
        // The rows of a group are built on "toggle", which the browser fires too late.
        first.dispatchEvent(new Event("toggle"));
        first.querySelector("a").focus();
    }

    return { element, render, focusFirst };
}
