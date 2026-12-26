import { createTag } from "./tags.js";
import { t } from "./i18n.js";
import { createIcon, setIconLabel } from "./icons.js";
import {
    SPEECH_SUPPORTED,
    hasUsableVoice,
    startReading,
    startFromVisible,
    replayParagraph,
    previousParagraph,
    nextParagraph,
    triggerPrimaryAction,
    setReaderRate,
    READER_RATES,
    onStatusChange,
} from "./reader.js";

// The icon of each label of the reader, a key of structure/ui-strings.json.
const LABEL_ICONS = {
    readerListen: "volume-2",
    readerRestart: "skip-back",
    readerPreviousParagraph: "rewind",
    readerNextParagraph: "fast-forward",
    readerReplay: "rotate-ccw",
    readerPause: "pause",
    readerResume: "play",
    readerContinue: "play",
    readerUnavailable: "volume-x",
};

/**
 * @brief Writes one label of the reader in an element, its icon first.
 *
 * @param {Element} element
 * @param {string} key a key of LABEL_ICONS
 */
function setLabel(element, key) {
    setIconLabel(element, LABEL_ICONS[key], t(key));
}

/**
 * @brief Builds one button of the control.
 *
 * @param {string} className its own class, "returnButton" comes with it
 * @param {string} [key] a key of LABEL_ICONS; without it the button is left empty
 *
 * @returns {HTMLButtonElement}
 */
function createButton(className, key) {
    const button = createTag("button", { class: `returnButton ${className}` });
    if (key) setLabel(button, key);
    return button;
}

/* What the bar of a phone leaves out, listed in its "more" menu: the label, the action, and
   whether it shows while reading or at rest. */
const MORE_ACTIONS = [
    { key: "readerRestart", action: startReading, whileReading: false },
    { key: "readerPreviousParagraph", action: previousParagraph, whileReading: true },
    { key: "readerNextParagraph", action: nextParagraph, whileReading: true },
    { key: "readerReplay", action: replayParagraph, whileReading: true },
];

/**
 * @brief Builds the button and menu holding MORE_ACTIONS. Escape, a click beside it and the
 * choice of an action close it; the focus goes back to its button, unless that click landed
 * on something which takes it.
 *
 * @returns {{wrapper: HTMLElement, close: function(),
 *   applyStatus: function(boolean, boolean)}} applyStatus takes whether reading is in progress
 *   and whether there is a plan
 */
function createMoreMenu() {
    const wrapper = createTag("div", { class: "readerMoreWrapper" });
    const button = createTag(
        "button",
        {
            class: "returnButton readerMoreButton",
            type: "button",
            "aria-label": t("readerMore"),
            "aria-expanded": "false",
        },
    );
    button.append(createIcon("ellipsis"));
    const menu = createTag("ul", { class: "readerMoreMenu" });
    const isOpen = () => menu.classList.contains("visible");
    const setOpen = open => {
        menu.classList.toggle("visible", open);
        button.setAttribute("aria-expanded", String(open));
    };
    const dismiss = () => {
        setOpen(false);
        button.focus({ preventScroll: true });
    };
    const items = MORE_ACTIONS.map(({ key, action, whileReading }) => {
        const option = createTag("button", { class: "readerMenuItem", type: "button" });
        setLabel(option, key);
        option.addEventListener("click", () => {
            dismiss();
            action();
        });
        const item = createTag("li");
        item.append(option);
        menu.append(item);
        return { item, option, whileReading };
    });
    button.addEventListener("click", () => setOpen(!isOpen()));
    document.addEventListener("click", e => {
        if (!isOpen() || e.composedPath().includes(wrapper)) return;
        const takesFocus = "a[href], button, input, summary, [tabindex], [contenteditable]";
        if (e.target.closest(takesFocus)) setOpen(false);
        else dismiss();
    });
    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && isOpen()) dismiss();
    });
    wrapper.append(button, menu);
    return {
        wrapper,
        close: () => setOpen(false),
        applyStatus: (inProgress, hasPlan) => {
            for (const { item, option, whileReading } of items) {
                item.hidden = whileReading !== inProgress;
                option.disabled = !hasPlan;
            }
        },
    };
}

