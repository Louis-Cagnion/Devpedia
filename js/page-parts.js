/*
 * Navigation elements of the site: links, breadcrumb and previous/next rows. Navigation
 * actions are received as parameters, so that nothing here imports router.js.
 */
import { appState } from "./state.js";
import { createTag } from "./tags.js";
import { t, tEntityLabel } from "./i18n.js";
import { createIcon } from "./icons.js";
import { buildNavUrl } from "./nav-url.js";

const SITE_NAME = "Devpedia";

/**
 * @brief Names the browser tab after the page shown: "Page, Devpedia", or the name of the
 * site alone when the page bears it.
 *
 * @param {string} [name] title of the page, or a message ending with a full stop
 */
export function setTabTitle(name = "") {
    const page = name.replace(/\.$/, "");
    document.title = page && page !== SITE_NAME ? `${page}, ${SITE_NAME}` : SITE_NAME;
}

/**
 * @brief Writes the two-coloured name of the site at the end of an element.
 *
 * @param {HTMLElement} element
 */
export function appendWordmark(element) {
    element.append("Dev", createTag("span", {class: "logoEnd"}, {textContent: "pedia"}));
}

/**
 * @brief Empties the title of a page for the caller to write it anew, keeping its id. A text
 * without title, as when its file is missing, receives one.
 *
 * @param {HTMLElement} pageDiv
 * @param {string} className added to the title
 *
 * @returns {HTMLHeadingElement}
 */
export function resetTitle(pageDiv, className) {
    let title = pageDiv.querySelector(".pageTitle");
    if (!title) {
        title = createTag("h1", {class: "pageTitle"});
        pageDiv.querySelector(".pageBody").prepend(title);
    }
    title.classList.add(className);
    title.replaceChildren();
    return title;
}

/**
 * @brief Builds a real link which a plain click follows in place. A modified or middle click
 * is left to the browser, which opens the address.
 *
 * @param {string} href address of the page
 * @param {function()} onOpen
 * @param {Object<string, string>} [attributes]
 *
 * @returns {HTMLAnchorElement}
 */
export function createNavLink(href, onOpen, attributes = {}) {
    const link = createTag("a", {href, ...attributes});
    link.addEventListener("click", (e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onOpen();
    });
    return link;
}

/**
 * @brief Moves the bottom prev/next row below the index, which is appended after the page
 * content was generated.
 *
 * @param {HTMLElement} pageDiv
 */
export function moveBottomNavToEnd(pageDiv) {
    const bottomNav = pageDiv.querySelector(".pageNavBottom");
    if (bottomNav) pageDiv.append(bottomNav);
}

/**
 * @brief Reports whether opening `target` leaves the category or subject currently displayed.
 *
 * @param {{categoryId: string, subjectId: string|null}} target
 *
 * @returns {Boolean}
 */
function changesSection(target) {
    return target.categoryId !== appState.curCategory
        || target.subjectId !== appState.curSubject;
}

/**
 * @brief Builds a prev/next link: an arrow pinned to its outer edge plus, in a block which
 * wraps on its own, the kind of the target above its title.
 *
 * @param {string} pageId
 * @param {{kind: string, categoryId: string, subjectId: string|null, id: string,
 *   label: string}} entry
 * @param {Boolean} isPrevious
 * @param {function(Object)} onOpen takes `entry`
 *
 * @returns {HTMLAnchorElement}
 */
function createChapterNavLink(pageId, entry, isPrevious, onOpen) {
    const side = isPrevious ? "prev" : "next";
    const link = createNavLink(
        buildNavUrl(entry.categoryId, entry.subjectId, entry.id),
        () => onOpen(entry),
        {class: `${side}Button ${pageId}${isPrevious ? "Prev" : "Next"}Button`},
    );
    const pointsLeft = isPrevious !== (document.documentElement.dir === "rtl");
    const arrow = createTag("span", {class: "chapterNavArrow", "aria-hidden": "true"});
    arrow.append(createIcon(pointsLeft ? "arrow-left" : "arrow-right"));
    const label = createTag("span", {class: "chapterNavLabel"});
    if (changesSection(entry))
        label.append(createTag(
            "span",
            {class: "chapterNavNotice"},
            {textContent: t("newSection")},
        ));
    const kind = entry.kind === "chapter" ? "Chapter" : "Page";
    label.append(
        createTag(
            "span",
            {class: "chapterNavKind"},
            {textContent: t(`${isPrevious ? "previous" : "next"}${kind}`)},
        ),
        createTag("span", {class: "chapterNavTitle"}, {textContent: entry.label}),
    );
    link.append(...(isPrevious ? [arrow, label] : [label, arrow]));
    return link;
}

/**
 * @brief Builds one item of the breadcrumb, after a separator unless it is the first.
 *
 * @param {Node} content a link, or the name of the current page
 * @param {Boolean} isFirst
 *
 * @returns {HTMLLIElement}
 */
function createBreadcrumbItem(content, isFirst) {
    const item = createTag("li");
    if (!isFirst) {
        const separator = createIcon("chevron-right");
        separator.classList.add("breadcrumbSeparator");
        item.append(separator);
    }
    item.append(content);
    return item;
}

