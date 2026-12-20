/**
 * Author Color Assignment for Tracked Changes
 *
 * Word-style per-author colors. The first unique author seen gets red (#c00000),
 * the second gets blue, etc. Assignment is deterministic within a document
 * session: the same author always receives the same color.
 */
/** Word-style tracked change author colors (5-color rotation) */
export declare const AUTHOR_COLORS: readonly ["#c00000", "#2f5496", "#538135", "#7030a0", "#bf8f00"];
/** Returns a stable color index (0..4) for a given author name */
export declare const getAuthorColorIdx: (author: string) => number;
/** Reset the author-to-color mapping (e.g., when loading a new document) */
export declare const resetAuthorColors: () => void;
