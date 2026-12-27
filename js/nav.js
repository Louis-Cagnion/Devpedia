import { loadCategory, resumePendingNavigation } from "./router.js";
import { appState } from "./state.js";
import { createTag } from "./tags.js";
import { fetchFileToTextOrJson, withPlainLabels } from "./utils.js";
import { loadPageArtList } from "./page-art.js";
import { initMenuDrawer, initSidebars, setMenuOpen } from "./sidebar.js";
import { initSearch } from "./search.js";
import { initLanguageSwitcher, getStoredLanguage, applyDocumentLanguage } from "./lang.js";
import { initI18n, t } from "./i18n.js";
import {
    appendWordmark,
    createLoadError,
    focusFrame,
    setTabTitle,
} from "./page-parts.js";
import { errorDetail } from "./graph-errors.js";
import { createIcon } from "./icons.js";

// The only texts written in the code: shown when ui-strings.json itself cannot be loaded.
const FALLBACK_TEXTS = {
    fr: {loadFailed: "La page n'a pas pu être chargée.", retry: "Réessayer"},
    en: {loadFailed: "The page could not be loaded.", retry: "Try again"},
    es: {loadFailed: "No se pudo cargar la página.", retry: "Reintentar"},
    br: {loadFailed: "Não foi possível carregar a página.", retry: "Tentar novamente"},
};

// The width from which css/layout.css shows the side columns.
const WIDE_QUERY = "(min-width: 1100px)";

/**
 * @brief Builds the logo, a link to the home page which a plain click follows in place.
 *
 * @returns {HTMLAnchorElement}
 */
