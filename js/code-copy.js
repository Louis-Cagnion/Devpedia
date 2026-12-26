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
        button.textContent = status.textContent = t(result);
        clearTimeout(timer);
        timer = setTimeout(() => {
            button.textContent = t("copyCode");
            status.textContent = "";
        }, RESULT_MS);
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
    for (const code of pageDiv.querySelectorAll(".pageBody pre > code")) {
        const pre = code.parentElement;
        const block = createTag("div", {class: "codeBlock"});
        pre.replaceWith(block);
        block.append(createCopyBar(code), pre);
        numberLines(code);
    }
}
