/*
 * Text of a graph canvas: measures the titles, then writes them and the ring of the chosen
 * chapter.
 */
import { wrapText } from "./graph-labels.js";

const LOOKS = {
    spoke: { size: 11, weight: 500, maxWidth: 112 },
    wideSpoke: { size: 11, weight: 500, maxWidth: 180 },
    chapter: { size: 12, weight: 500, maxWidth: 168 },
    cluster: { size: 13, weight: 700, maxWidth: 132 },
    focus: { size: 13, weight: 700, maxWidth: 188 },
};

/**
 * @brief Titles drawn on "context", with cached measures.
 *
 * @param {CanvasRenderingContext2D} context
 * @param {{background: string, text: string, ring: string, font: string}} theme
 *
 * @returns {{box: Function, draw: Function, reset: Function}} "reset" forgets the measures,
 * once the web font has arrived
 */
export function createTitles(context, theme) {
    const boxes = new Map();
    const fontOf = ({ weight, size }) => `${weight} ${size}px ${theme.font}`;

    /**
     * @brief Lines and size of a title of a given look.
     *
     * @param {string} text
     * @param {keyof typeof LOOKS} look
     *
     * @returns {{lines: string[], width: number, height: number, look: string}}
     */
    function box(text, look) {
        const key = `${look} ${text}`;
        if (!boxes.has(key)) {
            const style = LOOKS[look];
            context.font = fontOf(style);
            const measure = line => context.measureText(line).width;
            const lines = wrapText(text, style.maxWidth, measure);
            boxes.set(key, {
                lines,
                look,
                width: Math.ceil(Math.max(...lines.map(measure))) + 4,
                height: lines.length * (style.size + 3) + 2,
            });
        }
        return boxes.get(key);
    }

    /**
     * @brief Draws the ring, then the placed titles.
     *
     * @param {object[]} labels placed candidates, see placeLabels()
     * @param {?{x: number, y: number, radius: number}} ring dot of the chosen chapter
     */
    function draw(labels, ring) {
        if (ring) {
            context.beginPath();
            context.arc(ring.x, ring.y, ring.radius + 4, 0, 2 * Math.PI);
            context.lineWidth = 2;
            context.strokeStyle = theme.ring;
            context.stroke();
        }
        context.textAlign = "center";
        context.textBaseline = "top";
        context.lineJoin = "round";
        context.lineWidth = 3;
        context.strokeStyle = theme.background;
        context.fillStyle = theme.text;
        for (const { lines, look, left, top, width } of labels) {
            const style = LOOKS[look];
            context.font = fontOf(style);
            lines.forEach((line, i) => {
                const y = top + 2 + i * (style.size + 3);
                context.strokeText(line, left + width / 2, y);
                context.fillText(line, left + width / 2, y);
            });
        }
    }

    return { box, draw, reset: () => boxes.clear() };
}
