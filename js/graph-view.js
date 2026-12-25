/*
 * Draws a graph on one canvas and drives its camera, selection and titles. Knows nothing of
 * chapters or pages: the caller gives a scene, so every graph of the site can use it.
 */
import { fitTransform, project, sizeFactor } from "./graph-camera.js";
import { bindGestures, bindKeys } from "./graph-gestures.js";
import { placeLabels } from "./graph-labels.js";
import { buildStyle, dotRadius, labelOrder } from "./graph-scene.js";
import { createTitles } from "./graph-titles.js";
import { createTag } from "./tags.js";

const PADDING = 14;
const MAX_FIT_SCALE = 2;
// Zoom range, as multiples of the scale that shows everything.
const ZOOM_RANGE = { min: 0.6, max: 12 };
// Below this frame width, titles are wrapped narrower.
const NARROW = 600;
// Distance from a dot, in pixels, within which a pointer picks it.
const REACH = { touch: 18, other: 8 };
const FONTS = ["500 11px Inter", "700 13px Inter"];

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
 * number[][], center: number, firstCount: number, arrange: room => points}: "arrange" gives
 * one world point per node for a room {width, height}.
 *
 * @param {{frame: HTMLElement, stage: HTMLElement, card: HTMLElement}} parts focusable frame,
 * element that receives the canvas and the pointer, panel laid over it
 * @param {{d3: object, cooperative: boolean, signal: AbortSignal,
 * onSelect: (position: ?number) => void}} options "signal" releases the view
 *
 * @returns {{show: (scene: object) => void, zoomBy: Function, fit: Function,
 * select: (position: ?number) => void}}
 */
export function createGraphView({ frame, stage, card }, options) {
    const { d3, cooperative, signal, onSelect } = options;
    const canvas = createTag("canvas", { "aria-hidden": "true" });
    stage.append(canvas);
    const context = canvas.getContext("2d");
    if (!context)
        throw new Error("canvas 2D indisponible");
    const theme = readTheme();
    const titles = createTitles(context, theme);
    let size = { width: 0, height: 0 };
    let scene = null;
    let points = [];
    let transform = d3.zoomIdentity;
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

    const radiusOf = (position, factor) => dotRadius(
        scene.nodes[position].degree,
        factor,
        position === (selected ?? scene.center),
    );

    /** @brief Titles to place, best first. */
    function titleCandidates(factor) {
        const focus = selected ?? scene.center;
        const look = size.width < NARROW ? "spoke" : "wideSpoke";
        const hub = project(transform, points[scene.center]);
        order ??= labelOrder(scene, selected);
        const candidates = order.map(position => {
            const forced = position === focus;
            return {
                position,
                forced,
                radius: radiusOf(position, factor),
                hub: forced ? null : hub,
                ...project(transform, points[position]),
                ...titles.box(scene.nodes[position].title, forced ? "focus" : look),
            };
        });
        // The first level before the second, then short titles first: more of them named.
        const far = ({ position }) => position > scene.firstCount;
        return candidates.sort((a, b) => b.forced - a.forced
            || far(a) - far(b)
            || a.height - b.height);
    }

    /** @brief Rectangles no title may cover: the dots and the card. */
    function obstacles(factor) {
        const boxes = points.map((point, position) => {
            const { x, y } = project(transform, point);
            // Half a pixel in: rounding must not refuse a title placed exactly 3 px away.
            const half = radiusOf(position, factor) - 0.5;
            return { left: x - half, top: y - half, width: 2 * half, height: 2 * half };
        });
        if (!card.hidden)
            boxes.push({
                left: card.offsetLeft,
                top: card.offsetTop,
                width: card.offsetWidth,
                height: card.offsetHeight,
            });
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
            const built = buildStyle(scene, { selected, theme, factor });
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
        const labels = placeLabels(titleCandidates(factor), {
            ...size,
            obstacles: obstacles(factor),
        });
        titles.draw(labels, {
            ...project(transform, points[focus]),
            radius: radiusOf(focus, factor),
        });
    }

    function fit() {
        if (!points.length)
            return;
        const { k, x, y } = fitTransform(points, size.width, size.height, {
            padding: PADDING,
            maxScale: MAX_FIT_SCALE,
        });
        behaviour.scaleExtent([k * ZOOM_RANGE.min, Math.max(k * ZOOM_RANGE.max, 3)]);
        selection.call(behaviour.transform, d3.zoomIdentity.translate(x, y).scale(k));
        moved = false;
    }

    /** @brief Positions the scene for the current frame and shows all of it. */
    function layout() {
        points = scene.arrange({
            width: size.width - 2 * PADDING,
            height: size.height - 2 * PADDING,
        });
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
        // A star follows the shape of its frame, unless the reader has moved the camera.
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

    function zoomBy(factor, anchor = { x: size.width / 2, y: size.height / 2 }) {
        moved = true;
        selection.call(behaviour.scaleBy, factor, [anchor.x, anchor.y]);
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
        if (position === null || card.hidden)
            return;
        const point = project(transform, points[position]);
        const covered = point.x < card.offsetLeft + card.offsetWidth + 16
            && point.y > card.offsetTop - 16;
        if (covered)
            pan(size.width / 2 - point.x, size.height * 0.3 - point.y);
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
    bindKeys(frame, { pan, zoom: zoomBy, fit, clear: () => select(null), signal });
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
    };
}
