/*
 * Reference screenshots of the site: 5 page templates, every language, 5 widths.
 * Usage: node scripts/capture-pages.mjs <output folder outside the repository>
 * Needs Node 22+ and Chrome or Chromium (CHROME_PATH overrides the search), no package.
 * Each image shows the first screen of the page, not its whole height.
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = realpathSync(fileURLToPath(new URL("..", import.meta.url)));

const TEMPLATES = [
    { name: "home", query: "", ready: ".acceuilDiv" },
    { name: "category", query: "?c=langages&p=langages", ready: ".langagesDiv" },
    { name: "subject", query: "?c=langages&s=c&p=c", ready: ".cDiv" },
    { name: "chapter", query: "?c=langages&s=c&p=pointeurs", ready: ".pointeursDiv" },
    { name: "graph", query: "?view=graph", ready: ".knowledgeGraphDiv canvas" },
];

const VIEWPORTS = [
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
    { width: 1586, height: 1002 },
    { width: 2560, height: 1440 },
];

// Under this width the emulated device is a phone, with touch.
const PHONE_LIMIT = 600;

// Key of js/lang.js; the stored value is "" for French.
const LANGUAGE_KEY = "devpedia-lang";

const CHROME_CANDIDATES = [
    "google-chrome",
    "google-chrome-stable",
    "chromium",
    "chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
];

const MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".mp3": "audio/mpeg",
};

const TIMEOUT_MS = 30_000;
const QUIET_MS = 500;
const SETTLE_MS = 300;

const sleep = ms => new Promise(done => setTimeout(done, ms));

const log = message => console.log(`${new Date().toISOString()} ${message}`);

/**
 * @brief Creates the output folder, refused if it lies inside the repository.
 *
 * @param {string|undefined} argument path typed on the command line
 *
 * @returns {string} real path of the folder
 */
function prepareOutput(argument) {
    if (!argument)
        throw new Error("Usage: node scripts/capture-pages.mjs <output folder>");
    const inRepository = path => path === ROOT || path.startsWith(ROOT + sep);
    // Checked on the closest existing parent, so that nothing is created when refused.
    let existing = resolve(argument);
    while (!existsSync(existing))
        existing = dirname(existing);
    const target = resolve(realpathSync(existing) + resolve(argument).slice(existing.length));
    if (inRepository(target))
        throw new Error(`Output folder inside the repository: ${target}`);
    mkdirSync(target, { recursive: true });
    return target;
}

/**
 * @brief Serves the repository on a free local port.
 *
 * @returns {Promise<import("node:http").Server>} listening server
 */
function serveSite() {
    const server = createServer(async (request, response) => {
        try {
            const { pathname } = new URL(request.url, "http://localhost");
            const relative = decodeURIComponent(pathname);
            const file = relative.endsWith("/") ? `${relative}index.html` : relative;
            const path = join(ROOT, file);
            if (!path.startsWith(ROOT + sep))
                throw Object.assign(new Error("outside the site"), { code: "ENOENT" });
            const body = await readFile(path);
            const type = MIME_TYPES[extname(path)] ?? "application/octet-stream";
            response.writeHead(200, { "Content-Type": type });
            response.end(body);
        } catch (error) {
            const missing = error.code === "ENOENT" || error.code === "EISDIR";
            if (!missing)
                console.error(`Server error on ${request.url}: ${error.message}`);
            response.writeHead(missing ? 404 : 500);
            response.end();
        }
    });
    return new Promise((done, fail) => {
        server.once("error", fail);
        server.listen(0, "127.0.0.1", () => done(server));
    });
}

/**
 * @brief Starts the first Chrome found, headless and muted.
 *
 * @param {string} profile folder receiving the browser's profile, settings and cache
 *
 * @returns {Promise<import("node:child_process").ChildProcess>}
 */
async function startChrome(profile) {
    const candidates = process.env.CHROME_PATH
        ? [process.env.CHROME_PATH]
        : CHROME_CANDIDATES;
    const options = {
        stdio: "ignore",
        env: { ...process.env, XDG_CONFIG_HOME: profile, XDG_CACHE_HOME: profile },
    };
    const flags = [
        "--headless=new",
        "--mute-audio",
        "--no-first-run",
        "--disable-gpu",
        "--hide-scrollbars",
        "--remote-debugging-port=0",
        `--user-data-dir=${profile}`,
        "about:blank",
    ];
    for (const command of candidates) {
        const chrome = spawn(command, flags, options);
        const failure = await new Promise(done => {
            chrome.once("spawn", () => done(null));
            chrome.once("error", done);
        });
        if (!failure)
            return chrome;
        if (failure.code !== "ENOENT")
            throw new Error(`Cannot start ${command}: ${failure.message}`);
    }
    throw new Error(
        `Chrome not found (tried: ${candidates.join(", ")}). `
        + "Install it or set CHROME_PATH.",
    );
}

