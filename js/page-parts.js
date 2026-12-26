/*
 * Navigation elements of the site: links, breadcrumb and previous/next rows. Navigation
 * actions are received as parameters, so that nothing here imports router.js.
 */
import { appState } from "./state.js";
import { createTag } from "./tags.js";
import { t, tEntityLabel } from "./i18n.js";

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
 * @brief Moves the bottom prev/next row below the child list, which is appended after the page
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
 * @brief Builds a prev/next chapter button as an arrow pinned to its outer edge plus a label
 * that can wrap onto several lines without dragging the arrow along.
 *
 * @param {string} className
 * @param {string} label
 * @param {string} arrow
 * @param {Boolean} arrowFirst true for the previous-chapter button, false for the next one
 * @param {Boolean} announceSectionChange true to add a "new section" tag above the label
 *
 * @returns {HTMLElement}
 */
function createChapterNavButton(className, label, arrow, arrowFirst, announceSectionChange) {
    const button = createTag("button", {class: className});
    const arrowSpan = createTag("span", {class: "chapterNavArrow"}, {textContent: arrow});
    const labelSpan = createTag("span", {class: "chapterNavLabel"});
    if (announceSectionChange)
        labelSpan.append(createTag(
            "span",
            {class: "chapterNavNotice"},
            {textContent: t("newSection")},
        ));
    labelSpan.append(label);
    button.append(...(arrowFirst ? [arrowSpan, labelSpan] : [labelSpan, arrowSpan]));
    return button;
}

/**
 * @brief Builds a chapter page's breadcrumb (category, and subject if any).
 *
 * @param {Object} category
 * @param {Object|null} subject
 * @param {function(string)} onCategory takes a category id
 * @param {function(string, string)} onSubject takes a category id and a subject id
 *
 * @returns {HTMLElement}
 */
export function createBreadcrumb(category, subject, onCategory, onSubject) {
    const nav = createTag("nav", {class: "pageBreadcrumb"});
    const categoryButton = createTag(
        "button",
        {class: "breadcrumbCategory"},
        {textContent: tEntityLabel("categoryLabels", category.id, category.label)},
    );
    categoryButton.addEventListener("click", () => onCategory(category.id));
    nav.append(categoryButton);
    if (subject) {
        nav.append(createTag("span", {class: "breadcrumbSeparator"}, {textContent: "›"}));
        const subjectButton = createTag(
            "button",
            {class: "breadcrumbSubject"},
            {textContent: tEntityLabel("subjectLabels", subject.id, subject.label)},
        );
        subjectButton.addEventListener("click", () => onSubject(category.id, subject.id));
        nav.append(subjectButton);
    }
    return nav;
}

/**
 * @brief Builds the previous/next chapter buttons, stacked and right-aligned.
 *
 * @param {string} pageId
 * @param {{categoryId: string, subjectId: string|null, id: string, label: string}|null}
 *   previousChapter
 * @param {{categoryId: string, subjectId: string|null, id: string, label: string}|null}
 *   nextChapter
 * @param {function(Object)} onOpen takes previousChapter or nextChapter
 *
 * @returns {HTMLElement|null} null if there's neither a previous nor a next chapter
 */
function createChapterNav(pageId, previousChapter, nextChapter, onOpen) {
    if (!previousChapter && !nextChapter) return null;
    const chapterNav = createTag("div", {class: "chapterNav"});
    if (previousChapter) {
        const arrow = document.documentElement.dir === "rtl" ? "→" : "←";
        const prevButton = createChapterNavButton(
            `prevButton ${pageId}PrevButton`,
            previousChapter.label,
            arrow,
            true,
            changesSection(previousChapter),
        );
        prevButton.addEventListener("click", (e) => {
            onOpen(previousChapter);
        })
        chapterNav.append(prevButton);
    }
    if (nextChapter) {
        const arrow = document.documentElement.dir === "rtl" ? "←" : "→";
        const nextButton = createChapterNavButton(
            `nextButton ${pageId}NextButton`,
            nextChapter.label,
            arrow,
            false,
            changesSection(nextChapter),
        );
        nextButton.addEventListener("click", (e) => {
            onOpen(nextChapter);
        })
        chapterNav.append(nextButton);
    }
    return chapterNav;
}

/**
 * @brief Builds and appends the top-of-page nav row (return button, previous/next chapter).
 *
 * @param {HTMLElement} pageDiv
 * @param {string} pageId
 * @param {Boolean} withReturnButton
 * @param {Object|null} previousChapter {categoryId, subjectId, id, label}
 * @param {Object|null} nextChapter {categoryId, subjectId, id, label}
 * @param {function()} onReturn
 * @param {function(Object)} onOpen takes previousChapter or nextChapter
 */
export function createAppendPageNav(
    pageDiv,
    pageId,
    withReturnButton,
    previousChapter,
    nextChapter,
    onReturn,
    onOpen,
) {
    const nav = createTag("div", {class: "pageNav"});
    if (withReturnButton) {
        const arrow = document.documentElement.dir === "rtl" ? "→" : "←";
        const returnButton = createTag(
            "button",
            {class: `returnButton ${pageId}ReturnButton`},
            {textContent: `${arrow} ${t("return")}`},
        );
        returnButton.addEventListener("click", (e) => {
            onReturn();
        })
        nav.append(returnButton);
    }
    const chapterNav = createChapterNav(pageId, previousChapter, nextChapter, onOpen);
    if (chapterNav) nav.append(chapterNav);
    pageDiv.append(nav);
}

/**
 * @brief Appends a second previous/next chapter nav at the very end of the page content, full
 * width (no return button down here), so reaching the next chapter doesn't require scrolling
 * back up to the one at the top.
 *
 * @param {HTMLElement} pageDiv
 * @param {string} pageId
 * @param {Object|null} previousChapter {categoryId, subjectId, id, label}
 * @param {Object|null} nextChapter {categoryId, subjectId, id, label}
 * @param {function(Object)} onOpen takes previousChapter or nextChapter
 */
export function appendBottomChapterNav(pageDiv, pageId, previousChapter, nextChapter, onOpen) {
    const chapterNav = createChapterNav(pageId, previousChapter, nextChapter, onOpen);
    if (!chapterNav) return;
    chapterNav.className = "pageNavBottom";
    pageDiv.append(chapterNav);
}