/**
 * @brief Builds the breadcrumb: home, category, subject if any, then the current page, which
 * is the last of those given and no link.
 *
 * @param {Object} category
 * @param {Object|null} subject
 * @param {Object|null} chapter
 * @param {function(string)} onCategory takes a category id, "acceuil" for the home page
 * @param {function(string, string)} onSubject takes a category id and a subject id
 *
 * @returns {HTMLElement}
 */
export function createBreadcrumb(category, subject, chapter, onCategory, onSubject) {
    const crumbs = [
        {label: t("home"), href: "./", onOpen: () => onCategory("acceuil")},
        {
            label: tEntityLabel("categoryLabels", category.id, category.label),
            href: buildNavUrl(category.id, null, category.id),
            onOpen: () => onCategory(category.id),
        },
    ];
    if (subject)
        crumbs.push({
            label: tEntityLabel("subjectLabels", subject.id, subject.label),
            href: buildNavUrl(category.id, subject.id, subject.id),
            onOpen: () => onSubject(category.id, subject.id),
        });
    if (chapter) crumbs.push({label: chapter.label});

    const list = createTag("ol");
    crumbs.forEach(({label, href, onOpen}, index) => {
        const isCurrent = index === crumbs.length - 1;
        const content = isCurrent
            ? createTag("span", {"aria-current": "page"})
            : createNavLink(href, onOpen);
        if (index === 0) content.append(createIcon("house"));
        content.append(createTag("span", {}, {textContent: label}));
        list.append(createBreadcrumbItem(content, index === 0));
    });
    const nav = createTag("nav", {class: "pageBreadcrumb", "aria-label": t("breadcrumb")});
    nav.append(list);
    return nav;
}

/**
 * @brief Builds the previous/next links of a page.
 *
 * @param {string} pageId
 * @param {{kind: string, categoryId: string, subjectId: string|null, id: string,
 *   label: string}|null} previousChapter
 * @param {{kind: string, categoryId: string, subjectId: string|null, id: string,
 *   label: string}|null} nextChapter
 * @param {function(Object)} onOpen takes previousChapter or nextChapter
 *
 * @returns {HTMLElement|null} null if there's neither a previous nor a next chapter
 */
function createChapterNav(pageId, previousChapter, nextChapter, onOpen) {
    if (!previousChapter && !nextChapter) return null;
    const chapterNav = createTag("div", {class: "chapterNav"});
    if (previousChapter)
        chapterNav.append(createChapterNavLink(pageId, previousChapter, true, onOpen));
    if (nextChapter)
        chapterNav.append(createChapterNavLink(pageId, nextChapter, false, onOpen));
    return chapterNav;
}

/**
 * @brief Builds and appends the top-of-page previous/next row, which a phone does not show.
 *
 * @param {HTMLElement} pageDiv
 * @param {string} pageId
 * @param {Object|null} previousChapter {kind, categoryId, subjectId, id, label}
 * @param {Object|null} nextChapter {kind, categoryId, subjectId, id, label}
 * @param {function(Object)} onOpen takes previousChapter or nextChapter
 */
export function createAppendPageNav(pageDiv, pageId, previousChapter, nextChapter, onOpen) {
    const chapterNav = createChapterNav(pageId, previousChapter, nextChapter, onOpen);
    if (!chapterNav) return;
    const nav = createTag("div", {class: "pageNav"});
    nav.append(chapterNav);
    pageDiv.append(nav);
}

/**
 * @brief Appends a second previous/next chapter nav at the very end of the page content, full
 * width, so reaching the next chapter doesn't require scrolling back up to the one at the top.
 *
 * @param {HTMLElement} pageDiv
 * @param {string} pageId
 * @param {Object|null} previousChapter {kind, categoryId, subjectId, id, label}
 * @param {Object|null} nextChapter {kind, categoryId, subjectId, id, label}
 * @param {function(Object)} onOpen takes previousChapter or nextChapter
 */
export function appendBottomChapterNav(pageDiv, pageId, previousChapter, nextChapter, onOpen) {
    const chapterNav = createChapterNav(pageId, previousChapter, nextChapter, onOpen);
    if (!chapterNav) return;
    chapterNav.className = "pageNavBottom";
    pageDiv.append(chapterNav);
}

/**
 * @brief Builds what the frame shows instead of a content which could not be loaded. Its
 * texts are given: at startup those of ui-strings.json may be the ones missing.
 *
 * @param {{message: string, detail: string, retryLabel: string}} texts
 * @param {function()} onRetry
 *
 * @returns {HTMLElement} an alert, which screen readers announce once inserted
 */
export function createLoadError({message, detail, retryLabel}, onRetry) {
    const box = createTag("div", {class: "loadError", role: "alert"});
    const button = createTag(
        "button",
        {class: "returnButton", type: "button"},
        {textContent: retryLabel},
    );
    button.addEventListener("click", onRetry);
    box.append(
        createTag("p", {}, {textContent: message}),
        createTag("p", {class: "loadErrorDetail"}, {textContent: detail}),
        button,
    );
    return box;
}

/**
 * @brief Gives the focus to the frame, as the retry button is about to be removed.
 *
 * @param {HTMLElement} main
 */
export function focusFrame(main) {
    // Focusable for this one jump: otherwise a click between two texts would focus <main>.
    main.setAttribute("tabindex", "-1");
    main.addEventListener("blur", () => main.removeAttribute("tabindex"), {once: true});
    main.focus({preventScroll: true});
}
