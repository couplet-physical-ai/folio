/**
 * The visual order of one line.
 *
 * Runs arrive in reading order, and a line that mixes directions does not
 * paint in it. The Unicode Bidirectional Algorithm (UAX #9) gives every
 * character a level; a stretch of one level is laid out in one direction, and
 * the levels order the stretches. The builder resolves both here, so a
 * `glyphRun` never spans a direction change and no backend reorders anything.
 */
import type { Run, TextRun } from "../../layout-engine/types.js";
import { type Shaper } from "../../shaping/shaper.js";
/** A stretch of one run's text at one level; offsets are UTF-16 units. */
export type LevelPiece = {
    readonly start: number;
    readonly end: number;
    readonly level: number;
};
export type LineLevels = {
    /** Level of what is not text: a tab, an inline picture, an equation. */
    readonly levelOf: (runIndex: number) => number;
    /** One run's text between two offsets, split where the level changes. */
    readonly piecesOf: (runIndex: number, start: number, end: number) => readonly LevelPiece[];
};
/** What one run contributes to the line the algorithm reads. */
export type BidiRun = {
    readonly text: string;
    /** Controls around the run, shared by neighbours that state the same ones. */
    readonly open: string;
    readonly close: string;
};
type DirectionalRun = Pick<TextRun, "rtl" | "bidiWrapper">;
/**
 * The direction the author stated for a run. Its own `w:rtl` comes before the
 * wrapper around it, as in the DOM painter, which writes both on one element.
 */
export declare const statedDirection: ({ rtl, bidiWrapper, }: DirectionalRun) => "ltr" | "rtl" | undefined;
export declare const LINE_ORDER: {
    readonly logical: "logical";
    readonly visual: "visual";
    readonly unresolved: "unresolved";
};
export type LineOrder = {
    readonly type: typeof LINE_ORDER.logical;
} | {
    readonly type: typeof LINE_ORDER.unresolved;
} | {
    readonly type: typeof LINE_ORDER.visual;
    readonly levels: LineLevels;
};
type ResolveLineOrderOptions = {
    readonly runs: readonly Run[];
    /** The text a run paints. */
    readonly textOf: (run: Extract<Run, {
        kind: "text" | "field";
    }>) => string;
    readonly paragraphIsRtl: boolean;
    readonly shaper: Shaper | null;
};
export declare const resolveLineOrder: ({ runs, textOf, paragraphIsRtl, shaper, }: ResolveLineOrderOptions) => LineOrder;
type LeveledItem = {
    readonly level: number;
    readonly widthPx: number;
};
/**
 * Where each item of a line starts, from the line's left edge (rule L2): from
 * the highest level down to the lowest odd one, every stretch at that level or
 * above is reversed.
 */
export declare const visualOffsets: (items: readonly LeveledItem[]) => readonly number[];
/** An odd level reads right to left. */
export declare const directionOfLevel: (level: number) => "ltr" | "rtl";
export {};
