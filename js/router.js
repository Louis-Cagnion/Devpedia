import { appState } from "./state.js";
import { parseAppendText, parseMdContent } from "./parser.js";
import { createTag } from "./tags.js";
import { fetchFileToTextOrJson, findCategory, findSubject, getContentDir } from "./utils.js";
import { setMenuOpen, setPageOutline, syncSidebars } from "./sidebar.js";
import {
    planReading,
    clearReadingPlan,
    onPlaybackComplete,
    playAutoAdvanceSilence,
    stopAutoAdvanceSilence,
} from "./reader.js";
import { AUTO_ADVANCE_SILENCE_SECONDS } from "./reader-auto-advance-silence.js";
import "./router-media-session.js";
import { resolveNextChapterAcrossSite, resolvePreviousChapterAcrossSite } from "./router-chapter-order.js";
import { t } from "./i18n.js";
import { setIconLabel } from "./icons.js";
import { resolveAcrossLanguages } from "./router-language-fallback.js";
import {
    GRAPH_PAGE_ID,
    GRAPH_URL,
    PENDING_NAV_KEY,
    buildNavUrl,
    isGraphPageShown,
    parseNavParams,
    pushNavUrl,
    replayingUrl,
} from "./nav-url.js";
import { resolveLegacyCategory } from "./legacy-category-redirects.js";
import {
    appendRelatedNotions,
    createGraphPage,
    releaseRelatedNotions,
} from "./graph-block.js";
import {
    appendBottomChapterNav,
    createAppendPageNav,
    createBreadcrumb,
    createLoadError,
    focusFrame,
    setTabTitle,
} from "./page-parts.js";
import { errorDetail } from "./graph-errors.js";
import { addCodeTools } from "./code-copy.js";
import { bindChapterShortcuts } from "./router-chapter-shortcuts.js";
import { attachContentLinkHandler } from "./router-content-links.js";
import { showPageOutline } from "./page-outline.js";
import { decorateHomePage, focusHomeIndex } from "./page-home.js";
import { decorateSectionPage } from "./page-section.js";
import { prependPageArt } from "./page-art.js";

/**
 * @brief Renders the result of {@link resolveAcrossLanguages}, in the active language if found
 * there, otherwise in the fallback language with a translated notice.
 *
 * @param {{lang: string, category: Object, subject: Object|null, chapter: Object|null}} resolved
 */
function renderResolvedTarget({ lang, category, subject, chapter }) {
    if (chapter) {
        const contentDir = getContentDir(lang);
        const path = subject
            ? `./${contentDir}/${category.folder}/${subject.folder}/${chapter.id}.md`
            : `./${contentDir}/${category.folder}/${chapter.id}.md`;
        pushNavUrl(buildNavUrl(category.id, subject?.id ?? null, chapter.id));
        renderChapter(category.id, path, chapter, subject?.id ?? null, category, subject, lang);
    } else if (subject) {
        pushNavUrl(buildNavUrl(category.id, subject.id, subject.id));
        renderSubject(category, subject, lang);
    } else {
        pushNavUrl(buildNavUrl(category.id, null, category.id));
        renderCategory(category, lang);
    }
}

/** @brief Resolves categoryId/subjectId/pageId across languages and renders it, or falls back to the home page. */
function renderAcrossLanguages(categoryId, subjectId, pageId) {
    const render = ++currentRender;
    // Read now: the address of a "Back" or a first load already names the page asked for.
    const inAddress = isInAddress(categoryId, subjectId, pageId);
    const onFailure = error => {
        if (render !== currentRender) return;
        clearCurrentPage();
        clearChapterNeighbors();
        appState.curCategory = categoryId;
        appState.curSubject = subjectId;
        // Not the id of the address, which may hold anything: it names the page's class.
        appState.curPageId = "loadFailure";
        showLoadError(error, () => renderAcrossLanguages(categoryId, subjectId, pageId));
    };
    resolveAcrossLanguages(categoryId, subjectId, pageId).then(resolved => {
        if (render !== currentRender) return;
        const show = () => resolved ? renderResolvedTarget(resolved) : generateHomePage();
        // replayingUrl() has returned by now: it is asked again, for no second entry.
        if (inAddress) replayingUrl(show);
        else show();
    }, onFailure);
}

/** @brief Reports whether the current address leads to this page. */
function isInAddress(categoryId, subjectId, pageId) {
    const target = parseNavParams(window.location.href);
    if (!target || target.view) return false;
    const shown = resolveLegacyCategory(target);
    return buildNavUrl(shown.categoryId, shown.subjectId, shown.pageId)
        === buildNavUrl(categoryId, subjectId, pageId);
}