function createLogo() {
    const logo = createTag("a", {class: "logo", href: "./"});
    // One box for the name: a flex logo would split "Dev" from "pedia".
    const name = createTag("span", {class: "logoName"});
    appendWordmark(name);
    logo.append(createIcon("book-open"), name);
    logo.addEventListener("click", (e) => {
        if (e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        loadCategory("acceuil");
    });
    return logo;
}

/**
 * @brief Names the chord that opens the search, as the keyboard of the system prints it.
 *
 * @returns {string}
 */
function searchChord() {
    return /Mac|iPhone|iPad/.test(navigator.platform ?? "") ? "\u2318 K" : "Ctrl + K";
}

/**
 * @brief Builds the search field, the hint of its chord and its list of results.
 *
 * @param {Object} categories
 *
 * @returns {HTMLElement}
 */
function createSearchBox(categories) {
    const box = createTag("div", {class: "searchBox"});
    const searchBar = createTag("input", {
        class: "navBarSearch",
        type: "search",
        name: "search",
        placeholder: t("search"),
        "aria-label": t("search"),
        "aria-keyshortcuts": "Control+K Meta+K",
    });
    // A <label>: a click on the hint reaches the field.
    const field = createTag("label", {class: "searchField"});
    const keys = createTag(
        "kbd",
        {class: "searchKeys", "aria-hidden": "true"},
        {textContent: searchChord()},
    );
    field.append(searchBar, keys);
    box.append(field);
    initSearch(box, searchBar, categories);
    return box;
}

/**
 * @brief Puts the logo, search and language where the width shows them: on the top bar, or at
 * the head of the left column, and moves them when the width changes. The drawer closes when
 * the column shows.
 *
 * @param {HTMLElement[]} controls logo, search box and language switcher
 * @param {HTMLElement} navBar
 * @param {HTMLElement} sidebarHead
 */
function placeControls(controls, navBar, sidebarHead) {
    const wide = window.matchMedia(WIDE_QUERY);
    const place = () => {
        // Moving an element drops its focus.
        const focused = document.activeElement;
        if (wide.matches) {
            setMenuOpen(false);
            sidebarHead.prepend(...controls);
        } else
            navBar.append(...controls);
        if (controls.some(control => control.contains(focused)))
            focused.focus({preventScroll: true});
    };
    place();
    wide.addEventListener("change", place);
}

/**
 * @brief Builds the button of the drawer (cf. initMenuDrawer() in js/sidebar.js).
 *
 * @returns {HTMLButtonElement}
 */
function createMenuButton() {
    const button = createTag(
        "button",
        {class: "NavBarButton", type: "button", "aria-label": t("mainMenu")},
    );
    button.append(createIcon("menu"));
    return button;
}

/**
 * @brief Builds the link that jumps over the bars, first stop of the keyboard on every page.
 *
 * @param {HTMLElement} main
 *
 * @returns {HTMLElement}
 */
function createSkipLink(main) {
    const link = createTag(
        "a",
        {class: "skipLink", href: `#${main.id}`},
        {textContent: t("skipToContent")},
    );
    link.addEventListener("click", (e) => {
        // Following the fragment would fire "popstate", which renders the page again.
        e.preventDefault();
        focusFrame(main);
        main.scrollIntoView({block: "start"});
    });
    return link;
}

/**
 * @brief Generates the navigation bar, the page grid (desktop sidebars around <main>) and the
 * mobile menu, and appends them to the body in the order they are read.
 *
 * @param {Object} categories the category list of what will be in the website
 */
function generateNavBar(categories = []) {
    const main = createMain();
    document.body.append(createSkipLink(main));

    const { leftSidebar, sidebarHead, rightSidebar, menuDiv, floatingBar } =
        initSidebars(categories);
    const navBar = createTag("div", {class: "navBar"});
    const menuButton = createMenuButton();
    navBar.append(menuButton);
    const menuScrim = initMenuDrawer(menuButton);
    const languageSwitcher = createTag("div", {class: "langSwitcher"});
    initLanguageSwitcher(languageSwitcher);
    const controls = [createLogo(), createSearchBox(categories), languageSwitcher];
    placeControls(controls, navBar, sidebarHead);

    const pageGrid = createTag("div", {class: "pageGrid"});
    pageGrid.append(leftSidebar, main, rightSidebar);
    document.body.append(navBar, menuDiv, menuScrim, pageGrid);
    if (floatingBar)
        document.body.append(floatingBar);

    // Lets the sidebars know how tall the navbar is, so they start right below it.
    const setNavBarHeightVar = () => {
        document.documentElement.style.setProperty("--navbar-height", `${navBar.getBoundingClientRect().height}px`);
    };
    setNavBarHeightVar();
    new ResizeObserver(setNavBarHeightVar).observe(navBar);

    /* Same idea for the mobile floating reader bar, so <main> can reserve exactly enough room
       below it -- a fixed guess fell short whenever its buttons wrapped to 2 rows. */
    if (floatingBar) {
        const setFloatingBarHeightVar = () => {
            document.documentElement.style.setProperty("--floating-bar-height", `${floatingBar.getBoundingClientRect().height}px`);
        };
        setFloatingBarHeightVar();
        new ResizeObserver(setFloatingBarHeightVar).observe(floatingBar);
    }
}

/**
 * @brief Creates the frame of the pages.
 *
 * @returns {HTMLElement}
 */
function createMain() {
    // Not a possible heading id: slugify() only makes lower case ones.
    return createTag("main", {class: "pageMain ornateFrame", id: "mainContent"});
}

/**
 * @brief Shows, in an empty frame, that the site could not start.
 *
 * @param {Error} error
 * @param {boolean} hasStrings whether t() can be used
 */
function showStartupError(error, hasStrings) {
    const main = createMain();
    const fallback = FALLBACK_TEXTS[appState.lang || "fr"] ?? FALLBACK_TEXTS.fr;
    const texts = {
        message: hasStrings ? t("loadFailed") : fallback.loadFailed,
        detail: hasStrings ? errorDetail(error) : error.message,
        retryLabel: hasStrings ? t("retry") : fallback.retry,
    };
    main.append(createLoadError(texts, () => {
        main.remove();
        fetchStructJson();
    }));
    document.body.append(main);
    setTabTitle(texts.message);
}

/** @brief Loads the struct and the texts, then builds the site. */
async function fetchStructJson() {
    appState.lang = getStoredLanguage();
    applyDocumentLanguage(appState.lang);
    const structPath = appState.lang ? `./structure/struct-${appState.lang}.json` : "./structure/struct.json";
    const [struct, strings] = await Promise.allSettled(
        [fetchFileToTextOrJson(structPath, 'json'), initI18n(), loadPageArtList()]);
    const failed = [struct, strings].find(result => result.status === "rejected");
    if (failed) {
        showStartupError(failed.reason, strings.status === "fulfilled");
        return;
    }
    appState.categories = withPlainLabels(struct.value.categories);
    generateNavBar(appState.categories);
    resumePendingNavigation();
}

fetchStructJson();
