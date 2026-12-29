/*
 * Links: every current address, every address from before a reorganisation and every internal
 * link written in the content opens its page. Addresses and former category ids are written
 * here rather than built by js/, so that a change of js/ cannot change what is expected.
 * Run with: node --test tests/links.test.js
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { before, describe, test } from "node:test";

import { validateInternalLinks } from "../scripts/generate-struct.js";
import { getContentDir } from "../js/utils.js";
import { LANGUAGES, ROOT, listPages, readText, startSite } from "./site-harness.js";

/* Former categories without subjects, now the subject of the same id in another category. */
const NOW_SUBJECTS = {
    "fondamentaux": ["bases-de-l-informatique", "algorithmes", "mathematiques", "graphisme"],
    "donnees": [
        "bases-de-donnees",
        "data-science",
        "representation-des-donnees",
        "traitement-de-documents",
    ],
    "infrastructure-devops": [
        "infrastructure",
        "docker",
        "ci-cd",
        "administration-systeme",
        "automatisation",
    ],
    "securite": ["cybersecurite"],
    "qualite-performance-et-outils": [
        "qualite-et-architecture-du-code",
        "performance",
        "git",
    ],
    "gestion-de-projet-et-organisation": ["organisation-en-entreprise", "gestion-de-projet"],
    "langages": ["domain-specific-languages-dsl"],
};

/* Former categories with subjects: the category that took them in, and those subjects. */
const MERGED = {
    "authentification": ["securite", [
        "fondamentaux",
        "sessions-et-tokens",
        "delegation-et-federation-didentite",
        "renforcer-lauthentification",
    ]],
    "langages-de-programmation": [
        "langages",
        ["c", "cpp", "php", "python", "javascript", "ocaml"],
    ],
    "langages-de-balisage": ["langages", ["html", "css", "xml"]],
    "shells": ["langages", ["bash", "zsh", "powershell"]],
};

/* The chapters of the network category, each with its subject since the category was split. */
const NETWORK_MOVES = {
    "fondamentaux-reseau": "ip-et-trajet-des-paquets",
    "sockets-et-io-non-bloquante": "transport-et-programmation-reseau",
    "tunnel-ssh-et-redirection-de-port": "acces-distant-et-transferts",
    "protocoles-pair-a-pair": "services-reseau",
};

/* Addresses written in the content with `s` but no `p`: each names a subject's page. */
const SUBJECT_ONLY_LINKS = [
    "?c=langages&s=python",
    "?c=langages&s=php",
    "?c=infrastructure-devops&s=automatisation",
    "?c=infrastructure-devops&s=systemes-d-exploitation",
    "?c=langages-de-programmation&s=python",
];

/** @brief The address the site writes for a page. */
function currentAddress({ categoryId, subjectId, pageId, kind }) {
    if (kind === "category") return `?c=${categoryId}`;
    const subject = subjectId ? `&s=${subjectId}` : "";
    return `?c=${categoryId}${subject}&p=${pageId}`;
}

/**
 * @brief Pairs each address of the former site layouts with the page it must open.
 *
 * @param {Array} pages listPages() of one language
 *
 * @returns {Array<[string, object]>} at least one pair per former category
 */
