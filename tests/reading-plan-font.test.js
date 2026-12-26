/*
 * The reading plan cuts a page into one span per word: it waits for the serif, so that a font
 * arriving late moves lines and not every word of them.
 * Run with: node --test tests/reading-plan-font.test.js
 */
import assert from "node:assert/strict";
import { before, describe, mock, test } from "node:test";

import { startSite } from "./site-harness.js";

const CHAPTER = "?c=langages&s=c&p=pointeurs";
const OTHER = "?c=langages&s=c&p=c";

let site;
/* Ends the download of the serif asked for, well or badly. */
let arrive;
let fail;

const words = () => site.document.querySelectorAll("main .readerWord").length;

describe("the reading plan and the serif", () => {
    before(async () => {
        site = await startSite();
        const loads = new Set();
        Object.defineProperty(site.document, "fonts", { value: {
            check: () => false,
            ready: new Promise(() => {}),
            load: () => new Promise((resolve, reject) => loads.add({ resolve, reject })),
        } });
        const end = way => () => {
            for (const load of loads) load[way]();
            loads.clear();
            return site.settle();
        };
        arrive = end("resolve");
        fail = end("reject");
    });

    test("waits for the serif", async () => {
        await site.openUrl(CHAPTER);
        assert.equal(words(), 0);

        await arrive();

        assert.ok(words() > 100, `only ${words()} words`);
    });

    test("is built all the same when the serif fails", async () => {
        await site.openUrl(OTHER);

        await fail();

        assert.ok(words() > 100, `only ${words()} words`);
    });

    test("is built all the same when the serif takes too long", async () => {
        mock.timers.enable({ apis: ["setTimeout"] });
        try {
            await site.openUrl(CHAPTER);
            assert.equal(words(), 0);

            mock.timers.tick(3000);
            await site.settle();

            assert.ok(words() > 100, `only ${words()} words`);
        } finally {
            mock.timers.reset();
        }
    });

    test("is not built for a page left meanwhile", async () => {
        await site.openUrl(OTHER);
        const left = site.document.querySelector("main .cDiv");
        await site.openUrl(CHAPTER);

        await arrive();

        assert.equal(left.querySelectorAll(".readerWord").length, 0);
        assert.ok(words() > 100, `only ${words()} words`);
    });
});
