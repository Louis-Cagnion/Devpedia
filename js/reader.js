import { appState } from "./state.js";
import {
    speakableCode,
    speakableText,
    needsEnglishVoice,
    PAGE_SPECIFIC_CONTEXT,
    HAS_SPOKEN_CONTENT,
    DECORATIVE_EMOJI,
} from "./reader-pronunciation.js";
import { CLAUSE_END_PATTERN } from "./reader-clauses.js";
import { collectTableSegments } from "./reader-table.js";
import {
    setHighlightedEntry,
    clearHighlight,
    wrapSegmentWords,
    scheduleEstimatedWords,
    codeSpanIn,
} from "./reader-highlight.js";
import { initReaderDebugOverlay, initReaderDebugToggle } from "./reader-debug.js";
import { speakViaSynthesis } from "./reader-synthesis.js";
import {
    isElementFullyVisible,
    findVisibleEntryIndex,
    adjacentParagraphIndex,
} from "./reader-navigation.js";
import { scrollBehavior } from "./motion.js";

/* Web Speech API only (no cloud TTS, no auto-hosted engine): the site is 100% static
   (GitHub Pages), so this is the only option with zero cost and zero infrastructure.
   Pronunciation rewriting lives in reader-pronunciation.js instead, a separate reason to change. */
export const SPEECH_SUPPORTED = "speechSynthesis" in window;
const synth = SPEECH_SUPPORTED ? window.speechSynthesis : null;

/**
 * @brief Resolves once it's known whether the browser can actually produce speech, not just
 * whether the Web Speech API object exists (a browser can have the API but zero usable voices,
 * e.g. Brave on Linux). Waits for the voiceschanged event, or a short timeout, since getVoices()
 * can genuinely return empty for a brief moment even where voices do exist.
 *
 * @returns {Promise<boolean>}
 */
export function hasUsableVoice() {
    if (!SPEECH_SUPPORTED) return Promise.resolve(false);
    if (synth.getVoices().length > 0) return Promise.resolve(true);
    return new Promise(resolve => {
        const timeoutId = setTimeout(finish, 1000);
        function finish() {
            clearTimeout(timeoutId);
            synth.removeEventListener("voiceschanged", finish);
            resolve(synth.getVoices().length > 0);
        }
        synth.addEventListener("voiceschanged", finish);
    });
}

/* Elements read as one spoken unit; other elements are structural containers, walked but never
   read as a block. `table` is handled separately (cf. collectTableSegments), not walked down to
   its `th`/`td` -- reading each cell in isolation was the exact complaint behind the table audit. */
const LEAF_TAGS = new Set(["H1", "H2", "H3", "H4", "H5", "H6", "P", "LI"]);

/* Generated UI, not page content -- cf. page-parts.js's createAppendPageNav and
   createBreadcrumb, page-outline.js, page-home.js, page-section.js and page-index.js. */
const IGNORED_SELECTOR = ".pageNav, .pageNavBottom, .pageBreadcrumb, .pageOutlineBlock, "
    + ".homeReader, .homeAccess, .homeIndex, .categoryMeta, .pageIndex";

/* The reading plan: an ordered list of {kind: "speak", text, lang, group, highlightTarget, words}
   and {kind: "pause", element} entries, rebuilt by buildReadingPlan() on every page render.
   `group` ties entries sharing one paragraph together for replayParagraph()'s purposes. */
let plan = [];
let planIndex = 0;
let isPlaying = false;
let isPausedAtCode = false;

initReaderDebugToggle();
initReaderDebugOverlay();

/* Playback speed, applied to each utterance in speakNext() and persisted across visits like
   js/lang.js's own language choice. Falls back to 1 for a stored value outside READER_RATES
   (corrupted storage, or a removed step from an earlier version). */
const READER_RATE_STORAGE_KEY = "devpedia-reader-rate";
export const READER_RATES = [1, 1.25, 1.5, 2];
let readerRate = READER_RATES.includes(Number(localStorage.getItem(READER_RATE_STORAGE_KEY)))
    ? Number(localStorage.getItem(READER_RATE_STORAGE_KEY))
    : READER_RATES[0];

