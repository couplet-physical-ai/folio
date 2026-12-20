/**
 * The list markers that automatic bulleted and numbered lists convert when
 * typed at the start of a paragraph, and the list each one asks for.
 *
 * A marker's punctuation becomes the level text (`1.` → `%1.`, `1)` → `%1)`),
 * its letter case and numeral system the number format, and its value the
 * value the new list starts at. What is not a marker stays text: a number of
 * four or more digits (a year: `2024. `), zero, a word that happens to be
 * spelled in roman digits (`mix. `, `cm. `), and anything that is not the
 * whole text before the caret.
 */
import type { ListRequest } from "./listNumbering.js";
/**
 * A marker plus the space that triggers the conversion. The text before the
 * caret must be exactly this, so a marker typed mid-paragraph never matches.
 */
export declare const LIST_MARKER_PATTERN: RegExp;
/**
 * The lists `text` (the paragraph's text up to and including the typed space)
 * may ask for, most likely first, or `null` when it is not a marker.
 *
 * A single letter that is also a roman digit is ambiguous: `i.` usually
 * starts a roman list, but directly under an `h.` item it continues the
 * letters. The caller prefers whichever interpretation a neighbouring list
 * already has, and otherwise takes the first.
 */
export declare const listRequestsForMarker: (text: string) => ListRequest[] | null;
