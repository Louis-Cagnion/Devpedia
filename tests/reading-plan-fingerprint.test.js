/*
 * Tests of the reading plan fingerprint: what it records from a page, what a comparison
 * reports and where it may be written. The record of the whole site is made and compared by
 * hand, cf. reading-plan-fingerprint.js.
 * Run with: node --test tests/reading-plan-fingerprint.test.js
 */
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { describe, test } from "node:test";

import { captureChapter, compareRecords, recordPath, startCapture }
    from "./reading-plan-fingerprint.js";
import { ROOT, listPages } from "./site-harness.js";

/* Title, two clauses, two code blocks in a row (one pause), one paragraph: five entries. */
const SAMPLE = "# Title\n\n## One, two\n\n```\nx\n```\n\n```\ny\n```\n\nThree.";

describe("reading plan fingerprint", () => {
    test("records one letter per plan entry and the heading ids", async () => {
        const site = await startCapture({ readMarkdown: () => SAMPLE });
        const page = listPages(site.appState.categories)
            .find(found => found.categoryId === "tests" && found.pageId === "tdd");

        const record = await captureChapter(site, page);

        assert.equal(record.kinds, "sssps");
        assert.deepEqual(record.anchors, ["title", "one-two"]);
        assert.match(record.source, /^[0-9a-f]{16}$/);
    });

    test("a comparison names each page whose plan or ids differ", () => {
        const page = { kinds: "ssps", anchors: ["title", "part"], source: "a" };
        const before = { same: page, longer: page, kind: page, anchor: page, gone: page };
        const after = {
            same: { ...page, source: "b" },
            longer: { ...page, kinds: "sspss" },
            kind: { ...page, kinds: "sssp", source: "b" },
            anchor: { ...page, anchors: ["title", "other"] },
            added: page,
        };

        assert.deepEqual(compareRecords(before, after), [
            "added: page only in the second record",
            "anchor: anchors changed, first: part -> other",
            "gone: page missing from the second record",
            "kind: plan of 4 -> 4 entries, first difference at entry 2; "
                + "its file changed between the two records",
            "longer: plan of 4 -> 5 entries, first difference at entry 4",
        ]);
        assert.deepEqual(compareRecords(before, before), []);
    });

    test("a record is refused inside the repository", () => {
        for (const inside of [path.join(ROOT, "r.json"), path.join(ROOT, "tests", "r.json")])
            assert.throws(() => recordPath(inside), /outside the repository/, inside);
        const outside = path.join(os.tmpdir(), "record.json");

        assert.equal(path.basename(recordPath(outside)), "record.json");
    });
});
