import { createTag } from "./tags.js";
import { fetchFileToTextOrJson } from "./utils.js";
import { rememberCurrentPageForLanguageSwitch } from "./nav-url.js";
import { createIcon } from "./icons.js";

const STORAGE_KEY = "devpedia-lang";
const FRENCH_OPTION = { code: "", label: "Français" };

// Among the languages this site targets, only Arabic is written right-to-left.
const RTL_LANGUAGE_CODES = new Set(["ar"]);

/* A site language `code` is used directly as the BCP-47 `<html lang>` value when it already is
   one. "br" isn't (BCP-47 has no such tag, "br" is Breton) -- without this, the TTS voice lookup
   in js/reader.js can't match a Brazilian Portuguese voice against it. */
const BCP47_OVERRIDES = { br: "pt-BR" };

/**
 * @brief Sets `<html lang>` and `<html dir>` to match the active language, so the browser,
 * screen readers, and TTS apply the right script direction and voice.
 *
 * @param {string} langCode "" for French, or one of structure/languages.json's codes
 */
export function applyDocumentLanguage(langCode) {
    document.documentElement.lang = BCP47_OVERRIDES[langCode] ?? (langCode || "fr");
    document.documentElement.dir = RTL_LANGUAGE_CODES.has(langCode) ? "rtl" : "ltr";
}

/** @brief Returns the language code stored from a previous visit, or "" (French). */
export function getStoredLanguage() {
    return localStorage.getItem(STORAGE_KEY) ?? "";
}

/**
 * @brief Returns French plus every language with a translation.
 *
 * @returns {Array<{code: string, label: string}>}
 */
async function fetchAvailableLanguages() {
    try {
        const languages = await fetchFileToTextOrJson("./structure/languages.json", "json");
        return [FRENCH_OPTION, ...languages];
    } catch {
        return [FRENCH_OPTION];
    }
}

/**
 * @brief Builds the "Langue" button + dropdown, hidden if no translation exists
 * yet. Selecting a language stores it and reloads the page to restart cleanly in it.
 *
 * @param {HTMLElement} container positioned-relative element the dropdown attaches to
 */
export async function initLanguageSwitcher(container) {
    const languages = await fetchAvailableLanguages();
    if (languages.length <= 1)
        return;

    const currentCode = getStoredLanguage();
    const currentLabel = languages.find(l => l.code === currentCode)?.label ?? "Français";
    const button = createTag("button", { class: "langButton" }, { title: "Language / Langue" });
    const label = createTag("span", { class: "langLabel" }, { textContent: currentLabel });
    button.append(createIcon("globe"), label);
    const dropdown = createTag("ul", { class: "langDropdown" });
    languages.forEach(language => {
        const li = createTag("li");
        const optionButton = createTag("button", {
            class: `langOption${language.code === currentCode ? " current" : ""}`
        }, { textContent: language.label });
        optionButton.addEventListener("click", () => {
            if (language.code === currentCode)
                return;
            localStorage.setItem(STORAGE_KEY, language.code);
            rememberCurrentPageForLanguageSwitch();
            location.reload();
        });
        li.append(optionButton);
        dropdown.append(li);
    });

    button.addEventListener("click", () => dropdown.classList.toggle("visible"));
    document.addEventListener("click", (e) => {
        if (!container.contains(e.target))
            dropdown.classList.remove("visible");
    });

    container.append(button);
    container.append(dropdown);
}
