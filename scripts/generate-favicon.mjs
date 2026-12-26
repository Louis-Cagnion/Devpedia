/**
 * @brief Writes the icons of the browser tab: the open book of the site on its ground colour
 * (cf. book-icon.mjs).
 *
 * Usage: node scripts/generate-favicon.mjs
 * Output: icons/favicon-<size>.png
 */
import { writeBookIcons } from "./book-icon.mjs";

writeBookIcons("favicon", [16, 32, 48]);
