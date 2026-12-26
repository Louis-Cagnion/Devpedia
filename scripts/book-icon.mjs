/*
 * The icons of the site: the "book-open" symbol of assets/icons/sprite.svg, the only place
 * where its drawing is written, in the accent on the ground colour of css/base.css. Traced
 * here pixel by pixel: no browser nor image package.
 */
import fs from "node:fs";
import { encodePng } from "./png-encoder.mjs";

const SPRITE = new URL("../assets/icons/sprite.svg", import.meta.url);
const ICONS = new URL("../icons/", import.meta.url);
const GROUND = [0x04, 0x18, 0x1d]; // --bg
const ACCENT = [0x7c, 0xc7, 0xb2]; // --accent
const GRID = 24;
const ARC_STEPS = 16;
// Up to this size the icon is a browser tab's: the book fills it, with a heavier stroke.
const TAB_SIZE = 48;
// Part of the image the 24 grid takes; iOS and Android round the corners of the large ones.
const TAB_SPAN = 1.05;
const APP_SPAN = 0.72;
// The thinnest stroke, in pixels, which stays a line at 16px.
const MIN_STROKE = 1.8;

/**
 * @brief The points of a circular arc of an SVG path, its start left out.
 *
 * @param {number[]} from [x, y]
 * @param {number[]} values radius, radius, rotation, large flag, sweep flag, end x, end y:
 *   equal radii only
 *
 * @returns {number[][]}
 */
function arcPoints(from, [radius, , , large, sweep, x, y]) {
    const half = [(from[0] - x) / 2, (from[1] - y) / 2];
    const chord = half[0] ** 2 + half[1] ** 2;
    const sign = large === sweep ? -1 : 1;
    const factor = sign * Math.sqrt(Math.max(0, radius ** 2 - chord) / chord);
    const centre = [
        (from[0] + x) / 2 + factor * half[1],
        (from[1] + y) / 2 - factor * half[0],
    ];
    const start = Math.atan2(from[1] - centre[1], from[0] - centre[0]);
    let turn = Math.atan2(y - centre[1], x - centre[0]) - start;
    if (sweep && turn < 0) turn += 2 * Math.PI;
    if (!sweep && turn > 0) turn -= 2 * Math.PI;
    return Array.from({ length: ARC_STEPS }, (_, step) => {
        const angle = start + turn * (step + 1) / ARC_STEPS;
        return [
            centre[0] + radius * Math.cos(angle),
            centre[1] + radius * Math.sin(angle),
        ];
    });
}

// Numbers each command takes, and the points it adds from the current one.
const COMMANDS = {
    M: [2, (_, [x, y]) => [[x, y]]],
    L: [2, (_, [x, y]) => [[x, y]]],
    H: [1, ([, y], [x]) => [[x, y]]],
    V: [1, ([x], [y]) => [[x, y]]],
    h: [1, ([x, y], [dx]) => [[x + dx, y]]],
    v: [1, ([x, y], [dy]) => [[x, y + dy]]],
    A: [7, arcPoints],
    a: [7, (from, values) => arcPoints(
        from,
        [...values.slice(0, 5), from[0] + values[5], from[1] + values[6]],
    )],
};

/**
 * @brief Turns the data of one SVG path into straight segments.
 *
 * @param {string} data commands of COMMANDS and "z"
 *
 * @returns {number[][][]} pairs of [x, y]
 *
 * @throws {Error} on any other command
 */
function segmentsOf(data) {
    const segments = [];
    let first;
    let current = [0, 0];
    const lineTo = point => {
        segments.push([current, point]);
        current = point;
    };
    for (const [, letter, rest] of data.matchAll(/([a-z])([^a-z]*)/gi)) {
        if (letter === "z" || letter === "Z") {
            lineTo(first);
            continue;
        }
        if (!COMMANDS[letter])
            throw new Error(`book-open: path command "${letter}" is not traced`);
        const [count, points] = COMMANDS[letter];
        const numbers = (rest.match(/-?(?:\d*\.)?\d+/g) ?? []).map(Number);
        for (let at = 0; at < numbers.length; at += count) {
            const added = points(current, numbers.slice(at, at + count));
            if (letter === "M" && at === 0)
                first = current = added[0];
            else
                added.forEach(lineTo);
        }
    }
    return segments;
}

/**
 * @brief Reads the segments of the book in the sprite.
 *
 * @returns {number[][][]}
 *
 * @throws {Error} if the sprite has no such symbol
 */
function bookSegments() {
    const sprite = fs.readFileSync(SPRITE, "utf-8");
    const symbol = sprite.match(/<symbol id="book-open"[\s\S]*?<\/symbol>/)?.[0];
    if (!symbol) throw new Error(`no "book-open" symbol in ${SPRITE.pathname}`);
    return [...symbol.matchAll(/\bd="([^"]+)"/g)].flatMap(([, data]) => segmentsOf(data));
}

/** @brief The distance from a point to a segment. */
function distance([x, y], [[ax, ay], [bx, by]]) {
    const [dx, dy] = [bx - ax, by - ay];
    const length = dx * dx + dy * dy;
    const along = length ? ((x - ax) * dx + (y - ay) * dy) / length : 0;
    const at = Math.min(1, Math.max(0, along));
    return Math.hypot(x - ax - at * dx, y - ay - at * dy);
}

/**
 * @brief Renders the icon of one size.
 *
 * @param {number} size width and height in pixels
 *
 * @returns {Buffer} opaque RGBA pixels, row by row
 */
export function renderBookIcon(size) {
    const segments = bookSegments();
    const scale = size * (size <= TAB_SIZE ? TAB_SPAN : APP_SPAN) / GRID;
    const halfStroke = Math.max(2 * scale, MIN_STROKE) / 2;
    const unit = at => (at + 0.5 - size / 2) / scale + GRID / 2;
    const pixels = Buffer.alloc(size * size * 4);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const point = [unit(x), unit(y)];
            const nearest = segments.reduce(
                (least, segment) => Math.min(least, distance(point, segment)),
                Infinity,
            );
            // The part of the pixel the stroke covers, which smooths its edges.
            const cover = Math.min(1, Math.max(0, halfStroke - nearest * scale + 0.5));
            const mixed = GROUND.map(
                (value, c) => Math.round(value + (ACCENT[c] - value) * cover),
            );
            pixels.set([...mixed, 255], (y * size + x) * 4);
        }
    }
    return pixels;
}

/**
 * @brief Writes icons/<prefix>-<size>.png for each size.
 *
 * @param {string} prefix
 * @param {number[]} sizes
 */
export function writeBookIcons(prefix, sizes) {
    fs.mkdirSync(ICONS, { recursive: true });
    for (const size of sizes) {
        const name = `${prefix}-${size}.png`;
        fs.writeFileSync(new URL(name, ICONS), encodePng(size, renderBookIcon(size)));
        console.log(`icons/${name}`);
    }
}