/**
 * @brief Navigates to whatever `rawTarget` describes: a category's, subject's, or chapter's page.
 * Resolved through {@link resolveLegacyCategory} first, so an old folded-away category id still
 * lands on its new location.
 *
 * @param {{view: "graph"}|{categoryId: string, subjectId: ?string, pageId: string}} rawTarget
 *
 * @returns {boolean} whether navigation happened, directly or (if `categoryId` doesn't exist in
 *   the active language) asynchronously via {@link renderAcrossLanguages}
 */
function navigateToTarget(rawTarget) {
    if (rawTarget.view === "graph") {
        openGraphPage();
        return true;
    }
    const { categoryId, subjectId, pageId } = resolveLegacyCategory(rawTarget);
    const category = findCategory({ id: categoryId });
    if (!category) {
        renderAcrossLanguages(categoryId, subjectId, pageId);
        return true;
    }
    if (pageId === categoryId) {
        loadCategory(categoryId);
    } else if (subjectId && pageId === subjectId) {
        navigateToSubject(categoryId, subjectId);
    } else {
        navigateToChapter(categoryId, subjectId, pageId);
    }
    return true;
}

/**
 * @brief Restores the page saved by lang.js's rememberCurrentPageForLanguageSwitch(), if any,
 * otherwise renders whatever the current URL says, or the home page. Safe to call on every startup.
 */
export function resumePendingNavigation() {
    replayingUrl(() => {
        const raw = sessionStorage.getItem(PENDING_NAV_KEY);
        sessionStorage.removeItem(PENDING_NAV_KEY);
        if (raw) {
            const { categoryId, subjectId, pageId } = resolveLegacyCategory(JSON.parse(raw));
            const category = findCategory({ id: categoryId });
            if (categoryId === "acceuil") {
                generateHomePage();
            } else if (!category) {
                renderAcrossLanguages(categoryId, subjectId, pageId);
            } else if (pageId === categoryId) {
                loadCategory(categoryId);
            } else if (pageId === subjectId) {
                navigateToSubject(categoryId, subjectId);
            } else {
                navigateToChapter(categoryId, subjectId, pageId);
            }
            return;
        }
        const target = parseNavParams(window.location.href);
        if (!target || !navigateToTarget(target))
            generateHomePage();
    });
}

/* The browser's own back/forward buttons -- re-renders whatever the URL now says, without
   pushing a new entry for it since the browser already moved the history position on its own. */
window.addEventListener("popstate", () => {
    replayingUrl(() => {
        const target = parseNavParams(window.location.href);
        if (!target || !navigateToTarget(target)) generateHomePage();
    });
});

function closeMobileMenu() {
    setMenuOpen(false);
}

/* Current chapter's neighbors, kept in sync by renderChapter/clearChapterNeighbors so the
   keyboard and swipe shortcuts can navigate without re-deriving them from the DOM. */
let currentPreviousChapter = null;
let currentNextChapter = null;

function clearChapterNeighbors() {
    currentPreviousChapter = null;
    currentNextChapter = null;
}

/** @brief Sets the neighbors of a category's or subject's own page (appState.cur* already set): the page before and after it in the site's reading order. */
function setIntroPageNeighbors() {
    currentPreviousChapter = resolvePreviousChapterAcrossSite();
    currentNextChapter = resolveNextChapterAcrossSite();
}

/* Chapter auto-advance: reader.js reports only that the plan finished, with no notion of
   navigation itself, so the site-wide "what's next" resolution and the actual page change happen
   here instead. The countdown itself is a silent clip played through reader.js's own audioEl
   (playAutoAdvanceSilence()), not a plain setTimeout: iOS suspends JS timers once the screen
   locks, which used to leave a chapter finished mid-walk never actually advancing until the next
   unlock (Louis, 23/08/2026). */
let autoAdvancePending = false;

/**
 * @brief Removes any on-screen auto-advance notice, everywhere it was shown, and stops a still-
 * pending countdown underneath it. Always removes the notice, even once the countdown has already
 * fired on its own (autoAdvancePending already false there): clearCurrentPage() calls this while
 * rendering the next chapter, right after that same natural firing already cleared the flag, and
 * needs the leftover notice gone from the new page regardless (Louis, 30/08/2026: the banner
 * survived a chapter change instead of disappearing with it).
 */
