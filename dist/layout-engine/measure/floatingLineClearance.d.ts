/**
 * Finds where a line clears floating objects that leave too little width
 * beside them.
 */
import { type FloatingImageZone } from "./floatingZones.js";
/**
 * Minimum horizontal room a line must offer before we treat it as usable for
 * body text. Below this threshold the line is bumped past obstructing floats
 * via `findClearLineY` instead of being rendered into the unusable sliver.
 * Without this guard, a near-full-width float (e.g. floating table) produces
 * a ~2px segment that collapses every wrap line to one glyph per row.
 */
export declare const MIN_WRAP_SEGMENT_WIDTH = 24;
/**
 * Find the next vertical position at or below `startY` where the available
 * text width is at least `minWidth`. Used to skip lines past stacked floats
 * when there is no horizontal room for meaningful text at the current Y.
 *
 * Returns `startY` if the current position already has enough room, otherwise
 * the lowest `bottomY` of any zone currently obstructing the line. The caller
 * is expected to re-query margins at the returned Y.
 *
 * Coordinates are absolute (i.e., already include any paragraphYOffset).
 */
export declare function findClearLineY(startY: number, lineHeight: number, zones: FloatingImageZone[] | undefined, contentWidth: number, minWidth: number): number;