/**
 * @brief Builds one instance of the read-aloud control. Exactly one of two button pairs shows at
 * a time: listen/restart while idle, or pause/replay/previous/next while playing. Call once per
 * place it needs to appear; every instance shares reader.js's playback state via onStatusChange().
 *
 * @returns {HTMLElement|null} null if the browser has no Web Speech API at all
 */
export function createReaderControl() {
    if (!SPEECH_SUPPORTED) return null;

    const wrapper = createTag("div", { class: "readerControl" });
    hasUsableVoice().then(usable => {
        if (!usable) {
            const notice = createTag("p", { class: "readerUnavailableNotice" });
            setLabel(notice, "readerUnavailable");
            wrapper.replaceChildren(notice);
        }
    });
    const listenButton = createButton("readerListenButton", "readerListen");
    const restartButton = createButton("readerRestartButton", "readerRestart");
    const primaryButton = createButton("readerPrimaryButton");
    const replayButton = createButton("readerReplayButton", "readerReplay");
    const previousButton = createButton("readerPreviousButton", "readerPreviousParagraph");
    const nextButton = createButton("readerNextButton", "readerNextParagraph");
    const rateWrapper = createTag("div", { class: "readerRateWrapper" });
    const rateButton = createTag(
        "button",
        { class: "returnButton readerRateButton", title: t("readerSpeed") }
    );
    const rateMenu = createTag("ul", { class: "readerRateMenu" });
    const rateOptionButtons = READER_RATES.map(rate => {
        const optionButton = createTag("button", { class: "readerRateOption" }, { textContent: `×${rate}` });
        optionButton.addEventListener("click", () => {
            setReaderRate(rate);
            rateMenu.classList.remove("visible");
        });
        const li = createTag("li");
        li.append(optionButton);
        rateMenu.append(li);
        return optionButton;
    });
    const more = createMoreMenu();
    rateButton.addEventListener("click", e => {
        e.stopPropagation();
        more.close();
        rateMenu.classList.toggle("visible");
    });
    document.addEventListener("click", e => {
        if (!rateWrapper.contains(e.target)) rateMenu.classList.remove("visible");
    });
    rateWrapper.append(rateButton, rateMenu);
    listenButton.addEventListener("click", startFromVisible);
    restartButton.addEventListener("click", startReading);
    primaryButton.addEventListener("click", triggerPrimaryAction);
    replayButton.addEventListener("click", replayParagraph);
    previousButton.addEventListener("click", previousParagraph);
    nextButton.addEventListener("click", nextParagraph);
    // Deliberate order (Louis, 2026-08-16): previous, pause/resume, next, replay.
    wrapper.append(
        listenButton,
        restartButton,
        previousButton,
        primaryButton,
        nextButton,
        replayButton,
        rateWrapper,
        more.wrapper,
    );

    const applyStatus = status => {
        const inProgress = status.isPlaying || status.isPaused || status.isPausedAtCode;
        listenButton.classList.toggle("visible", !inProgress);
        restartButton.classList.toggle("visible", !inProgress);
        listenButton.disabled = restartButton.disabled = !status.hasPlan;
        primaryButton.classList.toggle("visible", inProgress);
        setLabel(primaryButton, status.isPausedAtCode ? "readerContinue"
            : status.isPlaying ? "readerPause"
            : "readerResume");
        replayButton.classList.toggle("visible", inProgress);
        previousButton.classList.toggle("visible", inProgress);
        nextButton.classList.toggle("visible", inProgress);
        more.applyStatus(inProgress, status.hasPlan);
        // Always visible (idle and playing alike), unlike the pairs above: a speed choice applies to whichever comes next.
        setIconLabel(rateButton, "timer", `×${status.rate}`);
        rateOptionButtons.forEach((optionButton, i) => {
            optionButton.classList.toggle("current", READER_RATES[i] === status.rate);
        });
    };
    onStatusChange(applyStatus);

    return wrapper;
}
