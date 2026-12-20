/**
 * The one owner of the editor positions a painted element carries.
 *
 * The painter marks the elements it draws with the editor document positions
 * they show: a run, a paragraph line, a table, a table cell, an image, a text
 * box, a content-control boundary. Hit testing, caret and selection drawing,
 * scrolling to a position and the hosts' pointer handling read them back.
 *
 * How a position is stored on an element is this module's business alone:
 * every write and every read goes through it, and the
 * `folio-painted-positions/position-attribute-owner` lint rule forbids
 * touching the attributes anywhere else. That keeps the storage free to
 * change in one place, for instance to positions relative to the painted
 * block, without auditing every reader.
 */
/** Elements that show where they start. */
export declare const PAINTED_START_SELECTOR = "[data-pm-start]";
/** Elements that show where they start and where they end. */
export declare const PAINTED_RANGE_SELECTOR = "[data-pm-start][data-pm-end]";
/** Elements that carry any painted position. */
export declare const PAINTED_POSITION_SELECTOR: string;
/** Elements that show a range starting exactly at `position`. */
export declare const paintedStartSelector: (position: number) => string;
/**
 * The attributes a node can differ in from a fresh painting of it while still
 * showing the same thing: an edit before it shifts them and nothing else.
 */
export declare const PAINTED_POSITION_ATTRIBUTES: ReadonlySet<string>;
/** An element that can carry painted positions. */
export type PaintedElement = Pick<HTMLElement, "dataset">;
/** Where the content `element` shows starts. */
export declare const readPaintedStart: (element: PaintedElement) => number | undefined;
/** Where the content `element` shows ends. */
export declare const readPaintedEnd: (element: PaintedElement) => number | undefined;
/** Where the table a table handle or overlay element belongs to starts. */
export declare const readPaintedTableStart: (element: PaintedElement) => number | undefined;
/** The raw content-control boundary key a painted box carries. */
export declare const readPaintedContentControlKey: (element: PaintedElement) => string | undefined;
/** Whether `element` shows where it starts. */
export declare const hasPaintedStart: (element: PaintedElement) => boolean;
/** Whether `element` shows where it starts and where it ends. */
export declare const hasPaintedRange: (element: PaintedElement) => boolean;
/** Mark `element` as showing content that starts at `position`. */
export declare const writePaintedStart: (element: PaintedElement, position: number) => void;
/** Mark `element` as showing content that ends at `position`. */
export declare const writePaintedEnd: (element: PaintedElement, position: number) => void;
/**
 * Mark `element` with the range it shows. A side left `undefined` is not
 * written, as for a fragment that knows only one of them.
 */
export declare const writePaintedRange: (element: PaintedElement, start: number | undefined, end: number | undefined) => void;
/** Mark a table handle or overlay element with its table's start. */
export declare const writePaintedTableStart: (element: PaintedElement, position: number) => void;
/** Mark a content-control box with the boundary it draws. */
export declare const writePaintedContentControlKey: (element: PaintedElement, position: number) => void;
/**
 * Move every painted position under `root` (not `root` itself) by `delta`,
 * for content an edit before it moved without changing it.
 */
export declare const shiftPaintedPositions: (root: ParentNode, delta: number) => void;
