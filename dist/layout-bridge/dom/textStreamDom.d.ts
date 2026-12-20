export type TextBoundary = {
    node: Text;
    offset: number;
};
export type PaintedSpanRangeMeasurement = {
    type: "outside";
} | {
    type: "element";
    rect: DOMRect;
} | {
    type: "text";
    rects: DOMRect[];
};
/** Treat every descendant text node as one logical character stream. */
export declare const descendantTextNodes: (root: Node) => Text[];
export declare const totalTextLength: (nodes: readonly Text[]) => number;
type PaintedTextOffsetOptions = {
    pmStart: number;
    pmEnd: number;
    pmPosition: number;
    textLength: number;
};
export declare const paintedTextOffset: ({ pmStart, pmEnd, pmPosition, textLength, }: PaintedTextOffsetOptions) => number;
export declare const textBoundaryAt: (nodes: readonly Text[], offset: number, edge: "start" | "end") => TextBoundary | null;
export declare const logicalTextOffset: (nodes: readonly Text[], target: Node, offset: number) => number | null;
export declare const createTextStreamRange: (element: HTMLElement, startOffset: number, endOffset: number) => Range | null;
/** Measure the intersecting portion of one painted position span. */
export declare const measurePaintedSpanRange: (element: HTMLElement, from: number, to: number) => PaintedSpanRangeMeasurement;
export {};
