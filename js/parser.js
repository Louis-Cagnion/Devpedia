import { createTag } from "./tags.js";
import { renderChartBlock } from "./charts.js";
import { splitFrontmatter } from "./frontmatter.js";
import { bindFrenchPunctuation, slugify } from "./text.js";

/**
 * @brief Strips a file's optional `---`-fenced frontmatter and returns its markdown body.
 *
 * @param {string} rawContent
 *
 * @returns {string}
 */
export function parseMdContent(rawContent) {
    return splitFrontmatter(rawContent).body;
}

/* Markdown code delimiters, shared with scripts/generate-graph.js. */
export const codeFenceRegex = /^```([\w-]*)/;
/* A backslash escape (group 1) or a code span (its content in group 3). A single regex reads
   them from left to right: an escaped backtick opens no span, a backslash in a span is literal. */
export const inlineLiteralRegex = /\\([\\`*_{}\[\]()#+\-.!>|])|(`{1,2})([\s\S]+?)\2/g;

/**
 * @brief Pulls the escaped characters and `code` spans out of `line` before `transform` runs on
 * the rest, so that none of them can be mistaken for a markdown delimiter, then puts back each
 * bare character and each span (wrapped by `wrapCode`) at its position. Span delimiters can be
 * one or two backticks, the longer form letting a span contain a literal backtick.
 *
 * @param {string} line
 * @param {(rest: string) => string} transform
 * @param {(code: string) => string} wrapCode
 *
 * @returns {string}
 */
function withProtectedLiterals(line, transform, wrapCode) {
    const literals = [];
    const rest = line.replace(inlineLiteralRegex, (_, char, fence, code) => {
        literals.push(char ?? wrapCode(code.trim()));
        return "\0" + (literals.length - 1) + "\0";
    });
    return transform(rest).replace(/\0(\d+)\0/g, (_, i) => literals[Number(i)]);
}

/**
 * @brief Escapes the characters that would otherwise be parsed as HTML markup when a string
 * is inserted via `innerHTML`: needed for inline code spans, whose content (e.g. a literal
 * `<table>` shown as an example) must render as visible text, not real markup.
 *
 * @param {string} text
 *
 * @returns {string}
 */
function escapeHtml(text) {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * @brief Renders `[label](url)` as a real `<a>`. An internal cross-chapter link (`/?c=...`, cf.
 * README) gets `class="contentLink"` so router.js can intercept its clicks and navigate through
 * the SPA instead of reloading the page; anything else is treated as an external link and opens
 * in a new tab, `rel="noopener noreferrer"` guarding against tabnabbing (cf. HTML liens-et-images.md).
 * The leading `/` is stripped from the emitted `href`: the site is served from a subpath (GitHub
 * Pages project site), so a root-absolute href 404s whenever it's followed outside router.js's
 * click interception (new tab, copied link, JS disabled, crawlers) -- a relative href resolves
 * against the current document instead and stays correct under any deployment path.
 *
 * @param {string} text
 *
 * @returns {string}
 */
function renderLinks(text) {
    return text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) =>
        url.startsWith("/")
            ? `<a class="contentLink" href="${url.slice(1)}">${label}</a>`
            : `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`
    );
}

function mdToHtmlFormatting(line) {
    return withProtectedLiterals(
        line,
        text => renderLinks(bindFrenchPunctuation(text))
            .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
            .replace(/\*(.*?)\*/g, "<em>$1</em>"),
        code => `<code>${escapeHtml(code)}</code>`
    );
}

/**
 * @brief Strips markdown emphasis/code markers from `line`, returned as plain text.
 *
 * @param {string} line
 *
 * @returns {string}
 */
function stripMdFormatting(line) {
    return withProtectedLiterals(
        line,
        text => text.replace(/\*\*(.*?)\*\*/g, "$1").replace(/\*(.*?)\*/g, "$1"),
        code => code
    );
}

/**
 * @brief Checks whether `line` is a ``` code fence marker.
 *
 * @param {string} line
 *
 * @returns {boolean}
 */
function isCodeFence(line) {
    return codeFenceRegex.test(line);
}