function formerAddresses(pages) {
    const pairs = [];
    const pagesOf = (categoryId, subjectId) => {
        const found = pages.filter(
            page => page.categoryId === categoryId && page.subjectId === subjectId);
        assert.ok(found.length > 0, `no page in ${categoryId}/${subjectId}`);
        return found;
    };
    for (const [categoryId, formerIds] of Object.entries(NOW_SUBJECTS)) {
        for (const former of formerIds) {
            for (const page of pagesOf(categoryId, former)) {
                pairs.push([`?c=${former}&p=${page.pageId}`, page]);
                if (page.kind === "subject") pairs.push([`?c=${former}`, page]);
            }
        }
    }
    for (const [former, [categoryId, subjectIds]] of Object.entries(MERGED)) {
        const [intro] = pages.filter(
            page => page.categoryId === categoryId && page.kind === "category");
        pairs.push([`?c=${former}`, intro]);
        for (const subjectId of subjectIds) {
            for (const page of pagesOf(categoryId, subjectId))
                pairs.push([`?c=${former}&s=${subjectId}&p=${page.pageId}`, page]);
        }
    }
    // The network pages were a category, a subject of infrastructure-devops, then a category
    // without subjects.
    const formerNetworks = ["?c=reseaux", "?c=infrastructure-devops&s=reseaux"];
    const [networkIntro] = pagesOf("reseau", null);
    for (const former of formerNetworks)
        pairs.push([`${former}&p=reseaux`, networkIntro], [former, networkIntro]);
    for (const [pageId, subjectId] of Object.entries(NETWORK_MOVES)) {
        const page = pagesOf("reseau", subjectId).find(found => found.pageId === pageId);
        assert.ok(page, `no chapter ${pageId} in reseau/${subjectId}`);
        for (const former of ["?c=reseau", ...formerNetworks])
            pairs.push([`${former}&p=${pageId}`, page]);
    }
    return pairs;
}

