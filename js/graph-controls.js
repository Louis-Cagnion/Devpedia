/*
 * Controls of the global graph: search field, category filters and depth around the chosen
 * chapter. They only report what the reader asks; graph-page.js decides what it changes.
 */
import { graphBox, graphButton } from "./graph-list.js";
import { t } from "./i18n.js";
import { createTag } from "./tags.js";

const SEARCH_DELAY_MS = 150;

/**
 * @brief Search field. Enter asks for the first result at once.
 *
 * @param {string} value text it starts with
 * @param {{onSearch: (text: string) => void, onEnter: Function}} on
 *
 * @returns {HTMLElement}
 */
export function searchField(value, { onSearch, onEnter }) {
    const input = createTag(
        "input",
        { type: "search", id: "graphSearch", autocomplete: "off", enterkeyhint: "search" },
        { value },
    );
    let timer;
    input.addEventListener("input", () => {
        clearTimeout(timer);
        timer = setTimeout(() => onSearch(input.value), SEARCH_DELAY_MS);
    });
    input.addEventListener("keydown", event => {
        if (event.key !== "Enter" || event.isComposing)
            return;
        event.preventDefault();
        clearTimeout(timer);
        onSearch(input.value);
        onEnter();
    });
    const field = createTag("search", { class: "graphSearch" });
    field.append(
        createTag("label", { for: "graphSearch" }, { textContent: t("graphSearchLabel") }),
        input,
    );
    return field;
}

/**
 * @brief Collapsed list of the categories, one checkbox each, named and counted.
 *
 * @param {{c: string, category: string, color: string}[]} chapters every chapter of the graph
 * @param {Set<string>} hidden unchecked categories, updated in place
 * @param {Function} onChange called after "hidden" has changed
 *
 * @returns {{element: HTMLElement, checkAll: Function}}
 */
export function categoryFilters(chapters, hidden, onChange) {
    const categories = new Map();
    for (const { c, category, color } of chapters) {
        const found = categories.get(c) ?? { category, color, count: 0 };
        categories.set(c, found);
        found.count += 1;
    }
    const summary = createTag("summary");
    const boxes = [];
    const fieldset = createTag("fieldset");
    fieldset.append(
        createTag(
            "legend",
            { class: "graphHiddenText" },
            { textContent: t("graphFilterLegend") },
        ),
    );
    function update() {
        summary.textContent = t("graphFilterSummary")
            .replace("{n}", boxes.filter(box => box.checked).length)
            .replace("{total}", boxes.length);
    }
    for (const [c, { category, color, count }] of categories) {
        const box = createTag("input", { type: "checkbox", value: c });
        box.checked = !hidden.has(c);
        box.addEventListener("change", () => {
            hidden[box.checked ? "delete" : "add"](c);
            update();
            onChange();
        });
        boxes.push(box);
        const tone = createTag("span", { class: "graphTone", "aria-hidden": "true" });
        tone.style.setProperty("--tone", color);
        const label = createTag("label", { class: "graphCategory" });
        label.append(box, tone, `${category} (${count})`);
        fieldset.append(label);
    }
    function checkAll(checked) {
        for (const box of boxes) {
            box.checked = checked;
            hidden[checked ? "delete" : "add"](box.value);
        }
        update();
        onChange();
    }
    const actions = graphBox(
        "graphFilterActions",
        graphButton(t("graphFilterAll"), () => checkAll(true)),
        graphButton(t("graphFilterNone"), () => checkAll(false)),
    );
    const element = createTag("details", { class: "graphFold graphFilters" });
    element.append(summary, actions, fieldset);
    update();
    return { element, checkAll };
}

/**
 * @brief "1 link" or "2 links" around the chosen chapter; inactive, saying so, without one.
 *
 * @param {1|2} depth value it starts with
 * @param {(depth: 1|2) => void} onChange
 *
 * @returns {{element: HTMLElement, update: (near: ?object) => void}} "update" takes
 * {first, second} of the chosen chapter, or null
 */
export function depthControl(depth, onChange) {
    const fieldset = createTag("fieldset", { class: "graphDepth" });
    fieldset.append(createTag("legend", {}, { textContent: t("graphDepthLegend") }));
    const choices = [[1, "graphDepthOne"], [2, "graphDepthTwo"]].map(([value, key]) => {
        const radio = createTag("input", { type: "radio", name: "graphDepth", value });
        radio.checked = value === depth;
        radio.addEventListener("change", () => onChange(value));
        const label = createTag("label");
        label.append(radio, t(key));
        fieldset.append(label);
        return radio;
    });
    const status = createTag("span", { class: "graphDepthStatus", role: "status" });
    fieldset.append(status);
    function update(near) {
        choices.forEach(radio => (radio.disabled = !near));
        if (!near) {
            status.textContent = t("graphDepthIdle");
            return;
        }
        const said = [t("graphDepthFirst").replace("{n}", near.first.length)];
        if (choices[1].checked)
            said.push(t("graphDepthSecond").replace("{n}", near.second.length));
        status.textContent = said.join(" ");
    }
    return { element: fieldset, update };
}
