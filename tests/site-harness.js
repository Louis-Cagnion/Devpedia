/*
 * The site on a linkedom document: the real router, reader and parser, given the browser
 * globals they read and files taken from disk. Shared by the tests of anchors, links and
 * caret, and by the reading plan fingerprint. One site per process: js/ is loaded only once.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseHTML } from "linkedom";

import { withPlainLabels } from "../js/utils.js";

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const LANGUAGES = ["", "en", "es", "br"];

const ORIGIN = "http://localhost/";

/* Displayed French text holds non-breaking spaces where the data holds plain ones. */
export const plain = text => text.replaceAll("\u00a0", " ");
export const readText = file => fs.readFileSync(path.join(ROOT, file), "utf-8");

export const readStruct = lang =>
    JSON.parse(readText(`structure/struct${lang ? `-${lang}` : ""}.json`)).categories;

/** @brief Relative luminance of a "#rrggbb" colour (WCAG 2.2). */
export function luminance(hex) {
    const [r, g, b] = [1, 3, 5]
        .map(at => parseInt(hex.slice(at, at + 2), 16) / 255)
        .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * @brief Lists every page of a struct that has a file: categories, subjects and chapters.
 *
 * @param {Array} categories struct*.json's `categories`
 *
 * @returns {Array<{categoryId: string, subjectId: string|null, pageId: string,
 *   kind: "category"|"subject"|"chapter", file: string}>} `file` is relative to the content
 *   folder; the home page, without a folder, is not listed
 */
export function listPages(categories) {
    return categories.filter(category => category.folder).flatMap(category => {
        const page = (subjectId, pageId, kind, ...parts) => ({
            categoryId: category.id,
            subjectId,
            pageId,
            kind,
            file: path.posix.join(category.folder, ...parts),
        });
        const chaptersOf = (chapters, subjectId, ...folders) => (chapters ?? []).map(
            chapter => page(subjectId, chapter.id, "chapter", ...folders, `${chapter.id}.md`));
        return [
            page(null, category.id, "category", "description.md"),
            ...chaptersOf(category.chapters, null),
            ...(category.subjects ?? []).flatMap(subject => [
                page(subject.id, subject.id, "subject", subject.folder, `${subject.id}.md`),
                ...chaptersOf(subject.chapters, subject.id, subject.folder),
            ]),
        ];
    });
}

/**
 * @brief Defines the browser globals the site reads, linkedom lacking most of them.
 *
 * @param {Window} window linkedom's
 * @param {Object<string, *>} extra globals that depend on the caller
 */
function installBrowser(window, extra) {
    const { document } = window;
    const synth = {
        getVoices: () => [{}],
        speak() {},
        cancel() {},
        addEventListener() {},
        removeEventListener() {},
    };
    Object.getPrototypeOf(document.createTextNode("")).splitText = function (offset) {
        const rest = document.createTextNode(this.textContent.slice(offset));
        this.textContent = this.textContent.slice(0, offset);
        this.after(rest);
        return rest;
    };
    window.location = new URL(ORIGIN);
    window.speechSynthesis = synth;
    window.hljs = { highlightElement() {} };
    window.matchMedia = () => ({ matches: false, addEventListener() {} });
    window.scrollTo = () => {};
    window.HTMLElement.prototype.scrollIntoView = () => {};
    const globals = {
        window,
        document,
        Node: window.Node,
        speechSynthesis: synth,
        history: { pushState: (_, __, url) => { window.location = new URL(url, ORIGIN); } },
        Audio: class {
            addEventListener() {}
            pause() {}
        },
        navigator: { mediaSession: { setActionHandler() {} } },
        MediaMetadata: class {},
        ...extra,
    };
    for (const [name, value] of Object.entries(globals))
        Object.defineProperty(globalThis, name, { value, configurable: true });
}

/**
 * @brief Loads the site in French and returns the means to drive it.
 *
 * @param {{readMarkdown?: (file: string) => string}} [options] gives the text of a page from
 *   its path under the repository; the file on disk by default
 *
 * @returns {Promise<object>} `fetched` lists the .md paths read since it was last emptied;
 *   `openUrl` opens an address as a visitor coming from outside and returns that list
 */
export async function startSite({ readMarkdown = readText } = {}) {
    const { window } = parseHTML("<html><body></body></html>");
    const storage = new Map();
    const fetched = [];
    installBrowser(window, {
        localStorage: {
            getItem: key => storage.get(key) ?? null,
            setItem: (key, value) => storage.set(key, String(value)),
        },
        sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
        fetch: async url => {
            const file = url.replace(/^\.\//, "").replace(/\?.*$/, "");
            const isPage = file.endsWith(".md");
            if (!isPage && !file.startsWith("structure/")) return { ok: false };
            if (isPage) fetched.push(file);
            const body = isPage ? readMarkdown(file) : readText(file);
            return { ok: true, text: async () => body, json: async () => JSON.parse(body) };
        },
    });
    const { appState } = await import("../js/state.js");
    const { applyDocumentLanguage } = await import("../js/lang.js");
    const { initI18n } = await import("../js/i18n.js");
    const { initSidebars } = await import("../js/sidebar.js");
    const router = await import("../js/router.js");
    const site = {
        window,
        document: window.document,
        appState,
        router,
        fetched,
        readMarkdown,
        /* Every fetch above answers at once: one turn of the event loop ends a render. */
        settle: () => new Promise(resolve => setImmediate(resolve)),
        setLanguage(lang) {
            storage.set("devpedia-lang", lang);
            applyDocumentLanguage(lang);
            appState.lang = lang;
            appState.categories = withPlainLabels(readStruct(lang));
        },
        async openUrl(url) {
            window.location = new URL(url, ORIGIN);
            // loadCategory() skips the page already shown: this forgets which one it is.
            appState.curCategory = "";
            fetched.length = 0;
            router.resumePendingNavigation();
            await site.settle();
            return [...fetched];
        },
    };
    site.setLanguage("");
    await initI18n();
    const { leftSidebar, rightSidebar, menuDiv } = initSidebars(appState.categories);
    const main = window.document.createElement("main");
    window.document.body.append(leftSidebar, main, rightSidebar, menuDiv);
    return site;
}