function cancelAutoAdvance() {
    document.querySelectorAll(".readerAutoAdvanceNotice").forEach(notice => notice.remove());
    if (!autoAdvancePending) return;
    autoAdvancePending = false;
    stopAutoAdvanceSilence();
}

/* {s} carries the plural "s" (or none for 1) -- every language's own ui-strings.json entry
   pluralizes its own "second(s)" word the same way, so one shared marker covers all four. */
function autoAdvanceNoticeText(secondsRemaining) {
    return t("readerAutoAdvanceNotice")
        .replace("{n}", secondsRemaining)
        .replace("{s}", secondsRemaining === 1 ? "" : "s");
}

// Read-aloud reaching the end of a chapter on its own offers to move on to the next one.
onPlaybackComplete(() => {
    const next = resolveNextChapterAcrossSite();
    if (!next) return;
    const notices = [];
    document.querySelectorAll(".readerControl").forEach(control => {
        const notice = createTag("p", { class: "readerAutoAdvanceNotice" });
        setIconLabel(notice, "play", autoAdvanceNoticeText(AUTO_ADVANCE_SILENCE_SECONDS));
        control.append(notice);
        notices.push(notice);
    });
    autoAdvancePending = true;
    playAutoAdvanceSilence(
        () => {
            if (!autoAdvancePending) return; // cancelAutoAdvance() already ran while the silence played
            autoAdvancePending = false;
            navigateToEntry(next);
        },
        secondsRemaining => notices.forEach(notice => {
            setIconLabel(notice, "play", autoAdvanceNoticeText(secondsRemaining));
        })
    );
});

// Any interaction with either reader control (desktop/mobile) cancels a pending auto-advance.
document.addEventListener("click", e => {
    if (e.target.closest(".readerControl")) cancelAutoAdvance();
});

bindChapterShortcuts(
    () => ({previous: currentPreviousChapter, next: currentNextChapter}),
    navigateToEntry,
);

// Number of the last page asked for: what arrives after a later request is dropped.
let currentRender = 0;

/** @brief Removes the displayed page, if any, and returns the new render's number. */
function clearCurrentPage() {
    cancelAutoAdvance();
    // Forgotten, not only stopped: a media key would read the removed page while loading.
    clearReadingPlan();
    const currentDiv = document.querySelector(`.${appState.curPageId}Div`);
    if (currentDiv) {
        releaseRelatedNotions(currentDiv);
        currentDiv.remove();
    }
    return ++currentRender;
}

/**
 * @brief Makes a rendered markdown body navigable with a text caret (click to place it, arrow
 * keys to move it, character by character through links too) like in a text editor, while
 * forbidding any actual edit. `beforeinput` covers every content-changing path in one place
 * (typing, IME, paste, cut, drag-move, delete), so no per-key handling is needed. Links keep
 * activating on a plain click via attachContentLinkHandler(), since a contenteditable ancestor
 * otherwise suppresses their own native click behavior.
 *
 * @param {HTMLElement} bodyDiv
 */
function makeBodyCaretNavigable(bodyDiv) {
    bodyDiv.contentEditable = "true";
    bodyDiv.spellcheck = false;
    bodyDiv.addEventListener("beforeinput", (e) => e.preventDefault());
}

/**
 * @brief Renders a markdown page's full content (notice, breadcrumb, nav, body, chapter nav)
 * into a new page div and asks for its reading plan.
 *
 * @param {string} textInfos
 * @param {string} pageId
 * @param {{categoryId: string, subjectId: string|null, id: string, label: string}|null} [previousChapter]
 * @param {{categoryId: string, subjectId: string|null, id: string, label: string}|null} [nextChapter]
 * @param {HTMLElement|null} [breadcrumb]
 * @param {string|null} [notice] shown when this page had to be substituted from another language
 * @param {string|null} [extraClass] extra class on the page div (e.g. "chapterPage" for a stylized background)
 * @param {function(HTMLElement)|null} [decorate] changes the page div before it is read
 *
 * @returns {HTMLElement} the page div
 */
