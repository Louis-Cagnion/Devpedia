/*
 * Camera of a graph: screen = world * k + (x, y), the three numbers of a d3-zoom transform.
 * Pure functions.
 */

// Zoom factor of one press on a button or a key.
export const ZOOM_STEP = 1.4;

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

/**
 * @brief Screen position of a world point.
 *
 * @param {{k: number, x: number, y: number}} transform
 * @param {{x: number, y: number}} point world coordinates
 *
 * @returns {{x: number, y: number}}
 */
export function project({ k, x, y }, point) {
    return { x: point.x * k + x, y: point.y * k + y };
}

/**
 * @brief Transform that shows every point, centred, inside a padded viewport.
 *
 * @param {{x: number, y: number}[]} points non-empty list of world points
 * @param {number} width viewport width in CSS pixels
 * @param {number} height viewport height in CSS pixels
 * @param {{padding: number, maxScale: number}} limits
 *
 * @returns {{k: number, x: number, y: number}}
 */
export function fitTransform(points, width, height, { padding, maxScale }) {
    let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const { x, y } of points) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
    }
    const room = size => Math.max(size - 2 * padding, size / 2);
    const scaleX = maxX > minX ? room(width) / (maxX - minX) : maxScale;
    const scaleY = maxY > minY ? room(height) / (maxY - minY) : maxScale;
    const k = Math.min(scaleX, scaleY, maxScale);
    return {
        k,
        x: width / 2 - ((minX + maxX) / 2) * k,
        y: height / 2 - ((minY + maxY) / 2) * k,
    };
}

/**
 * @brief Size multiplier of the dots at a given scale: grows like the square root of the
 * zoom, in steps of 20 %, so that the styles are rebuilt only now and then.
 *
 * @param {number} k camera scale
 *
 * @returns {number}
 */
export function sizeFactor(k) {
    const step = Math.log(1.2);
    const raw = clamp(Math.sqrt(k / 0.5), 0.6, 2.6);
    return Math.exp(Math.round(Math.log(raw) / step) * step);
}

/**
 * @brief Position of the point closest to a target.
 *
 * @param {{x: number, y: number}[]} points
 * @param {{x: number, y: number}} target in the same coordinates
 *
 * @returns {?number} null for an empty list
 */
export function nearestPoint(points, target) {
    let best = null;
    let bestGap = Infinity;
    points.forEach(({ x, y }, position) => {
        const gap = Math.hypot(x - target.x, y - target.y);
        if (gap < bestGap) {
            best = position;
            bestGap = gap;
        }
    });
    return best;
}

/**
 * @brief Middle of the part of a frame that a card laid over its bottom left corner leaves.
 *
 * @param {{width: number, height: number}} size of the frame
 * @param {?{left: number, top: number, width: number}} card null without a card
 *
 * @returns {{x: number, y: number}}
 */
export function freeCentre({ width, height }, card) {
    if (!card)
        return { x: width / 2, y: height / 2 };
    const right = card.left + card.width;
    // A card as wide as the frame only leaves the room above it.
    return right > width * 0.6
        ? { x: width / 2, y: card.top / 2 }
        : { x: (right + width) / 2, y: height / 2 };
}

/**
 * @brief Zoom factor of a wheel event.
 *
 * @param {{deltaY: number, deltaMode: number, ctrlKey: boolean}} event a WheelEvent
 *
 * @returns {number}
 */
export function wheelFactor({ deltaY, deltaMode, ctrlKey }) {
    const pixels = deltaY * [1, 16, 400][deltaMode];
    // A trackpad pinch arrives as ctrl + small deltas; a ctrl + mouse notch is capped.
    return ctrlKey
        ? Math.exp(-clamp(pixels, -30, 30) * 0.01)
        : Math.exp(-clamp(pixels, -200, 200) * 0.002);
}