/* True after pauseReading(), distinct from isPausedAtCode (paused at a `pre` block) and the
   fully-stopped state. `planIndex` stays untouched while paused, so resumeReading() re-speaks the
   same (short) clause from its own start rather than tracking a mid-utterance offset. */
let isPaused = false;

/* Index in `plan` of the last (or currently playing) "speak" entry, so replayParagraph() knows
   which paragraph to restart even after playback has stopped or paused at a code block. Cleared
   by resetPlayback() since a rebuilt/torn-down plan invalidates it. */
let lastSpokenIndex = null;

/* Bumped by resetPlayback(). synth.cancel() fires an async "error" event on the interrupted
   utterance, so without this guard that stale callback would advance planIndex and resume
   playback right after a stop, instead of the callback recognizing it's stale and doing nothing. */
let generation = 0;

// Subscribers registered through onStatusChange() below.
const listeners = new Set();

// Subscribers registered through onPlaybackComplete() below.
const completionListeners = new Set();

/**
 * @brief Subscribes `listener` to be called whenever playback reaches the natural end of the
 * plan (the last entry finished on its own, not a manual stop/pause). Used by router.js to offer
 * auto-advance to the next chapter, without reader.js itself knowing about page navigation.
 *
 * @param {() => void} listener
 */
export function onPlaybackComplete(listener) {
    completionListeners.add(listener);
}

/**
 * @brief Returns a snapshot of the current playback state.
 *
 * @returns {{hasPlan: boolean, isPlaying: boolean, isPaused: boolean, isPausedAtCode: boolean,
 *   canReplay: boolean, rate: number}}
 */
export function getReaderStatus() {
    return {
        hasPlan: canPlay(),
        isPlaying,
        isPaused,
        isPausedAtCode,
        canReplay: lastSpokenIndex !== null,
        rate: readerRate,
    };
}

/**
 * @brief Sets the playback speed directly and persists the choice for future visits. No-op for a
 * value outside READER_RATES.
 *
 * @param {number} rate one of READER_RATES
 */
export function setReaderRate(rate) {
    if (!READER_RATES.includes(rate)) return;
    readerRate = rate;
    localStorage.setItem(READER_RATE_STORAGE_KEY, readerRate);
    notify();
}

function notify() {
    const status = getReaderStatus();
    listeners.forEach(listener => listener(status));
}

/**
 * @brief Subscribes `listener` to every future playback state change, calling it once
 * immediately with the current state too.
 *
 * @param {(status: ReturnType<typeof getReaderStatus>) => void} listener
 */
export function onStatusChange(listener) {
    listeners.add(listener);
    listener(getReaderStatus());
}

/* CLAUSE_END_PATTERN itself (used directly in the while loop below) lives in reader-clauses.js
   instead, shared with reader-table.js's own clause splitting -- a paragraph becomes several
   single-clause entries instead of one long one, same reasoning as that file's own comment on it. */

/**
 * @brief Flushes `buffer` as one or more "speak" plan entries (split at clause boundaries), then
 * appends `leaf`'s own inline `code` spans as separate en-US entries -- unless a span needs no
 * English voice at all, in which case it's folded into the surrounding sentence instead. Also
 * wraps each entry's own highlight target and `words` list for word-level highlighting.
 *
 * @param {HTMLElement} leaf a single h1-h6/p/li element
 * @param {string} lang the page's language, e.g. "fr", "en"
 * @param {string} context the page's subject or category id
 * @param {string} pageId the page's own id
 * @param {Array} entries the plan being built, appended to in place
 */
