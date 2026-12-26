/*
 * Controls of the global graph: search field, category filters, help, depth around the chosen
 * chapter and the drop-down menus. They only report what the reader asks; graph-page.js
 * decides what it changes.
 */
import { CATEGORIES } from "./category-identity.js";
import { graphBox, graphButton } from "./graph-list.js";
import { t } from "./i18n.js";
import { createIcon } from "./icons.js";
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
        { value, placeholder: t("graphSearchPlaceholder") },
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
        createTag(
            "label",
            { for: "graphSearch", class: "graphHiddenText" },
            { textContent: t("graphSearchLabel") },
        ),
        createIcon("search"),
        input,
    );
    return field;
}

/**
 * @brief Summary of a drop-down menu: its icon, its label and a chevron.
 *
 * @param {string} icon name of a sprite symbol
 * @param {HTMLElement} label
 *
 * @returns {HTMLElement}
 */
export function menuSummary(icon, label) {
    const chevron = createIcon("chevron-down");
    chevron.classList.add("graphChevron");
    const summary = createTag("summary");
    summary.append(createIcon(icon), label, chevron);
    return summary;
}

/**
 * @brief Icon of a category, in the colour of its dots.
 *
 * @param {string} c identifier of the category
 * @param {string} color
 *
 * @returns {SVGSVGElement}
 */
export function categoryIcon(c, color) {
    const icon = createIcon(CATEGORIES[c]?.icon ?? "generic");
    icon.style.color = color;
    return icon;
}

/**
 * @brief Drop-down menu of the categories, one checkbox each, with icon and count.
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
    const label = createTag("span");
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
        const checked = boxes.filter(box => box.checked).length;
        label.textContent = t(
            checked === boxes.length ? "graphCategoriesAll" : "graphCategoriesSome")
            .replace("{n}", checked)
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
        const line = createTag("label", { class: "graphCategory" });
        line.append(box, categoryIcon(c, color), `${category} (${count})`);
        fieldset.append(line);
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
    const element = createTag("details", { class: "graphMenu graphFilters" });
    element.append(
        menuSummary("layers", label),
        graphBox("graphMenuPanel", actions, fieldset),
    );
    update();
    return { element, checkAll };
}

/**
 * @brief Button that unfolds how to use the graph with a pointer and with the keys.
 *
 * @returns {HTMLElement}
 */
export function helpMenu() {
    const summary = createTag(
        "summary",
        { class: "relatedButton graphIconButton", "aria-label": t("graphHelp") },
    );
    summary.append(createIcon("circle-help"));
    const element = createTag("details", { class: "graphMenu graphHelp" });
    element.append(
        summary,
        graphBox(
            "graphMenuPanel",
            graphBox("graphHint", t("graphPageHint")),
            graphBox("graphKeys", t("graphPageKeys")),
        ),
    );
    return element;
}

/**
 * @brief Makes drop-down menus behave as one set: opening one closes the others, a press
 * elsewhere or Escape closes them. The search field counts as part of them, for its results
 * show in one.
 *
 * @param {HTMLDetailsElement[]} menus
 * @param {AbortSignal} signal
 */
export function bindMenus(menus, signal) {
    for (const menu of menus) {
        menu.addEventListener("toggle", () => {
            if (menu.open)
                menus.filter(other => other !== menu).forEach(other => (other.open = false));
        }, { signal });
        menu.addEventListener("keydown", event => {
            if (event.key !== "Escape" || !menu.open)
                return;
            // The frame of the graph, around the help, would also drop the chosen chapter.
            event.stopPropagation();
            menu.open = false;
            menu.querySelector("summary").focus({ preventScroll: true });
        }, { signal });
    }
    document.addEventListener("pointerdown", event => {
        if (event.target.closest?.(".graphSearch"))
            return;
        for (const menu of menus)
            if (!menu.contains(event.target))
                menu.open = false;
    }, { signal });
}

/**
 * @brief "1 link" or "2 links" around the chosen chapter, for its card.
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
    const status = createTag("span", { class: "graphDepthStatus" });
    fieldset.append(status);
    function update(near) {
        if (!near)
            return;
        const said = [t("graphDepthFirst").replace("{n}", near.first.length)];
        if (choices[1].checked)
            said.push(t("graphDepthSecond").replace("{n}", near.second.length));
        status.textContent = said.join(" ");
    }
    return { element: fieldset, update };
}