function generatePageContent(
    textInfos,
    pageId,
    previousChapter = null,
    nextChapter = null,
    breadcrumb = null,
    notice = null,
    extraClass = null,
    decorate = null,
) {
    const text = parseMdContent(textInfos);
    const pageDiv = createTag("div", {class: `page${extraClass ? " " + extraClass : ""} ${pageId}Div`});
    if (notice)
        pageDiv.append(createTag("div", {class: "pageFallbackNotice"}, {textContent: notice}));
    if (breadcrumb)
        pageDiv.append(breadcrumb);
    createAppendPageNav(pageDiv, pageId, previousChapter, nextChapter, navigateToEntry);
    const bodyDiv = createTag("div", {class: "pageBody"});
    pageDiv.append(bodyDiv);
    const outline = parseAppendText(bodyDiv, pageId, text);
    makeBodyCaretNavigable(bodyDiv);
    appendBottomChapterNav(pageDiv, pageId, previousChapter, nextChapter, navigateToEntry);
    attachContentLinkHandler(pageDiv, navigateToTarget);
    document.querySelector("main").append(pageDiv);
    decorate?.(pageDiv);
    setTabTitle(pageDiv.querySelector(".pageTitle")?.textContent);
    setPageOutline(outline);
    syncSidebars();
    showPageOutline(pageDiv, outline);
    planReading(pageDiv);
    addCodeTools(pageDiv);
    return pageDiv;
}

/**
 * @brief Shows in the frame, in place of the page asked for, why it could not be loaded.
 *
 * @param {Error} error
 * @param {function()} onRetry asks for the same page again
 */
function showLoadError(error, onRetry) {
    const main = document.querySelector("main");
    const pageDiv = createTag("div", {class: `page loadErrorPage ${appState.curPageId}Div`});
    const texts = {
        message: t("loadFailed"),
        detail: errorDetail(error),
        retryLabel: t("retry"),
    };
    pageDiv.append(createLoadError(texts, () => {
        focusFrame(main);
        // The address already names this page: no second history entry.
        replayingUrl(onRetry);
    }));
    main.append(pageDiv);
    setTabTitle(texts.message);
    setPageOutline([]);
    syncSidebars();
    showPageOutline(pageDiv, []);
}

/**
 * @brief Reads the file of the page being rendered.
 *
 * @param {string} path
 * @param {number} render number given by clearCurrentPage()
 * @param {function()} onRetry renders the page again
 *
 * @returns {Promise<string|null>} null when there is nothing left to render: another page was
 *   asked for meanwhile, or the failure is shown
 */
async function fetchPage(path, render, onRetry) {
    try {
        const text = await fetchFileToTextOrJson(path, 'text');
        return render === currentRender ? text : null;
    } catch (error) {
        if (render !== currentRender) return null;
        console.warn(error);
        // The neighbors are still those of the page left.
        clearChapterNeighbors();
        showLoadError(error, onRetry);
        return null;
    }
}

/** @brief Renders the home page. Pushes a bare URL (no query params) rather than buildNavUrl()'s usual "?c=...", since "acceuil" isn't a real struct.json entry. */
export async function generateHomePage() {
    const render = clearCurrentPage();
    clearChapterNeighbors();
    appState.curCategory = 'acceuil';
    appState.curSubject = null;
    appState.curPageId = 'acceuil';
    pushNavUrl(window.location.pathname);
    const path = `./${getContentDir()}/acceuil.md`;
    const homeInfos = await fetchPage(path, render, generateHomePage);
    if (homeInfos === null) return;
    generatePageContent(
        homeInfos,
        'acceuil',
        null,
        null,
        null,
        null,
        "homePage",
        pageDiv => decorateHomePage(pageDiv, {
            onChapter: navigateToChapter,
            onCategory: loadCategory,
            onGraph: openGraphPage,
        }),
    );
}

/** @brief Brings the reader to the index of the home page, opening that page if needed. */
export async function exploreKnowledge() {
    closeMobileMenu();
    if (!document.querySelector("main .homeIndex")) await generateHomePage();
    focusHomeIndex();
}

/**
 * @brief Returns the translated substitution notice for a page rendered in a fallback language.
 *
 * @param {string} lang language a page is about to be rendered in
 *
 * @returns {string|null} null if `lang` is the active language
 */
function fallbackNoticeFor(lang) {
    return lang !== appState.lang ? t("pageFallbackNotice") : null;
}

/**
 * @brief Renders a chapter page (leaf content, belonging to a subject or a flat category).
 *
 * @param {string} categoryId
 * @param {string} path path to the chapter's markdown file
 * @param {Object} chapter
 * @param {string} [subjectId] the subject this chapter belongs to, if any
 * @param {Object|null} [resolvedCategory] pre-resolved category (cf. {@link resolveAcrossLanguages})
 * @param {Object|null} [resolvedSubject] pre-resolved subject, same as `resolvedCategory`
 * @param {string} [lang] the language `path` was built for
 */
