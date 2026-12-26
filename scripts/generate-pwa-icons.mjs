/**
 * @brief Writes the icons of "Add to Home Screen": 180px for the apple-touch-icon of
 * index.html, 192 and 512px for manifest.json (cf. book-icon.mjs).
 *
 * Usage: node scripts/generate-pwa-icons.mjs
 * Output: icons/icon-<size>.png
 */
import { writeBookIcons } from "./book-icon.mjs";

writeBookIcons("icon", [180, 192, 512]);