function collectLeafSegments(leaf, lang, context, pageId, entries) {
    // Not restricted to a heading level: the recap heading's own varies across chapters.
    const isRecapHeading = leaf.textContent.trimStart().startsWith(DECORATIVE_EMOJI);
    let buffer = "";
    let segmentNodes = [];
    const flushBuffer = () => {
        const text = buffer.trim();
        if (text && HAS_SPOKEN_CONTENT.test(text)) {
            const { wrapper, words } = wrapSegmentWords(segmentNodes);
            entries.push({
                kind: "speak",
                text: speakableText(text, lang, pageId),
                lang,
                group: leaf,
                highlightTarget: wrapper,
                // The recap heading always highlights as one block, never word by word.
                words: isRecapHeading ? [] : words,
            });
        }
        buffer = "";
        segmentNodes = [];
    };
    /* A static snapshot: wrapSegmentWords()/this loop's own Text.splitText() mutate leaf's
       children as buffered runs flush, desyncing a live NodeList mid-iteration otherwise. */
    Array.from(leaf.childNodes).forEach(node => {
        const codeNode = codeSpanIn(node);
        if (codeNode) {
            const code = codeNode.textContent.trim();
            if (!code) return;
            const spoken = speakableCode(code, context, lang);
            // A bare `_` rewrites to nothing (IDENTIFIER_UNDERSCORE_PATTERN): no empty utterance.
            if (spoken !== code && !HAS_SPOKEN_CONTENT.test(spoken)) return;
            /* needsEnglishVoice() checked before the "untouched" fold-into-buffer case below: inline
               code now defaults to the English voice (Louis, 30/08/2026), so plenty of English code
               that speakableCode() leaves byte-for-byte unchanged (bare command names, real syntax
               with no respelling rule of its own) still needs its own English-voice entry, not a
               silent fold into the surrounding French sentence. */
            if (needsEnglishVoice(code, context)) {
                flushBuffer();
                entries.push({ kind: "speak", text: spoken, lang: "en-US", group: leaf, highlightTarget: node, words: [] });
            } else if (spoken === code) {
                // Untouched by speakableCode() and confirmed to stay in the page's own voice: folds
                // into the surrounding sentence, its word count still matching the DOM node's own.
                buffer += ` ${code} `;
                segmentNodes.push(node);
            } else {
                /* Rewritten (e.g. a filename's dot/extension spelled out) but still the page's own
                   voice: needs its own entry too, same as the English-voice case above -- `spoken`'s
                   word count no longer matches `code`'s own, so it can't fold into the surrounding
                   buffer without desyncing wrapSegmentWords() (Louis, 30/08/2026: ".txt" silently
                   losing its "point" this way). */
                flushBuffer();
                entries.push({ kind: "speak", text: spoken, lang, group: leaf, highlightTarget: node, words: [] });
            }
        } else if (node.nodeType === Node.TEXT_NODE) {
            let current = node;
            CLAUSE_END_PATTERN.lastIndex = 0;
            let match;
            while (current && (match = CLAUSE_END_PATTERN.exec(current.textContent))) {
                const cutAt = match.index + match[0].length;
                if (cutAt >= current.textContent.length) {
                    /* The boundary is this text run's own last character (e.g. "(" right before a
                       markdown link): nothing left to split off here, but the clause still ends now
                       -- otherwise it silently glues onto whatever element follows instead of
                       starting a fresh one there (Louis, 30/08/2026: parentheses are a separator
                       like any other punctuation, regardless of what follows them). */
                    buffer += current.textContent;
                    segmentNodes.push(current);
                    flushBuffer();
                    current = null;
                    break;
                }
                const rest = current.splitText(cutAt);
                buffer += current.textContent;
                segmentNodes.push(current);
                flushBuffer();
                current = rest;
                CLAUSE_END_PATTERN.lastIndex = 0;
            }
            if (current) {
                buffer += current.textContent;
                segmentNodes.push(current);
            }
        } else {
            buffer += node.textContent;
            segmentNodes.push(node);
        }
    });
    flushBuffer();
}

/**
 * @brief Recursively walks `root`, appending a "speak" entry per leaf, a set of entries per
 * `table`, and a "pause" entry per `pre` block, in document order.
 *
 * @param {HTMLElement} root
 * @param {string} lang the page's language code
 * @param {string} context the page's subject or category id
 * @param {string} pageId the page's own id
 * @param {Array} entries the plan being built, appended to in place
 */
