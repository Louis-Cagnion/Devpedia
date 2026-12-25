/*
 * Input rules of a graph. Dragging and pinching stay with d3-zoom; the wheel, the tap that
 * selects, the keyboard and "scroll the page first" are decided here.
 */
import { wheelFactor } from "./graph-camera.js";

const TAP_MOVE = 6;
const PAN_STEP = 60;
const ZOOM_STEP = 1.4;

/**
 * @brief Binds wheel, tap and one-finger rules on the element that holds the canvas.
 *
 * The wheel over the frame zooms and never scrolls the page, except over a card long enough
 * to scroll. In "cooperative" mode (graph inside a chapter), a single finger scrolls the page
 * and two fingers move the graph.
 *
 * @param {HTMLElement} stage parent of the canvas, so that these capture listeners run before
 * d3-zoom's own; its parent is the frame of the graph
 * @param {{cooperative: boolean, signal: AbortSignal, onZoom: Function, onTap: Function,
 * onMove: Function, onPress: Function}} on onZoom(factor, point), onTap(point, pointerType),
 * onMove() after a drag or pinch, onPress(pointerType) when a button or finger goes down
 */
export function bindGestures(stage, { cooperative, signal, onZoom, onTap, onMove, onPress }) {
    const pointOf = ({ clientX, clientY }) => {
        const rect = stage.getBoundingClientRect();
        return { x: clientX - rect.left, y: clientY - rect.top };
    };
    const capture = { capture: true, signal };
    // Capture on the frame: d3-zoom, listening below, never sees a stopped event.
    stage.parentElement.addEventListener("wheel", event => {
        event.stopPropagation();
        const card = event.target.closest(".relatedCard");
        if (!event.ctrlKey && card && card.scrollHeight > card.clientHeight)
            return;
        event.preventDefault();
        onZoom(wheelFactor(event), pointOf(event));
    }, { capture: true, passive: false, signal });
    // d3-zoom would cancel a lone finger's events, and so keep the page from scrolling.
    let twoFingers = false;
    const holdBack = event => {
        twoFingers ||= event.touches.length > 1;
        if (cooperative && !twoFingers)
            event.stopPropagation();
        twoFingers &&= event.touches.length > 0;
    };
    for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"])
        stage.addEventListener(type, holdBack, { capture: true, passive: true, signal });

    const down = new Map();
    let tap = null;
    stage.addEventListener("pointerdown", event => {
        down.set(event.pointerId, { x: event.clientX, y: event.clientY });
        tap = down.size === 1 && event.button === 0 ? event.pointerId : null;
        onPress(event.pointerType);
    }, capture);
    window.addEventListener("pointermove", event => {
        const start = down.get(event.pointerId);
        if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) < TAP_MOVE)
            return;
        tap = null;
        if (!cooperative || event.pointerType !== "touch" || down.size > 1)
            onMove();
    }, capture);
    window.addEventListener("pointerup", event => {
        if (down.delete(event.pointerId) && tap === event.pointerId)
            onTap(pointOf(event), event.pointerType);
    }, capture);
    window.addEventListener("pointercancel", event => {
        down.delete(event.pointerId);
        tap = null;
    }, capture);
}

/**
 * @brief Arrows move, + and - zoom, 0 shows everything and Enter picks what is in the middle
 * when the frame has the focus; Escape drops the selection from anywhere inside it. Shortcuts
 * with Ctrl, Alt or Meta stay with the browser.
 *
 * @param {HTMLElement} frame focusable graph container
 * @param {{pan: Function, zoom: Function, fit: Function, clear: Function, aim: Function,
 * signal: AbortSignal}} actions
 */
export function bindKeys(frame, { pan, zoom, fit, clear, aim, signal }) {
    const keys = {
        ArrowLeft: () => pan(PAN_STEP, 0),
        ArrowRight: () => pan(-PAN_STEP, 0),
        ArrowUp: () => pan(0, PAN_STEP),
        ArrowDown: () => pan(0, -PAN_STEP),
        "+": () => zoom(ZOOM_STEP),
        "=": () => zoom(ZOOM_STEP),
        "-": () => zoom(1 / ZOOM_STEP),
        0: fit,
        Enter: aim,
    };
    frame.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            // The focus may sit in the card, which closing hides.
            frame.focus({ preventScroll: true });
            clear();
            return;
        }
        const action = event.target === frame && keys[event.key];
        if (!action || event.ctrlKey || event.metaKey || event.altKey)
            return;
        event.preventDefault();
        action();
    }, { signal });
}