/** @brief Every internal address written in a language's pages, without its fragment. */
function writtenLinks(lang) {
    const folder = getContentDir(lang);
    const addresses = fs.readdirSync(path.join(ROOT, folder), { recursive: true })
        .filter(file => file.endsWith(".md"))
        .flatMap(file => [...readText(`${folder}/${file}`).matchAll(/\]\(\/(\?c=[^)\s#]*)/g)])
        .map(match => match[1]);
    return [...new Set(addresses)];
}

describe("links", () => {
    let site;
    let markdown = "# Title\n\nText.";

    before(async () => {
        site = await startSite({ readMarkdown: () => markdown });
    });

    /**
     * @brief Opens each address and lists those that do not show exactly the expected file.
     *
     * @param {Array<[string, object]>} pairs address and page of listPages()
     * @param {string} lang "" for French
     *
     * @returns {Promise<string[]>}
     */
    async function wrongTargets(pairs, lang) {
        const wrong = [];
        for (const [address, page] of pairs) {
            const expected = `${getContentDir(lang)}/${page.file}`;
            const read = await site.openUrl(address);
            const shown = site.document.querySelectorAll(".pageBody").length;
            const onDisk = fs.existsSync(`${ROOT}/${expected}`);
            if (read.join() !== expected || shown !== 1 || !onDisk)
                wrong.push(`${address} -> ${read.join()} instead of ${expected}`);
        }
        return wrong;
    }

    for (const lang of LANGUAGES) {
        const code = lang || "fr";

        test(`every current address opens its page (${code})`, async () => {
            site.setLanguage(lang);
            const pages = listPages(site.appState.categories);
            const pairs = pages.map(page => [currentAddress(page), page]);
            pairs.push(["/", { file: "acceuil.md" }]);

            assert.ok(pages.length > 500, `only ${pages.length} pages listed`);
            assert.deepEqual(await wrongTargets(pairs, lang), []);
        });

        test(`every former address opens its page (${code})`, async () => {
            site.setLanguage(lang);
            const pairs = formerAddresses(listPages(site.appState.categories));

            assert.deepEqual(await wrongTargets(pairs, lang), []);
        });

        test(`every link written in the content opens a page (${code})`, async () => {
            site.setLanguage(lang);
            const lost = [];
            const addresses = writtenLinks(lang);
            const subjects = new Set(listPages(site.appState.categories)
                .filter(page => page.kind === "subject")
                .map(page => `${page.categoryId}/${page.pageId}`));
            for (const address of addresses) {
                const [read] = await site.openUrl(address);
                if (!read || read.endsWith("/acceuil.md"))
                    lost.push(address);
            }

            assert.ok(addresses.length > 100, `only ${addresses.length} links found`);
            assert.deepEqual(lost, []);
        });

        test(`an address with \`s\` and no \`p\` opens the subject (${code})`, async () => {
            site.setLanguage(lang);
            const subjects = new Map(listPages(site.appState.categories)
                .filter(page => page.kind === "subject")
                .map(page => [`${page.categoryId}/${page.pageId}`, page]));
            const pairs = SUBJECT_ONLY_LINKS.map(address => {
                const query = new URLSearchParams(address);
                // The former category of the last link is now `langages`.
                const categoryId = query.get("c")
                    .replace("langages-de-programmation", "langages");
                return [address, subjects.get(`${categoryId}/${query.get("s")}`)];
            });

            assert.deepEqual(await wrongTargets(pairs, lang), []);
        });
    }

    test("an address built for a page is read back as that page", async () => {
        const { buildNavUrl, parseNavParams } = await import("../js/nav-url.js");
        const targets = [
            ["langages", null, "langages"],
            ["langages", "python", "python"],
            ["langages", "c", "pointeurs"],
            ["reseau", null, "modele-osi"],
            // A chapter named like its category must not be taken for the subject's page.
            ["tests", "outils", "tests"],
        ];
        for (const [categoryId, subjectId, pageId] of targets) {
            const address = buildNavUrl(categoryId, subjectId, pageId);
            const read = parseNavParams(address);
            assert.deepEqual(read, { categoryId, subjectId, pageId }, address);
        }
    });

    test("a page the network category never had is not given a subject", async () => {
        const { resolveLegacyCategory } = await import("../js/legacy-category-redirects.js");
        for (const pageId of ["reseau", "constructor", "absent"]) {
            const target = { categoryId: "reseau", subjectId: null, pageId };

            assert.deepEqual(resolveLegacyCategory(target), target);
        }
    });

    test("going back to an address with `s` and no `p` shows the subject again", async () => {
        site.setLanguage("");
        await site.openUrl("?c=tests&p=tdd");
        site.fetched.length = 0;
        site.window.location = new URL("?c=langages&s=python", site.window.location);
        site.window.dispatchEvent(new site.window.Event("popstate"));
        await site.settle();

        assert.deepEqual(site.fetched, ["content/Langages/Python/python.md"]);
    });

    test("a link in a page is relative and opens its page on a click", async () => {
        site.setLanguage("");
        markdown = "# T\n\n[former](/?c=docker&p=docker) [web](https://example.org/)";
        await site.openUrl("?c=tests&p=tdd");
        markdown = "# Title\n\nText.";
        const [former, web] = site.document.querySelectorAll(".pageBody a");

        // The site is served under /Devpedia/: a leading "/" would leave it.
        assert.equal(former.getAttribute("href"), "?c=docker&p=docker");
        assert.equal(web.getAttribute("target"), "_blank");
        site.fetched.length = 0;
        const click = new site.window.Event("click", { bubbles: true, cancelable: true });
        former.dispatchEvent(Object.assign(click, { button: 0 }));
        await site.settle();

        assert.deepEqual(site.fetched, ["content/Infrastructure & DevOps/Docker/docker.md"]);
        assert.ok(click.defaultPrevented, "the browser would load the address again");
    });

    test("the address of the global graph opens the graph", async context => {
        // linkedom has no canvas: the page reports it, which is not what is checked here.
        context.mock.method(console, "warn", () => {});
        site.setLanguage("");
        await site.openUrl("?view=graph");

        assert.ok(site.document.querySelector(".graphPage"), "no graph page");
    });
});

test("validateInternalLinks ignores the links written as code", () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "devpedia-links-"));
    const file = path.join(folder, "page.md");
    const link = "[x](/?c=absent&p=absent)";
    try {
        fs.writeFileSync(file, `\`\`\`md\n${link}\n\`\`\`\n\`${link}\`\n`);
        validateInternalLinks(folder, { categories: [] });
        fs.writeFileSync(file, `${link}\n`);
        assert.throws(() => validateInternalLinks(folder, { categories: [] }), /absent/);
    } finally {
        fs.rmSync(folder, { recursive: true });
    }
});