export function collectSegments(root, lang, context, pageId, entries) {
    Array.from(root.children).forEach(element => {
        if (element.matches(IGNORED_SELECTOR)) return;
        if (element.tagName === "PRE") {
            entries.push({ kind: "pause", element });
        } else if (element.tagName === "TABLE") {
            collectTableSegments(element, lang, context, pageId, entries);
        } else if (LEAF_TAGS.has(element.tagName)) {
            collectLeafSegments(element, lang, context, pageId, entries);
        } else {
            collectSegments(element, lang, context, pageId, entries);
        }
    });
}

/**
 * @brief Bumps `generation` and cancels whatever utterance is in flight, without touching
 * `planIndex`. Shared by resetPlayback() (which does rewind) and replayParagraph() (which seeks
 * elsewhere).
 */
function cancelCurrentUtterance() {
    generation++;
    if (SPEECH_SUPPORTED) synth.cancel();
}

function resetPlayback() {
    cancelCurrentUtterance();
    planIndex = 0;
    isPlaying = false;
    isPaused = false;
    isPausedAtCode = false;
    lastSpokenIndex = null;
    clearHighlight();
}

/**
 * @brief Drops every "pause" entry that immediately follows another one -- several `pre` blocks
 * in a row would otherwise need one "Continuer" click each before reading resumes.
 *
 * @param {Array} entries
 *
 * @returns {Array}
 */
export function collapseConsecutivePauses(entries) {
    return entries.filter((entry, i) => entry.kind !== "pause" || entries[i - 1]?.kind !== "pause");
}

/**
 * @brief Rebuilds the reading plan from the page currently in `pageDiv`, stopping whatever was
 * being read before. Call once per page render, after its content has been generated.
 *
 * @param {HTMLElement} pageDiv
 */
export function buildReadingPlan(pageDiv) {
    resetPlayback();
    const entries = [];
    const context = PAGE_SPECIFIC_CONTEXT.has(appState.curPageId)
        ? appState.curPageId
        : (appState.curSubject ?? appState.curCategory);
    collectSegments(pageDiv, document.documentElement.lang || "fr", context, appState.curPageId, entries);
    plan = collapseConsecutivePauses(entries);
    notify();
}

/* The serif of the text, and how long a page waits for it before being read as it is. */
const SERIF = '1em "Devpedia Serif"';
const SERIF_WAIT_MS = 3000;
// Bumped by each page shown or removed: a plan still waiting for another one is dropped.
let planRequest = 0;

/**
 * @brief Builds the reading plan of a page once the serif is there: the plan cuts the text into
 * one span per word, and a font swapped in afterwards would move each of them on screen.
 *
 * @param {HTMLElement} pageDiv
 */
export function planReading(pageDiv) {
    const request = ++planRequest;
    const build = () => {
        if (request !== planRequest) return;
        planRequest++; // the arrival and the time limit both lead here: once is enough
        buildReadingPlan(pageDiv);
    };
    if (!document.fonts?.check || document.fonts.check(SERIF)) return build();
    const timeoutId = setTimeout(build, SERIF_WAIT_MS);
    const settle = () => {
        clearTimeout(timeoutId);
        build();
    };
    document.fonts.load(SERIF).then(settle, settle);
}

/** @brief Stops any reading and forgets the plan, for a page that reads nothing aloud. */
export function clearReadingPlan() {
    planRequest++;
    resetPlayback();
    plan = [];
    notify();
}

/** @brief Pauses reading in place: cancels the current utterance but leaves `planIndex` untouched, so resumeReading() re-speaks the same clause. */
export function pauseReading() {
    cancelCurrentUtterance();
    isPlaying = false;
    isPaused = true;
    notify();
}

/** @brief Whether playback can start at all: an engine, and a plan to read. */
function canPlay() {
    return SPEECH_SUPPORTED && plan.length > 0;
}