async function renderChapter(categoryId, path, chapter, subjectId = null, resolvedCategory = null, resolvedSubject = null, lang = appState.lang) {
    const render = clearCurrentPage();
    appState.curCategory = categoryId;
    appState.curSubject = subjectId;
    appState.curPageId = chapter.id;
    const chapterInfos = await fetchPage(path, render, () => renderChapter(
        categoryId, path, chapter, subjectId, resolvedCategory, resolvedSubject, lang));
    if (chapterInfos === null) return;
    const category = resolvedCategory ?? findCategory({id: categoryId});
    const subject = subjectId ? (resolvedSubject ?? findSubject(category, subjectId)) : null;
    const chapters = (subject ? subject.chapters : category.chapters) ?? [];
    const curIndex = chapters.findIndex(c => c.id === chapter.id);
    const previousChapter = chapters[curIndex - 1];
    const nextChapter = chapters[curIndex + 1];
    /* At a section's first/last chapter, fall back to the adjacent section's own last/first
       chapter (Louis, 23/08/2026: wanted a way to move on without going back to the subject
       list) instead of leaving the button off entirely -- appState.cur* is already set to this
       chapter above, so resolve*ChapterAcrossSite() resolves relative to it correctly. */
    currentPreviousChapter = previousChapter
        ? {kind: "chapter", categoryId, subjectId, id: previousChapter.id, label: previousChapter.label}
        : resolvePreviousChapterAcrossSite();
    currentNextChapter = nextChapter
        ? {kind: "chapter", categoryId, subjectId, id: nextChapter.id, label: nextChapter.label}
        : resolveNextChapterAcrossSite();
    const pageDiv = generatePageContent(
        chapterInfos,
        chapter.id,
        currentPreviousChapter,
        currentNextChapter,
        createBreadcrumb(category, subject, chapter, loadCategory, navigateToSubject),
        fallbackNoticeFor(lang),
        "chapterPage",
    );
    prependPageArt(pageDiv, [categoryId, subjectId, chapter.id].filter(Boolean).join("/"));
    appendRelatedNotions(pageDiv, {categoryId, subjectId, pageId: chapter.id});
}

/**
 * @brief Binds the layout of a category's or subject's page to the pages its index opens.
 *
 * @param {Object} category
 * @param {Object|null} subject null for the category's own page
 * @param {string} lang language of every page opened from this one
 *
 * @returns {function(HTMLElement)} for generatePageContent()'s `decorate`
 */
function sectionDecorator(category, subject, lang) {
    return pageDiv => decorateSectionPage(pageDiv, {
        category,
        subject,
        onSubject: one => renderResolvedTarget({lang, category, subject: one, chapter: null}),
        onChapter: chapter => renderResolvedTarget({lang, category, subject, chapter}),
    });
}

/**
 * @brief Renders a subject page: its own description plus the list of its chapters.
 *
 * @param {Object} category
 * @param {Object} subject
 * @param {string} [lang] language to render in, propagated to every chapter reachable from this page
 */
async function renderSubject(category, subject, lang = appState.lang) {
    const render = clearCurrentPage();
    appState.curCategory = category.id;
    appState.curSubject = subject.id;
    appState.curPageId = subject.id;
    setIntroPageNeighbors();
    const contentDir = getContentDir(lang);
    const path = `./${contentDir}/${category.folder}/${subject.folder}/${subject.id}.md`;
    const subjectInfos = await fetchPage(
        path, render, () => renderSubject(category, subject, lang));
    if (subjectInfos === null) return;
    generatePageContent(
        subjectInfos,
        subject.id,
        currentPreviousChapter,
        currentNextChapter,
        createBreadcrumb(category, subject, null, loadCategory, navigateToSubject),
        fallbackNoticeFor(lang),
        "sectionPage subjectPage",
        sectionDecorator(category, subject, lang),
    );
}

/**
 * @brief Renders a category page: its description plus its subjects, or its chapters when the
 * category has no subjects.
 *
 * @param {Object} category
 * @param {string} [lang] language to render in, propagated the same way {@link renderSubject} does
 */
async function renderCategory(category, lang = appState.lang) {
    const render = clearCurrentPage();
    appState.curCategory = category.id;
    appState.curSubject = null;
    appState.curPageId = category.id;
    setIntroPageNeighbors();
    const contentDir = getContentDir(lang);
    const path = `./${contentDir}/${category.folder}/description.md`;
    const pageInfos = await fetchPage(path, render, () => renderCategory(category, lang));
    if (pageInfos === null) return;
    generatePageContent(
        pageInfos,
        category.id,
        currentPreviousChapter,
        currentNextChapter,
        createBreadcrumb(category, null, null, loadCategory, navigateToSubject),
        fallbackNoticeFor(lang),
        "sectionPage categoryPage",
        sectionDecorator(category, null, lang),
    );
}