const headingRegex = /^(#{1,6})\s+(.*)/;

/**
 * @brief Builds a kebab-case anchor id from `text`.
 *
 * @param {string} text
 *
 * @returns {string}
 */
function slugifyHeading(text) {
    return slugify(text.replace(/<[^>]+>/g, ""));
}

/**
 * @brief Builds a slug for `text` unique among `usedIds` (adds it to the set).
 *
 * @param {string} text
 * @param {Set<string>} usedIds
 *
 * @returns {string}
 */
function uniqueHeadingId(text, usedIds) {
    const base = slugifyHeading(text) || "section";
    let id = base;
    let suffix = 2;
    while (usedIds.has(id)) {
        id = `${base}-${suffix}`;
        suffix++;
    }
    usedIds.add(id);
    return id;
}

const quoteRegex = /^>\s?(.*)/;

/**
 * @brief Splits a single markdown table row (e.g. `| a | b |`) into its cells, trimmed,
 * without the leading/trailing pipe.
 *
 * @param {string} line
 *
 * @returns {Array<string>}
 */
function splitTableRow(line) {
    const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
    /* A `\|` is a literal pipe, not a column boundary. Its backslash is dropped here, as a
       code span (e.g. `` `a \| b` ``) would otherwise show it. */
    const cells = [];
    let cell = "";
    for (let i = 0; i < trimmed.length; i++) {
        if (trimmed[i] === "\\" && trimmed[i + 1] === "|") {
            cell += "|";
            i++;
        } else if (trimmed[i] === "|") {
            cells.push(cell.trim());
            cell = "";
        } else {
            cell += trimmed[i];
        }
    }
    cells.push(cell.trim());
    return cells;
}

/**
 * @brief Checks whether `line` (the line right after a table header row) is a valid
 * markdown table separator (e.g. `|---|:--:|`).
 *
 * @param {string} line
 *
 * @returns {boolean}
 */
function isTableSeparatorRow(line) {
    if (!line.includes("|") && !line.includes("-"))
        return false;
    const cells = splitTableRow(line);
    return cells.length > 0 && cells.every(cell => /^:?-+:?$/.test(cell));
}

/**
 * @brief Builds a table row.
 *
 * @param {string} line
 * @param {function(string, number): HTMLElement} createCell takes a cell's HTML and its index
 *
 * @returns {HTMLTableRowElement}
 */
function createTableRow(line, createCell) {
    const row = createTag("tr", {role: "row"});
    row.append(...splitTableRow(line).map((cell, i) => createCell(mdToHtmlFormatting(cell), i)));
    return row;
}

/**
 * @brief Appends a table. On a phone css/content.css shows its rows as cards: `data-label`
 * then gives the name of a value's column, and the roles keep it a table for screen readers.
 *
 * @param {string} headerLine
 * @param {Array<string>} bodyLines
 * @param {HTMLElement} homeDiv
 * @param {string} fileName
 */
function appendTable(headerLine, bodyLines, homeDiv, fileName) {
    const headRow = createTableRow(
        headerLine,
        innerHTML => createTag("th", {role: "columnheader"}, {innerHTML}),
    );
    const labels = [...headRow.children].map(cell => cell.textContent);
    const thead = createTag("thead", {role: "rowgroup"});
    thead.append(headRow);

    const tbody = createTag("tbody", {role: "rowgroup"});
    tbody.append(...bodyLines.map(line => createTableRow(line, (innerHTML, i) => {
        const label = i > 0 && labels[i];
        return createTag(
            "td",
            {role: "cell", ...(label && {"data-label": label})},
            {innerHTML},
        );
    })));

    const table = createTag("table", {class: `${fileName}Table`, role: "table"});
    table.append(thead, tbody);
    const wrapper = createTag("div", {class: "tableWrapper"});
    wrapper.append(table);
    homeDiv.append(wrapper);
}

/**
 * @brief Renders a markdown body into `homeDiv`. Its first line must be a `# ` heading,
 * used as the page's title and only `h1`; further headings render as `h2`-`h6` by their
 * nesting, so that a depth skipped in the markdown leaves no gap. Each gets an anchor id.
 *
 * @param {HTMLElement} homeDiv
 * @param {string} fileName
 * @param {string} text
 *
 * @returns {Array<{level: number, id: string, text: string}>} the page's `h2`-`h6` headings,
 *   in order
 */
export function parseAppendText(homeDiv, fileName, text) {
    /* Blank lines are noise between blocks, but significant inside a fenced code block
       (they're part of the code): so fence state must gate the filter, not run after it. */
    let inFence = false;
    const lines = text.split("\n").filter(line => {
        if (isCodeFence(line)) {
            inFence = !inFence;
            return true;
        }
        return inFence || line.trim() !== "";
    });

    const listRegex = /^(\* |- |\d+\) )/;
    let listDiv = null;
    let quoteDiv = null;
    let codeDiv = null;
    /* Consecutive chart blocks share one full-width row instead of each taking the full width on
       its own line; reset to null by every other block kind below, so unrelated charts don't group. */
    let lastChartRow = null;
    const usedIds = new Set();
    // Markdown depths of the headings the current text is nested in, the page's title first.
    const openDepths = [1];
    const outline = [];
    /* Local to this call, not module-level: a previous call's leftover open quote/list would
       otherwise leak into the next page rendered (e.g. a null-deref if its own first line is a quote). */
    let openList = false;
    let openQuote = false;
    let inCodeBlock = false;
    let codeLanguage = null;

    function createListFromText(line, listDiv) {
        if (!openList) {
            openList = true;
            const type = /^\d+\) /.test(line) ? 'ol' : 'ul';
            listDiv = createTag(type, {class: `content-list ${fileName}${type}`});
            homeDiv.append(listDiv);
        }
        line = line.replace(listRegex, "");
        listDiv.append(createTag("li", {}, {innerHTML: line}));
        return listDiv;
    }

    function createQuoteFromText(line, quoteDiv) {
        if (!openQuote) {
            openQuote = true;
            quoteDiv = createTag('blockquote', {class: `${fileName}Blockquote`});
            homeDiv.append(quoteDiv);
        }
        quoteDiv.append(createTag('p', {}, {innerHTML: line.match(quoteRegex)[1]}));
        return quoteDiv;
    }

    let i = 0;
    while (i < lines.length) {
        const line = lines[i];

        if (isCodeFence(line)) {
            if (!inCodeBlock) {
                inCodeBlock = true;
                /* Ends whatever quote/list was open before the fence, like a table/heading does
                   below; otherwise a quote resuming after it would append into the stale one. */
                openList = false;
                openQuote = false;
                lastChartRow = null;
                codeLanguage = line.match(codeFenceRegex)[1];
                const pre = createTag("pre", {class: `${fileName}Pre`});
                codeDiv = createTag("code", codeLanguage ? {class: `language-${codeLanguage}`} : {});
                pre.append(codeDiv);
                homeDiv.append(pre);
            } else {
                inCodeBlock = false;
                const chart = renderChartBlock(codeLanguage, codeDiv.textContent);
                if (chart) {
                    if (lastChartRow) {
                        codeDiv.parentElement.remove();
                    } else {
                        lastChartRow = createTag("div", {class: "chartRow"});
                        codeDiv.parentElement.replaceWith(lastChartRow);
                    }
                    lastChartRow.append(chart);
                } else {
                    lastChartRow = null;
                    /* Only highlight when a language was given: without a `language-*` class,
                       hljs auto-detects, guessing a near-random language on ASCII diagram blocks. */
                    if (codeDiv.className) {
                        window.hljs.highlightElement(codeDiv);
                    }
                }
                codeDiv = null;
            }
            i++;
            continue;
        }
        if (inCodeBlock) {
            codeDiv.append(document.createTextNode(line + "\n"));
            i++;
            continue;
        }
        if (line.trim() === "---") {
            openList = false;
            openQuote = false;
            lastChartRow = null;
            homeDiv.append(createTag("hr", {class: `${fileName}Hr`}));
            i++;
            continue;
        }
        if (line.includes("|") && i + 1 < lines.length && isTableSeparatorRow(lines[i + 1])) {
            openList = false;
            openQuote = false;
            lastChartRow = null;
            const bodyLines = [];
            let j = i + 2;
            while (j < lines.length && lines[j].includes("|") && !isCodeFence(lines[j])) {
                bodyLines.push(lines[j]);
                j++;
            }
            appendTable(line, bodyLines, homeDiv, fileName);
            i = j;
            continue;
        }
        const headingMatch = line.match(headingRegex);
        if (headingMatch) {
            openList = false;
            openQuote = false;
            lastChartRow = null;
            const [, { length: depth }, rawText] = headingMatch;
            const isPageTitle = depth === 1 && usedIds.size === 0;
            if (!isPageTitle) {
                while (openDepths.length > 1 && openDepths.at(-1) >= depth) openDepths.pop();
                openDepths.push(depth);
            }
            const level = Math.min(openDepths.length, 6);
            const headingText = mdToHtmlFormatting(rawText);
            const className = isPageTitle ? `pageTitle ${fileName}Title` : `${fileName}H${level}`;
            const id = uniqueHeadingId(headingText, usedIds);
            homeDiv.append(createTag(`h${level}`, {class: className, id}, {innerHTML: headingText}));
            if (!isPageTitle)
                outline.push({level, id, text: stripMdFormatting(rawText)});
        } else {
            const formatted = mdToHtmlFormatting(line);
            if (quoteRegex.test(formatted)) {
                openList = false;
                lastChartRow = null;
                quoteDiv = createQuoteFromText(formatted, quoteDiv);
            } else if (listRegex.test(formatted)) {
                openQuote = false;
                lastChartRow = null;
                listDiv = createListFromText(formatted, listDiv);
            } else {
                openList = false;
                openQuote = false;
                lastChartRow = null;
                homeDiv.append(createTag('p', {class: `${fileName}P`}, {innerHTML: formatted}));
            }
        }
        i++;
    }

    return outline;
}
