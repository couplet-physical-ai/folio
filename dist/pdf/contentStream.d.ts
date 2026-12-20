/**
 * Content-stream construction: the graphics operators, and the resource
 * names they refer to.
 *
 * A stream is built as a list of parts rather than a string, because a
 * resource reference (`/F1`, `/Im1`, `/GS1`) is written as a *use* of a font,
 * image or alpha, not as a name. Names are assigned once the whole stream is
 * known, in sorted key order, so nothing about the file depends on the order
 * in which the painter happened to reach a resource. Emitting names as the
 * painter goes would make the bytes depend on traversal order, which is
 * exactly the kind of drift the determinism requirement forbids.
 */
import type { DisplayColor, DisplayVectorPath } from "../display-list/types.js";
import type { PdfMatrix } from "./pageSpace.js";
export type PdfResourceUse = {
    readonly kind: "font";
    readonly resourceIndex: number;
} | {
    readonly kind: "image";
    readonly imageIndex: number;
} | {
    readonly kind: "extGState";
    readonly alpha: number;
};
export type ContentPart = {
    readonly kind: "literal";
    readonly text: string;
} | PdfResourceUse;
/** A glyph plus the correction that follows it in a `TJ` array. */
export type PositionedGlyph = {
    readonly glyphId: number;
    /** Thousandths of text space, subtracted from the pen after the glyph. */
    readonly adjustment: number;
};
/**
 * Text rendering modes. `fillThenStroke` is what an outlined run (`w:outline`)
 * paints.
 */
export declare const TEXT_RENDER_MODE: {
    readonly fill: 0;
    readonly stroke: 1;
    readonly fillThenStroke: 2;
};
export type PdfTextRenderMode = (typeof TEXT_RENDER_MODE)[keyof typeof TEXT_RENDER_MODE];
type PdfPoint = {
    readonly xPx: number;
    readonly yPx: number;
};
type PathRule = DisplayVectorPath["rule"];
declare const LINE_CAP: {
    readonly butt: 0;
    readonly round: 1;
    readonly square: 2;
};
declare const LINE_JOIN: {
    readonly miter: 0;
    readonly round: 1;
    readonly bevel: 2;
};
export type ContentStream = {
    readonly save: () => void;
    readonly restore: () => void;
    readonly concat: (matrix: PdfMatrix) => void;
    readonly setFillColor: (color: DisplayColor) => void;
    readonly setStrokeColor: (color: DisplayColor) => void;
    readonly setLineWidth: (widthPx: number) => void;
    readonly setDash: (pattern: readonly number[], phasePx: number) => void;
    /** Selects an `ExtGState` carrying `/ca` and `/CA` set to `alpha`. */
    readonly setAlpha: (alpha: number) => void;
    readonly appendRect: (xPx: number, yPx: number, widthPx: number, heightPx: number) => void;
    readonly moveTo: (xPx: number, yPx: number) => void;
    readonly lineTo: (xPx: number, yPx: number) => void;
    readonly curveTo: (control1: PdfPoint, control2: PdfPoint, end: PdfPoint) => void;
    readonly closePath: () => void;
    readonly setLineCap: (cap: keyof typeof LINE_CAP) => void;
    readonly setLineJoin: (join: keyof typeof LINE_JOIN) => void;
    readonly setMiterLimit: (limit: number) => void;
    readonly fill: (rule?: PathRule) => void;
    readonly stroke: () => void;
    readonly clipToCurrentPath: (rule?: PathRule) => void;
    readonly beginText: () => void;
    readonly endText: () => void;
    readonly setFont: (resourceIndex: number, sizePx: number) => void;
    readonly setTextRenderMode: (mode: PdfTextRenderMode) => void;
    readonly setTextMatrix: (matrix: PdfMatrix) => void;
    readonly showGlyphs: (glyphs: readonly PositionedGlyph[]) => void;
    /** Shows one already-encoded byte string, for a simple (base-14) font. */
    readonly showBytes: (bytes: readonly number[]) => void;
    readonly drawImage: (imageIndex: number) => void;
    readonly parts: () => readonly ContentPart[];
};
export declare const createContentStream: () => ContentStream;
/** Resource names for one page, assigned from sorted keys. */
export type ContentResources = {
    /** Keyed by font resource index: one face can hold several of them. */
    readonly fontNames: ReadonlyMap<number, string>;
    readonly imageNames: ReadonlyMap<number, string>;
    /** Keyed by the formatted alpha, so two alphas that print alike share a state. */
    readonly extGStateNames: ReadonlyMap<string, string>;
};
export declare const collectResources: (parts: readonly ContentPart[]) => ContentResources;
export declare const renderContentStream: (parts: readonly ContentPart[], resources: ContentResources) => string;
export {};