/** @brief Opens the page of the global graph. No-op if it's already the one displayed. */
export function openGraphPage() {
    // Closing the menu hides the focused link, which would drop the focus on <body>.
    const fromMenu = document.querySelector(".menuDiv").contains(document.activeElement);
    closeMobileMenu();
    if (!isGraphPageShown()) showNewGraphPage();
    if (!fromMenu) return;
    const title = document.querySelector(`.${GRAPH_PAGE_ID}Div .pageTitle`);
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
}

/** @brief Replaces the displayed page with the one of the global graph. */
function showNewGraphPage() {
    pushNavUrl(GRAPH_URL);
    clearCurrentPage();
    clearChapterNeighbors();
    appState.curCategory = GRAPH_PAGE_ID;
    appState.curSubject = null;
    appState.curPageId = GRAPH_PAGE_ID;
    const pageDiv = createGraphPage(GRAPH_PAGE_ID);
    attachContentLinkHandler(pageDiv, navigateToTarget);
    document.querySelector("main").append(pageDiv);
    setTabTitle(t("graphPageTitle"));
    setPageOutline([]);
    syncSidebars();
    showPageOutline(pageDiv, []);
    window.scrollTo(0, 0);
}

/**
 * @brief Loads the category matching `categoryId`. No-op if it's already the one displayed.
 *
 * @param {string} categoryId
 */
export function loadCategory(categoryId) {
    closeMobileMenu();
    if (categoryId === appState.curCategory && categoryId === appState.curPageId
        && !document.querySelector("main .loadErrorPage"))
        return ;
    if (categoryId === 'acceuil') {
        generateHomePage();
        return;
    }
    const category = findCategory({id: categoryId});
    if (!category) {
        // Reached from the breadcrumb of a cross-language fallback page that doesn't exist here either.
        renderAcrossLanguages(categoryId, null, categoryId);
        return;
    }
    pushNavUrl(buildNavUrl(categoryId, null, categoryId));
    renderCategory(category);
}

/**
 * @brief Navigates directly to a subject's page. Used by the sidebar tree.
 *
 * @param {string} categoryId
 * @param {string} subjectId
 */
export function navigateToSubject(categoryId, subjectId) {
    closeMobileMenu();
    const category = findCategory({id: categoryId});
    const subject = category && findSubject(category, subjectId);
    if (!subject) {
        renderAcrossLanguages(categoryId, subjectId, subjectId);
        return;
    }
    pushNavUrl(buildNavUrl(categoryId, subjectId, subjectId));
    renderSubject(category, subject);
}

/**
 * @brief Navigates directly to a chapter's page. Used by the sidebar tree.
 *
 * @param {string} categoryId
 * @param {string} [subjectId] the subject this chapter belongs to, if any
 * @param {string} chapterId
 */
export function navigateToChapter(categoryId, subjectId, chapterId) {
    closeMobileMenu();
    const category = findCategory({id: categoryId});
    const subject = subjectId ? category && findSubject(category, subjectId) : null;
    const chapter = subjectId ? subject?.chapters.find(c => c.id === chapterId) : category?.chapters.find(c => c.id === chapterId);
    if (!chapter) {
        renderAcrossLanguages(categoryId, subjectId, chapterId);
        return;
    }
    pushNavUrl(buildNavUrl(categoryId, subjectId, chapterId));
    if (subjectId) {
        renderChapter(categoryId, `./${getContentDir()}/${category.folder}/${subject.folder}/${chapter.id}.md`, chapter, subjectId);
    } else {
        renderChapter(categoryId, `./${getContentDir()}/${category.folder}/${chapter.id}.md`, chapter);
    }
}

/**
 * @brief Opens a page of the site's reading order: a category's or subject's own page, or a chapter.
 *
 * @param {{kind: "category"|"subject"|"chapter", categoryId: string, subjectId: string|null, id: string}} entry
 */
function navigateToEntry(entry) {
    if (entry.kind === "category") loadCategory(entry.categoryId);
    else if (entry.kind === "subject") navigateToSubject(entry.categoryId, entry.subjectId);
    else navigateToChapter(entry.categoryId, entry.subjectId, entry.id);
}
