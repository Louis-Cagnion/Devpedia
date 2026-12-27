/*
 * What a page adds to its code blocks: line numbers and a copy button. Called by the router
 * once the reading plan is built: scripts/generate-audio.mjs, which runs the parser, and the
 * read-aloud never see any of it.
 */
import { createTag } from "./tags.js";
import { t } from "./i18n.js";

// Time the result stays written in the button.
const RESULT_MS = 3000;
// Width of a tab in a <pre>, in characters.
const TAB_SIZE = 8;
// Room kept between the end of a line and the copy button, in pixels.
const BUTTON_GAP = 12;
// The button never reaches lower than the third line.
const LINES_BESIDE = 3;

/**
 * @brief Splits the children of a node into the lines of its text, cloning the highlighting
 * elements which run over a line break.
 *
 * @param {Node} node
 *
 * @returns {Node[][]} the nodes of each line, without any line break
 */
function splitLines(node) {
    const lines = [[]];
    for (const child of node.childNodes) {
        let parts;
        if (child.nodeType === Node.TEXT_NODE) {
            parts = child.textContent.split("\n")
                .map(part => part ? [document.createTextNode(part)] : []);
        } else {
            parts = splitLines(child).map(nodes => {
                if (!nodes.length) return [];
                const clone = child.cloneNode(false);
                clone.append(...nodes);
                return [clone];
            });
        }
        const [first, ...others] = parts;
        lines.at(-1).push(...first);
        lines.push(...others);
    }
    return lines;
}

/**
 * @brief Wraps each line of a block of two lines or more in an element which css/code.css
 * numbers. The numbers are generated content and the text of the block does not change.
 *
 * @param {HTMLElement} code
 */
function numberLines(code) {
    const source = code.textContent;
    const lines = splitLines(code);
    // What follows the last line break is no line.
    if (source.endsWith("\n")) lines.pop();
    if (lines.length < 2) return;
    let columns = String(lines.length).length + 2;
    // A whole number of tab stops: the tabs of the code keep their width.
    if (source.includes("\t")) columns = Math.ceil(columns / TAB_SIZE) * TAB_SIZE;
    code.classList.add("numberedCode");
    code.setAttribute("style", `--gutter: ${columns}ch`);
    code.replaceChildren(...lines.flatMap((nodes, index) => {
        const line = createTag("span", {class: "codeLine", "data-line": String(index + 1)});
        line.append(...nodes);
        const isLast = index === lines.length - 1;
        return isLast && !source.endsWith("\n") ? [line] : [line, "\n"];
    }));
}

/**
 * @brief Selects the text of a block, for the reader to copy it by hand.
 *
 * @param {HTMLElement} code
 */
function selectCode(code) {
    const range = document.createRange();
    range.selectNodeContents(code);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
}

/**
 * @brief Tells whether the copy button can lie over a block without hiding any of its text.
 *
 * @param {{top: number, right: number}[]} lines boxes of the first lines, in pixels from the
 *   top left corner of the block, its code not scrolled
 * @param {{bottom: number, left: number}} button its box, from the same corner
 *
 * @returns {boolean}
 */
export function fitsBesideCode(lines, button) {
    return lines.every(
        line => line.top >= button.bottom || line.right <= button.left - BUTTON_GAP,
    );
}

/**
 * @brief Puts the copy button of a block over its first line when that hides nothing, else
 * above the code.
 *
 * @param {HTMLElement} block a .codeBlock in the displayed document
 */
function placeCopyButton(block) {
    const code = block.querySelector("pre > code");
    let lines = [...code.querySelectorAll(".codeLine")].slice(0, LINES_BESIDE);
    if (!lines.length) {
        const range = document.createRange();
        range.selectNodeContents(code);
        lines = [range];
    }
    // Measured with the button over the code, the place it may keep.
    block.classList.add("codeBlockBeside");
    const origin = block.getBoundingClientRect();
    const box = block.querySelector(".codeCopy").getBoundingClientRect();
    const fits = fitsBesideCode(
        lines.map(line => {
            const rect = line.getBoundingClientRect();
            return {
                top: rect.top - origin.top,
                right: rect.right - origin.left + code.parentElement.scrollLeft,
            };
        }),
        {bottom: box.bottom - origin.top, left: box.left - origin.left},
    );
    block.classList.toggle("codeBlockBeside", fits);
}

/**
 * @brief Tells whether the browser can measure text and follow the width of an element.
 *
 * @returns {boolean}
 */
function canMeasure() {
    return typeof ResizeObserver === "function"
        && typeof globalThis.Range?.prototype.getBoundingClientRect === "function";
}

/**
 * @brief Places the button of each block, at once so that nothing moves after the display,
 * then again when its width or the font changes. Without ResizeObserver the buttons stay
 * above the code.
 *
 * @param {HTMLElement[]} blocks in the displayed document
 */
function watchCopyButtons(blocks) {
    if (!canMeasure()) return;
    const widths = new WeakMap();
    for (const block of blocks) {
        widths.set(block, block.clientWidth);
        placeCopyButton(block);
    }
    const observer = new ResizeObserver(entries => requestAnimationFrame(() => {
        for (const {target} of entries) {
            // Moving the button changes the height only.
            if (widths.get(target) === target.clientWidth) continue;
            widths.set(target, target.clientWidth);
            placeCopyButton(target);
        }
    }));
    blocks.forEach(block => observer.observe(block));
    document.fonts?.ready.then(
        () => blocks.filter(block => block.isConnected).forEach(placeCopyButton),
    );
}

/**
 * @brief Builds the bar holding the copy button of a block and the region which announces the
 * result.
 *
 * @param {HTMLElement} code
 *
 * @returns {HTMLElement}
 */
function createCopyBar(code) {
    const bar = createTag("div", {class: "codeBar", contenteditable: "false"});
    const button = createTag(
        "button",
        {class: "codeCopy", type: "button"},
        {textContent: t("copyCode")},
    );
    const status = createTag("span", {class: "codeStatus", role: "status"});
    let timer;
    button.addEventListener("click", async () => {
        let result = "codeCopied";
        try {
            // The parser ends every line, the last one too.
            await navigator.clipboard.writeText(code.textContent.replace(/\n$/, ""));
        } catch {
            selectCode(code);
            result = "copyFailed";
        }
        // A longer label may no longer fit beside the code.
        const show = (label, announced) => {
            button.textContent = label;
            status.textContent = announced;
            if (canMeasure()) placeCopyButton(bar.parentElement);
        };
        show(t(result), t(result));
        clearTimeout(timer);
        timer = setTimeout(() => show(t("copyCode"), ""), RESULT_MS);
    });
    bar.append(button, status);
    return bar;
}

/**
 * @brief Numbers the code blocks of a page and gives each its copy button.
 *
 * @param {HTMLElement} pageDiv
 */
export function addCodeTools(pageDiv) {
    const blocks = [];
    for (const code of pageDiv.querySelectorAll(".pageBody pre > code")) {
        const pre = code.parentElement;
        const block = createTag("div", {class: "codeBlock"});
        pre.replaceWith(block);
        block.append(createCopyBar(code), pre);
        numberLines(code);
        blocks.push(block);
    }
    watchCopyButtons(blocks);
}
