import { loadCategory, resumePendingNavigation } from "./router.js";
import { appState } from "./state.js";
import { createTag } from "./tags.js";
import { fetchFileToTextOrJson, withPlainLabels } from "./utils.js";
import { initMenuDrawer, initSidebars, setMenuOpen } from "./sidebar.js";
import { initSearch } from "./search.js";
import { initLanguageSwitcher, getStoredLanguage, applyDocumentLanguage } from "./lang.js";
import { initI18n, t } from "./i18n.js";

// The width from which css/layout.css shows the side columns.
const WIDE_QUERY = "(min-width: 1100px)";

/**
 * @brief Builds the logo, a link to the home page which a plain click follows in place.
 *
 * @returns {HTMLAnchorElement}
 */
function createLogo() {
    const logo = createTag("a", {class: "logo", href: "./"});
    logo.append("Dev", createTag("span", {class: "logoEnd"}, {textContent: "pedia"}));
    logo.addEventListener("click", (e) => {
        if (e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (appState.curCategory !== "acceuil")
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
    return createTag(
        "button",
        {class: "NavBarButton", type: "button", "aria-label": t("mainMenu")},
        {textContent: "\u2630"},
    );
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
        // Focusable for this one jump: otherwise a click between two texts would focus <main>.
        main.setAttribute("tabindex", "-1");
        main.addEventListener("blur", () => main.removeAttribute("tabindex"), {once: true});
        main.focus({preventScroll: true});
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
    // Not a possible heading id: slugify() only makes lower case ones.
    const main = createTag("main", {class: "pageMain ornateFrame", id: "mainContent"});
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

async function fetchStructJson() {
    appState.lang = getStoredLanguage();
    applyDocumentLanguage(appState.lang);
    const structPath = appState.lang ? `./structure/struct-${appState.lang}.json` : "./structure/struct.json";
    const [dataJson] = await Promise.all([fetchFileToTextOrJson(structPath, 'json'), initI18n()]);
    appState.categories = withPlainLabels(dataJson.categories);
    generateNavBar(appState.categories);
    resumePendingNavigation();
}

fetchStructJson();