/**
 * @brief Connects to the started Chrome through its DevTools protocol.
 *
 * @param {import("node:child_process").ChildProcess} chrome
 * @param {string} profile
 *
 * @returns {Promise<{send: Function, listen: Function, close: Function}>}
 */
async function connect(chrome, profile) {
    const portFile = join(profile, "DevToolsActivePort");
    const deadline = Date.now() + TIMEOUT_MS;
    let lines = [];
    while (lines.length < 2) {
        if (chrome.exitCode !== null || Date.now() > deadline)
            throw new Error(`Chrome did not open its debugging port (${chrome.exitCode})`);
        await sleep(100);
        if (existsSync(portFile))
            lines = readFileSync(portFile, "utf8").split("\n");
    }
    const socket = new WebSocket(`ws://127.0.0.1:${lines[0]}${lines[1]}`);
    await new Promise((done, fail) => {
        socket.addEventListener("open", done);
        socket.addEventListener("error", () => fail(new Error("Chrome connection refused")));
    });
    const waiting = new Map();
    let listener = () => {};
    let lastId = 0;
    socket.addEventListener("message", ({ data }) => {
        const message = JSON.parse(data);
        if (!message.id)
            return listener(message.method, message.params);
        waiting.get(message.id)?.(message);
        waiting.delete(message.id);
    });
    const send = (method, params = {}, sessionId) => new Promise((done, fail) => {
        const id = ++lastId;
        const timer = setTimeout(
            () => fail(new Error(`Chrome did not answer ${method}`)),
            TIMEOUT_MS,
        );
        waiting.set(id, ({ result, error }) => {
            clearTimeout(timer);
            if (error)
                fail(new Error(`${method}: ${error.message}`));
            else
                done(result);
        });
        socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
    return {
        send,
        listen: callback => listener = callback,
        close: () => socket.close(),
    };
}

/**
 * @brief Opens a tab and follows its requests and errors.
 *
 * @param {{send: Function, listen: Function}} browser see connect()
 *
 * @returns {Promise<object>} send(), evaluate(), idle(), "pending", "problems" and "missing"
 */
async function openTab(browser) {
    const { targetId } = await browser.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await browser.send(
        "Target.attachToTarget",
        { targetId, flatten: true },
    );
    const send = (method, params) => browser.send(method, params, sessionId);
    const pending = new Map();
    const problems = new Set();
    const missing = new Set();
    let lastActivity = Date.now();
    browser.listen((method, params) => {
        if (method === "Network.requestWillBeSent") {
            pending.set(params.requestId, params.request.url);
            lastActivity = Date.now();
        } else if (method === "Network.responseReceived") {
            const { status, url } = params.response;
            // Only some pages have pre-generated audio: its absence is not a fault.
            if (status >= 400 && !new URL(url).pathname.startsWith("/audio/"))
                missing.add(`${status} ${url}`);
        } else if (["Network.loadingFinished", "Network.loadingFailed"].includes(method)) {
            if (method === "Network.loadingFailed" && !params.canceled)
                problems.add(`${params.errorText} ${pending.get(params.requestId)}`);
            pending.delete(params.requestId);
            lastActivity = Date.now();
        } else if (method === "Runtime.exceptionThrown") {
            const { exception, text } = params.exceptionDetails;
            problems.add(exception?.description ?? text);
        }
    });
    for (const domain of ["Page", "Runtime", "Network"])
        await send(`${domain}.enable`);
    const evaluate = async expression => {
        const { result, exceptionDetails } = await send(
            "Runtime.evaluate",
            { expression, awaitPromise: true, returnByValue: true },
        );
        if (exceptionDetails)
            throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value;
    };
    const idle = () => pending.size === 0 && Date.now() - lastActivity >= QUIET_MS;
    return { send, evaluate, idle, pending, problems, missing };
}

/**
 * @brief Loads a page, waits for it to be complete and writes its screenshot.
 *
 * @param {object} tab see openTab()
 * @param {{url: string, ready: string, language: string, file: string}} shot
 */
async function capture(tab, { url, ready, language, file }) {
    await tab.send("Page.navigate", { url: "about:blank" });
    // Chrome never reports the end of a request started by the page just left.
    tab.pending.clear();
    await tab.send("Page.navigate", { url });
    const rendered = `location.href !== "about:blank"
        && document.querySelector(${JSON.stringify(ready)}) !== null`;
    const deadline = Date.now() + TIMEOUT_MS;
    while (!(await tab.evaluate(rendered) && tab.idle())) {
        if (Date.now() > deadline) {
            const found = await tab.evaluate(rendered);
            const causes = [...tab.problems, ...tab.missing, ...tab.pending.values()];
            throw new Error(
                `${url} (${language || "fr"}): ${ready} ${found ? "shown" : "missing"}, `
                + `errors and unfinished requests: ${causes.join("; ") || "none"}`,
            );
        }
        await sleep(100);
    }
    const shown = await tab.evaluate("localStorage.getItem('" + LANGUAGE_KEY + "')");
    if (shown !== language)
        throw new Error(`${url}: stored language "${shown}" instead of "${language}"`);
    await tab.evaluate(`document.fonts.ready.then(() => new Promise(done =>
        requestAnimationFrame(() => requestAnimationFrame(() => done(true)))))`);
    await sleep(SETTLE_MS);
    const { data } = await tab.send("Page.captureScreenshot", { format: "png" });
    writeFileSync(file, Buffer.from(data, "base64"));
}

/**
 * @brief Captures every template, language and width.
 *
 * @param {object} tab see openTab()
 * @param {string} base address of the served site
 * @param {string} output folder receiving the images
 *
 * @returns {Promise<number>} number of images written
 */
async function captureAll(tab, base, output) {
    const listed = JSON.parse(readFileSync(join(ROOT, "structure/languages.json"), "utf8"));
    const languages = ["", ...listed.map(language => language.code)];
    await tab.send(
        "Emulation.setEmulatedMedia",
        { features: [{ name: "prefers-reduced-motion", value: "reduce" }] },
    );
    let count = 0;
    for (const language of languages) {
        const { identifier } = await tab.send("Page.addScriptToEvaluateOnNewDocument", {
            source: `if (location.protocol === "http:")
                localStorage.setItem("${LANGUAGE_KEY}", "${language}");`,
        });
        for (const { width, height } of VIEWPORTS) {
            const mobile = width < PHONE_LIMIT;
            await tab.send(
                "Emulation.setDeviceMetricsOverride",
                { width, height, deviceScaleFactor: 1, mobile },
            );
            await tab.send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
            for (const { name, query, ready } of TEMPLATES) {
                const image = `${name}-${language || "fr"}-${width}.png`;
                const file = join(output, image);
                await capture(tab, { url: base + query, ready, language, file });
                count++;
                log(`${count} ${image}`);
            }
        }
        await tab.send("Page.removeScriptToEvaluateOnNewDocument", { identifier });
    }
    return count;
}

async function main() {
    if (typeof WebSocket === "undefined")
        throw new Error(`Node 22 or later is needed, this is ${process.version}`);
    const output = prepareOutput(process.argv[2]);
    const profile = mkdtempSync(join(output, "chrome-profile-"));
    let server;
    let chrome;
    let browser;
    const release = async () => {
        server?.close();
        server?.closeAllConnections();
        if (chrome && chrome.exitCode === null && chrome.signalCode === null) {
            const exited = new Promise(done => chrome.once("exit", done));
            const forced = setTimeout(() => chrome.kill("SIGKILL"), 5000);
            // Asked through the protocol, Chrome also stops its helpers, which write the
            // profile; a signal alone is the fallback.
            const asked = browser?.send("Browser.close") ?? Promise.reject(new Error());
            asked.catch(() => chrome.kill());
            await exited;
            clearTimeout(forced);
        }
        browser?.close();
        // A failure here must not hide the error that ended the captures.
        try {
            rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
        } catch (error) {
            console.error(`capture-pages: profile left in ${profile}: ${error.message}`);
        }
    };
    for (const signal of ["SIGINT", "SIGTERM"])
        process.once(signal, () => release().finally(() => process.exit(1)));
    try {
        server = await serveSite();
        const base = `http://127.0.0.1:${server.address().port}/`;
        chrome = await startChrome(profile);
        browser = await connect(chrome, profile);
        const tab = await openTab(browser);
        log(`Site served on ${base}, images written to ${output}`);
        const count = await captureAll(tab, base, output);
        log(`${count} images written`);
        for (const address of tab.missing)
            log(`Warning, missing resource: ${address}`);
        if (tab.problems.size)
            throw new Error(`Images may be wrong:\n${[...tab.problems].join("\n")}`);
    } finally {
        await release();
    }
}

main().catch(error => {
    console.error(`capture-pages: ${error.message}`);
    process.exitCode = 1;
});
