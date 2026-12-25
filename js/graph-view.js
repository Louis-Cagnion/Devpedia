/*
 * Draws a graph on one canvas and drives its camera, selection and titles. Knows nothing of
 * chapters or pages: the caller gives a scene, so every graph of the site can use it.
 */
import {
    fitTransform,
    freeCentre,
    nearestPoint,
    project,
    sizeFactor,
} from "./graph-camera.js";
import { cloudCorners, NAME } from "./graph-cluster.js";
import { graphError } from "./graph-errors.js";
import { bindGestures, bindKeys } from "./graph-gestures.js";
import { placeLabels } from "./graph-labels.js";
import { buildStyle, dotRadius, labelOrder, mapDetail } from "./graph-scene.js";
import { createTitles } from "./graph-titles.js";
import { createTag } from "./tags.js";

const PADDING = 14;
const MAX_FIT_SCALE = 2;
// Room left around a map, whose category names need more than the edge of a local view.
const MAP_PADDING = { narrow: 28, wide: 56 };
// Chapter titles measured for one frame: far more than a screen can hold.
const MAX_CANDIDATES = 300;
// Zoom range, as multiples of the scale that shows everything.
const ZOOM_RANGE = { min: 0.6, max: 12 };
// Below this frame width, titles are wrapped narrower.
const NARROW = 600;
// Height of a name above the highest dot of its cloud: the largest dot and a margin.
const NAME_CLEARANCE = 16;
// Distance from a dot, in pixels, within which a pointer picks it.
const REACH = { touch: 18, other: 8 };
const FONTS = ['500 11px "Source Serif 4"', '700 13px "Source Serif 4"'];

/** @brief Colours and font of the site, read from css/base.css. */
function readTheme() {
    const root = getComputedStyle(document.documentElement);
    const color = name => root.getPropertyValue(name).trim();
    return {
        background: color("--bg-deep"),
        text: color("--text"),
        muted: color("--text-muted"),
        accent: color("--accent"),
        ring: color("--accent-warm"),
        font: getComputedStyle(document.body).fontFamily,
    };
}

/**
 * @brief Groups positions of "styles" that share a look, in stacking order, so that each look
 * is drawn with a single path.
 *
 * @param {{color: string, z: number, width: (number|undefined)}[]} styles
 *
 * @returns {{color: string, width: (number|undefined), z: number, items: number[]}[]}
 */
function batches(styles) {
    const groups = new Map();
    styles.forEach(({ color, width, z }, i) => {
        const key = `${z} ${color} ${width}`;
        const group = groups.get(key) ?? { color, width, z, items: [] };
        groups.set(key, group);
        group.items.push(i);
    });
    return [...groups.values()].sort((a, b) => a.z - b.z);
}

/** @brief Neighbour positions of each node of a scene. */
function adjacencyOf({ nodes, edges }) {
    const adjacency = nodes.map(() => []);
    for (const [a, b] of edges) {
        adjacency[a].push(b);
        adjacency[b].push(a);
    }
    return adjacency;
}

/**
 * @brief Creates the view of a graph. A scene is {nodes: {title, degree, color}[], edges:
 * number[][], center: ?number, arrange: room => places, map}: "arrange"
 * answers a room {width, height}. With "map" ({clusters: {title, x, y}[]}, see mapScene()), it
 * gives one world point per node; without, {positions, clouds: {title, x, y, radius, top}[]}
 * around "center". An optional "near: position => {first, second}" says what a selection
 * keeps, its neighbours by default.
 *
 * @param {{frame: HTMLElement, stage: HTMLElement, card: HTMLElement}} parts focusable frame,
 * element that receives the canvas and the pointer, panel laid over it
 * @param {{d3: object, cooperative: boolean, signal: AbortSignal,
 * onSelect: (position: ?number) => void}} options "signal" releases the view
 *
 * @returns {{show: Function, zoomBy: Function, fit: Function, select: Function,
 * reveal: (position: number) => void, refresh: Function}} "refresh" redraws after "near" or
 * the card has changed
 */