/** @brief Resumes reading after pauseReading(), re-speaking the clause `planIndex` still points at. */
export function resumeReading() {
    if (!canPlay()) return;
    isPaused = false;
    speakNext();
}

/**
 * @brief Speaks plan[planIndex] and advances -- the core playback loop, called whenever playback
 * resumes after a stop, pause, code block, or the previous utterance finishing.
 */
function speakNext() {
    if (planIndex >= plan.length) {
        isPlaying = false;
        isPausedAtCode = false;
        clearHighlight();
        /* Deliberately no scroll-to-top here: Louis wants the page to stay where it is once the
           chapter finishes, only "Lire depuis le début" (startReading()) returns to the top
           (29/08/2026). "Écouter cette page" resuming near the end right after is expected. */
        notify();
        completionListeners.forEach(listener => listener());
        return;
    }
    const entry = plan[planIndex];
    if (entry.kind === "pause") {
        isPlaying = false;
        isPausedAtCode = true;
        clearHighlight();
        entry.element.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
        notify();
        return;
    }
    isPlaying = true;
    isPausedAtCode = false;
    lastSpokenIndex = planIndex;
    setHighlightedEntry(entry);
    notify();
    /* Checked against the entry's own highlightTarget, not the whole leaf: a long paragraph's
       later clauses need their own scroll trigger too. */
    if (!isElementFullyVisible(entry.highlightTarget))
        entry.highlightTarget.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
    const myGeneration = generation;
    speakViaSynthesis(entry, readerRate, () => generation !== myGeneration, () => {
        planIndex++;
        setTimeout(speakNext, 0); // deferred: some engines fire onend synchronously
    });
}

/** @brief Restarts reading from the beginning of the plan. Called by the "Lire depuis le début" button. */
export function startReading() {
    if (!canPlay()) return;
    resetPlayback();
    speakNext();
}

/** @brief Starts reading from whichever paragraph is currently at the top of the screen. */
export function startFromVisible() {
    if (!canPlay()) return;
    resetPlayback();
    const index = findVisibleEntryIndex(plan);
    plan[index]?.group?.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
    planIndex = index;
    speakNext();
}

/** @brief Resumes reading past a paused code block. Called by the "Continuer" button. */
export function continueAfterCode() {
    if (!isPausedAtCode) return;
    planIndex++;
    speakNext();
}

/** @brief Re-speaks the paragraph `lastSpokenIndex` belongs to, from its first segment. Called by the "Relire le paragraphe" button. */
export function replayParagraph() {
    if (lastSpokenIndex === null) return;
    const group = plan[lastSpokenIndex].group;
    let start = lastSpokenIndex;
    while (start > 0 && plan[start - 1].kind === "speak" && plan[start - 1].group === group) start--;
    cancelCurrentUtterance();
    planIndex = start;
    speakNext();
}

/**
 * @brief Cancels whatever's playing and jumps straight to `index`, speaking from there.
 *
 * @param {number} index
 */
function jumpToParagraph(index) {
    cancelCurrentUtterance();
    planIndex = index;
    isPaused = false;
    speakNext();
}

/** @brief Jumps to the next paragraph. Called by the "paragraphe suivant" button. */
export function nextParagraph() {
    const target = adjacentParagraphIndex(plan, planIndex, 1);
    if (target !== null) jumpToParagraph(target);
}

/** @brief Jumps to the previous paragraph. Called by the "paragraphe précédent" button. */
export function previousParagraph() {
    const target = adjacentParagraphIndex(plan, planIndex, -1);
    if (target !== null) jumpToParagraph(target);
}

/** @brief Dispatches the reader control's single dynamic primary button to whichever action matches the current playback state. */
export function triggerPrimaryAction() {
    if (isPausedAtCode) continueAfterCode();
    else if (isPlaying) pauseReading();
    else if (isPaused) resumeReading();
}

/* createReaderControl() -- the reader control's own UI/button wiring -- lives in
   reader-control.js instead, a separate reason to change from the playback engine above. */
