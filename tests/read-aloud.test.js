/*
 * Reading a page with the browser's speech synthesis, up to the next chapter, on the real
 * router and reader with a stand-in engine.
 * Run with: node --test tests/read-aloud.test.js
 */
import assert from "node:assert/strict";
import { before, describe, mock, test } from "node:test";

import { startSite } from "./site-harness.js";

const CHAPTER = "?c=langages&s=c&p=pointeurs";
const spoken = [];

let site;
let reader;

const notice = () => site.document.querySelector(".readerAutoAdvanceNotice")?.textContent;

/** @brief Lets the engine end every clause, resuming after each code block. */
function readToTheEnd() {
    for (let turn = 0; turn < 5000 && !notice(); turn++) {
        if (reader.getReaderStatus().isPausedAtCode) reader.continueAfterCode();
        else spoken.at(-1).onend();
        mock.timers.tick(0);
    }
}

describe("read-aloud", () => {
    before(async () => {
        site = await startSite();
        globalThis.SpeechSynthesisUtterance = class {
            constructor(text) { this.text = text; }
        };
        // Read by the reader to know whether the clause spoken is on screen.
        globalThis.getComputedStyle = () => ({ getPropertyValue: () => "", position: "static" });
        Object.assign(globalThis.speechSynthesis, {
            speak: utterance => spoken.push(utterance),
            cancel() {},
        });
        reader = await import("../js/reader.js");
    });

    test("a French page is read by the browser and leads to the next chapter", async () => {
        await site.openUrl(CHAPTER);
        mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
        try {
            reader.startReading();
            readToTheEnd();

            assert.equal(spoken[0].lang, "fr");
            assert.match(notice(), /5/);
            mock.timers.tick(1000);
            assert.match(notice(), /4/);
            assert.ok(site.window.location.search.endsWith("p=pointeurs"));
            mock.timers.tick(4000);
        } finally {
            mock.timers.reset();
        }
        await site.settle();

        assert.equal(notice(), undefined);
        assert.ok(!site.window.location.search.endsWith("p=pointeurs"));
    });

    test("a click on the reader cancels the move to the next chapter", async () => {
        await site.openUrl(CHAPTER);
        mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
        try {
            reader.startReading();
            readToTheEnd();
            site.document.querySelector(".readerControl")
                .dispatchEvent(new site.window.Event("click", { bubbles: true }));
            mock.timers.tick(6000);
        } finally {
            mock.timers.reset();
        }
        await site.settle();

        assert.equal(notice(), undefined);
        assert.ok(site.window.location.search.endsWith("p=pointeurs"));
    });
});