export function createGraphView({ frame, stage, card }, options) {
    const { d3, cooperative, signal, onSelect } = options;
    const canvas = createTag("canvas", { "aria-hidden": "true" });
    stage.append(canvas);
    const context = canvas.getContext("2d");
    if (!context)
        throw graphError("canvas 2D indisponible", { key: "graphErrorCanvas" });
    const theme = readTheme();
    const titles = createTitles(context, theme);
    let size = { width: 0, height: 0 };
    let scene = null;
    let points = [];
    // Category clouds of a local view; a map has none.
    let clouds = [];
    let transform = d3.zoomIdentity;
    // Scale that shows the whole scene: the zoom levels of a map are multiples of it.
    let fitScale = 1;
    let selected = null;
    // Caches, dropped when the scene or the selection changes.
    let style = null;
    let order = null;
    // Set once the reader has moved the camera: a resize then keeps it.
    let moved = false;
    let request = 0;

    const behaviour = d3.zoom().on("zoom", event => {
        transform = event.transform;
        schedule();
    });
    const selection = d3.select(canvas).call(behaviour).on("dblclick.zoom", null);

    function schedule() {
        if (!request && !signal.aborted)
            request = requestAnimationFrame(draw);
    }

    const nearOf = () => (selected === null ? undefined : scene.near?.(selected));

    const radiusOf = (position, factor) => dotRadius(
        scene.nodes[position].degree,
        factor,
        position === (selected ?? scene.center),
    );

    /**
     * @brief Title of a chapter as a candidate for placeLabels(); the chosen one is forced.
     *
     * @param {number} position in scene.nodes
     * @param {number} factor zoom multiplier of the dots
     * @param {string} look see createTitles()
     *
     * @returns {object}
     */
    function titleOf(position, factor, look) {
        const forced = position === (selected ?? scene.center);
        return {
            position,
            forced,
            radius: radiusOf(position, factor),
            ...project(transform, points[position]),
            ...titles.box(scene.nodes[position].title, forced ? "focus" : look),
        };
    }

    /** @brief A category name as a candidate, centred on the screen point "anchor". */
    const nameOf = (title, anchor) => ({
        cluster: true,
        radius: 0,
        ...anchor,
        ...titles.box(title, "cluster"),
    });

    /**
     * @brief Titles of a local view, best first: the chosen chapter, the names above the
     * clouds, then the chapters.
     */
    function localTitles(factor) {
        const look = size.width < NARROW ? "dot" : "wideDot";
        order ??= labelOrder(scene, selected, nearOf());
        const [chosen, ...others] = order.map(position =>
            ({ ...titleOf(position, factor, look), corners: true }));
        const names = clouds.map(({ title, x, y, radius, top }) => {
            const rim = project(transform, { x, y: y - radius });
            const highest = project(transform, { x, y: top });
            const name = nameOf(title, rim);
            // At the top of the disc, or lower when its highest dot is far below.
            const bottom = Math.max(rim.y - NAME.lift, highest.y - NAME_CLEARANCE);
            return { ...name, y: bottom - name.height / 2 };
        });
        return [chosen, ...names, ...others];
    }

    /**
     * @brief Category names and chapter titles of a map, best first, and how many chapter
     * titles may be written.
     */
    function mapTitles(factor) {
        const { names, limit } = mapDetail(
            transform.k / fitScale,
            selected !== null,
            size.width * size.height,
        );
        const candidates = (names ? scene.map.clusters : [])
            .map(cluster => nameOf(cluster.title, project(transform, cluster)));
        if (!limit)
            return { candidates, limit };
        order ??= labelOrder(scene, selected, nearOf());
        let measured = 0;
        for (const position of order) {
            const { x, y } = project(transform, points[position]);
            if (x < 0 || x > size.width || y < 0 || y > size.height)
                continue;
            candidates.push(titleOf(position, factor, "chapter"));
            measured += 1;
            if (measured === MAX_CANDIDATES)
                break;
        }
        return { candidates, limit };
    }

    /**
     * @brief Rectangles no title may cover: the card, and the dots of a local view. The
     * hundreds of dots of a map would leave no room for any title.
     */
    function obstacles(factor) {
        const boxes = (scene.map ? [] : points).map((point, position) => {
            const { x, y } = project(transform, point);
            // Half a pixel in: rounding must not refuse a title placed exactly 3 px away.
            const half = radiusOf(position, factor) - 0.5;
            return { left: x - half, top: y - half, width: 2 * half, height: 2 * half };
        });
        if (!card.hidden)
            boxes.push(cardBox());
        return boxes;
    }

    function drawLinks() {
        for (const { color, width, items } of style.links) {
            context.beginPath();
            for (const i of items) {
                const [a, b] = scene.edges[i];
                const from = project(transform, points[a]);
                const to = project(transform, points[b]);
                context.moveTo(from.x, from.y);
                context.lineTo(to.x, to.y);
            }
            context.strokeStyle = color;
            context.lineWidth = width;
            context.stroke();
        }
    }

    function drawDots() {
        for (const { color, items } of style.dots) {
            context.beginPath();
            for (const i of items) {
                const { x, y } = project(transform, points[i]);
                const radius = style.radii[i];
                context.moveTo(x + radius, y);
                context.arc(x, y, radius, 0, 2 * Math.PI);
            }
            context.fillStyle = color;
            context.fill();
        }
    }

    /** @brief Matches the canvas to the frame and to the density of the screen. */
    function sizeCanvas() {
        const ratio = window.devicePixelRatio || 1;
        const width = Math.round(size.width * ratio);
        const height = Math.round(size.height * ratio);
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
        }
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        context.clearRect(0, 0, size.width, size.height);
    }

    function draw() {
        request = 0;
        // Nothing to draw in a collapsed block.
        if (!points.length || !stage.clientWidth)
            return;
        const factor = sizeFactor(transform.k);
        if (style?.factor !== factor) {
            const built = buildStyle(scene, { selected, theme, factor, near: nearOf() });
            style = {
                factor,
                radii: built.nodes.map(node => node.radius),
                links: batches(built.edges),
                dots: batches(built.nodes),
            };
        }
        sizeCanvas();
        drawLinks();
        drawDots();
        const focus = selected ?? scene.center;
        const { candidates, limit } = scene.map
            ? mapTitles(factor)
            : { candidates: localTitles(factor) };
        const labels = placeLabels(candidates, {
            ...size,
            obstacles: obstacles(factor),
            limit,
        });
        titles.draw(labels, focus === null ? null : {
            ...project(transform, points[focus]),
            radius: radiusOf(focus, factor),
        });
    }

    function fit() {
        if (!points.length)
            return;
        const mapPadding = MAP_PADDING[size.width < NARROW ? "narrow" : "wide"];
        const framed = scene.map ? points : cloudCorners(clouds);
        const { k, x, y } = fitTransform(framed, size.width, size.height, {
            padding: scene.map ? mapPadding : PADDING,
            // The names of a local view keep their screen size: its clouds are not enlarged.
            maxScale: scene.map ? MAX_FIT_SCALE : 1,
        });
        fitScale = k;
        behaviour.scaleExtent([k * ZOOM_RANGE.min, Math.max(k * ZOOM_RANGE.max, 3)]);
        selection.call(behaviour.transform, d3.zoomIdentity.translate(x, y).scale(k));
        moved = false;
    }

    /** @brief Positions the scene for the current frame and shows all of it. */
    function layout() {
        const places = scene.arrange({
            width: size.width - 2 * PADDING,
            height: size.height - 2 * PADDING,
        });
        ({ positions: points, clouds } = scene.map
            ? { positions: places, clouds: [] }
            : places);
        fit();
    }

    function resize() {
        const next = { width: stage.clientWidth, height: stage.clientHeight };
        // A collapsed block measures zero: the last frame is kept for its reopening.
        if (!next.width || !next.height)
            return;
        const old = size;
        size = next;
        if (next.width === old.width && next.height === old.height) {
            schedule();
            return;
        }
        behaviour.extent([[0, 0], [size.width, size.height]]);
        if (!scene)
            return;
        // A scene follows the shape of its frame, unless the reader has moved the camera.
        if (!moved || !points.length)
            layout();
        else
            selection.call(
                behaviour.translateBy,
                (size.width - old.width) / 2 / transform.k,
                (size.height - old.height) / 2 / transform.k,
            );
        schedule();
    }

    function pan(dx, dy) {
        moved = true;
        selection.call(behaviour.translateBy, dx / transform.k, dy / transform.k);
    }

    /** @brief Box of the card laid over the frame, or null. */
    const cardBox = () => (card.hidden ? null : {
        left: card.offsetLeft,
        top: card.offsetTop,
        width: card.offsetWidth,
        height: card.offsetHeight,
    });

    /** @brief World point under a screen point, the reverse of project(). */
    function worldAt(screen) {
        const { k, x, y } = transform;
        return { x: (screen.x - x) / k, y: (screen.y - y) / k };
    }

    /** @brief Moves a dot to the middle of the free part of the frame. */
    function centreOn(position) {
        const target = freeCentre(size, cardBox());
        const point = project(transform, points[position]);
        pan(target.x - point.x, target.y - point.y);
    }

    /**
     * @brief Zooms about "anchor". Without one (buttons, keys), a map aims at the selection,
     * else when zooming in at the chapter nearest to the middle: the middle may be empty.
     */
    function zoomBy(factor, anchor) {
        moved = true;
        let about = anchor ?? { x: size.width / 2, y: size.height / 2 };
        if (!anchor && scene?.map && points.length && (selected !== null || factor > 1)) {
            about = freeCentre(size, cardBox());
            centreOn(selected ?? nearestPoint(points, worldAt(about)));
        }
        selection.call(behaviour.scaleBy, factor, [about.x, about.y]);
    }

    /** @brief Moves the selected dot back into sight when the card hides it. */
    function uncover() {
        if (selected === null || card.hidden || !points.length)
            return;
        const point = project(transform, points[selected]);
        const covered = point.x < card.offsetLeft + card.offsetWidth + 16
            && point.y > card.offsetTop - 16;
        if (covered)
            centreOn(selected);
    }

    /**
     * @brief Selects a node, or nothing, then moves a node hidden by the card back into sight.
     */
    function select(position) {
        if (position === selected)
            return;
        selected = position;
        style = null;
        order = null;
        onSelect(position);
        schedule();
        uncover();
    }

    /** @brief Selects a node and moves the camera to it if it is out of the frame. */
    function reveal(position) {
        select(position);
        const { x, y } = project(transform, points[position]);
        if (x < 0 || x > size.width || y < 0 || y > size.height)
            centreOn(position);
    }

    function refresh() {
        style = null;
        order = null;
        uncover();
        schedule();
    }

    /**
     * @brief Keyboard counterpart of a click, on a map: brings the chapter nearest to the
     * middle under it, even from an empty area, then picks it.
     */
    function aim() {
        if (!scene?.map || !points.length)
            return;
        const position = nearestPoint(
            points,
            worldAt({ x: size.width / 2, y: size.height / 2 }),
        );
        const point = project(transform, points[position]);
        pan(size.width / 2 - point.x, size.height / 2 - point.y);
        select(position);
    }

    /** @brief Position of the dot under a point of the stage, or null. */
    function pick({ x, y }, pointerType) {
        const factor = sizeFactor(transform.k);
        let best = null;
        let bestGap = pointerType === "touch" ? REACH.touch : REACH.other;
        points.forEach((node, position) => {
            const point = project(transform, node);
            const radius = radiusOf(position, factor);
            const gap = Math.hypot(point.x - x, point.y - y) - radius;
            if (gap <= bestGap) {
                best = position;
                bestGap = gap;
            }
        });
        return best;
    }

    // Arrows then work at once, without a focus ring around a clicked graph.
    const focusFrame = () => frame.focus({ preventScroll: true, focusVisible: false });
    bindGestures(stage, {
        cooperative,
        signal,
        onZoom: zoomBy,
        onMove: () => (moved = true),
        // A finger may only be scrolling the page: it takes the focus once it has tapped.
        onPress: pointerType => pointerType !== "touch" && focusFrame(),
        onTap: (point, pointerType) => {
            focusFrame();
            select(pick(point, pointerType));
        },
    });
    bindKeys(frame, { pan, zoom: zoomBy, fit, clear: () => select(null), aim, signal });
    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    // A screen of another density leaves the frame's size, but fires this event.
    window.addEventListener("resize", schedule, { signal });
    for (const font of FONTS) {
        const redraw = () => {
            titles.reset();
            schedule();
        };
        document.fonts.load(font).then(redraw, redraw);
    }
    signal.addEventListener("abort", () => {
        cancelAnimationFrame(request);
        observer.disconnect();
        selection.on(".zoom", null);
        // Frees the canvas memory at once, without waiting for the garbage collector.
        canvas.width = 0;
        canvas.height = 0;
    }, { once: true });

    return {
        show(nextScene) {
            scene = { ...nextScene, adjacency: adjacencyOf(nextScene) };
            points = [];
            style = null;
            order = null;
            moved = false;
            selected = null;
            onSelect(null);
            if (size.width)
                layout();
            resize();
        },
        zoomBy,
        fit,
        select,
        reveal,
        refresh,
    };
}
