import type { ImageRun, MeasuredLine, Page, ParagraphAttrs, ParagraphBlock, ParagraphFragment } from "../layout-engine/types.js";
type ParagraphAlignment = NonNullable<ParagraphAttrs["alignment"]>;
/** How much of the measured overflow can remain in the margin. */
export declare const hangingPunctuationOverflow: (line: MeasuredLine, capacityPx: number) => number;
export type HorizontalClipViewport = {
    left: number;
    right: number;
};
export declare const intersectHorizontalClipViewports: (first: HorizontalClipViewport | undefined, second: HorizontalClipViewport) => HorizontalClipViewport;
export type InlinePictureClipInsets = {
    left: number;
    right: number;
};
type HorizontalColumn = {
    left: number;
    width: number;
};
type ColumnPictureClipViewportOptions = {
    paper: HorizontalClipViewport;
    columns: readonly HorizontalColumn[];
    columnIndex: number;
};
export type PageColumnLayout = NonNullable<Page["columns"]>;
export type InlinePictureVisibleBounds = {
    left: number;
    right: number;
};
type InlinePictureVisibleBoundsOptions = {
    pictureLeft: number;
    pictureWidth: number;
    viewport: HorizontalClipViewport;
};
export declare const inlinePictureVisibleBounds: ({ pictureLeft, pictureWidth, viewport, }: InlinePictureVisibleBoundsOptions) => InlinePictureVisibleBounds;
type PageHorizontalColumnsOptions = {
    layout: PageColumnLayout | undefined;
    contentLeft: number;
    contentWidth: number;
};
export declare const pageHorizontalColumns: ({ layout, contentLeft, contentWidth, }: PageHorizontalColumnsOptions) => HorizontalColumn[];
type ColumnPictureClipViewportForFragmentOptions = {
    paper: HorizontalClipViewport;
    columns: readonly HorizontalColumn[];
    fragmentX: number;
    fragmentWidth: number;
    inlinePictureViewport?: HorizontalClipViewport;
};
export declare const columnPictureClipViewportForFragment: ({ paper, columns, fragmentX, fragmentWidth, inlinePictureViewport, }: ColumnPictureClipViewportForFragmentOptions) => HorizontalClipViewport;
type InlinePictureClipInsetsOptions = {
    pictureLeft: number;
    pictureWidth: number;
    viewport: HorizontalClipViewport;
};
export declare const inlinePictureClipInsets: ({ pictureLeft, pictureWidth, viewport, }: InlinePictureClipInsetsOptions) => InlinePictureClipInsets;
export declare const columnPictureClipViewportForColumn: ({ paper, columns, columnIndex, }: ColumnPictureClipViewportOptions) => HorizontalClipViewport;
export declare const resolveImageLineAlign: (imageRun: ImageRun, paragraphAlignment: ParagraphAlignment | undefined) => ParagraphAlignment | undefined;
type ResolveParagraphLineAlignmentOptions = {
    imageOnlyRun?: ImageRun;
    paragraphAlignment: ParagraphAlignment;
    availableWidth: number;
};
export declare const resolveParagraphLineAlignment: ({ imageOnlyRun, paragraphAlignment, availableWidth, }: ResolveParagraphLineAlignmentOptions) => ParagraphAlignment;
export declare const paragraphImageOnlyRun: (block: ParagraphBlock, line: MeasuredLine) => ImageRun | undefined;
export declare const paragraphHasInlinePicture: (block: ParagraphBlock) => boolean;
type ParagraphInlinePictureViewportOptions = {
    block: ParagraphBlock;
    fragment: Pick<ParagraphFragment, "x" | "width" | "inlinePictureViewport">;
    paper: HorizontalClipViewport;
    columns: readonly HorizontalColumn[];
};
export declare const paragraphInlinePictureViewport: ({ block, fragment, paper, columns, }: ParagraphInlinePictureViewportOptions) => HorizontalClipViewport | undefined;
export declare const isInlinePictureRun: (run: ImageRun) => boolean;
export type ParagraphLineGeometry = {
    alignment: ParagraphAlignment;
    paintStartXPx: number;
    layoutStartXPx: number;
    layoutRightEdgeXPx: number;
    /**
     * Room the line's text has between its start and end edges: past the
     * first-line indent and any list marker, inside floats. A justified line
     * fills exactly this, as the measurer's line width budget does.
     */
    textWidthPx: number;
    baselineYPx: number;
    lineTopYPx: number;
};
type ResolveParagraphLineGeometryOptions = {
    fragment: Pick<ParagraphFragment, "x" | "width">;
    line: MeasuredLine;
    lineTopYPx: number;
    alignment: ParagraphAlignment;
    isRtl: boolean;
    indentLeft: number;
    indentRight: number;
    firstLineOffsetPx: number;
    markerInlineWidthPx: number;
    isFirstLine: boolean;
    imageOnlyRun?: ImageRun;
};
export declare const resolveParagraphLineGeometry: ({ fragment, line, lineTopYPx, alignment, isRtl, indentLeft, indentRight, firstLineOffsetPx, markerInlineWidthPx, isFirstLine, imageOnlyRun, }: ResolveParagraphLineGeometryOptions) => ParagraphLineGeometry;
type ResolveParagraphLineGeometryForBlockOptions = {
    fragment: Pick<ParagraphFragment, "x" | "width">;
    block: ParagraphBlock;
    line: MeasuredLine;
    lineTopYPx: number;
    isFirstLine: boolean;
};
export declare const resolveParagraphLineGeometryForBlock: ({ fragment, block, line, lineTopYPx, isFirstLine, }: ResolveParagraphLineGeometryForBlockOptions) => ParagraphLineGeometry;
export type PhysicalParagraphInlineLayout = {
    alignment: ParagraphAlignment;
    explicitAlignment?: ParagraphAlignment;
    indentLeft: number;
    indentRight: number;
    isRtl: boolean;
};
/**
 * Whether a justified paragraph stretches its final line to both edges rather
 * than leaving it at the start edge: a paragraph that ends at a line break
 * (`w:br`), and a distributed one (`w:jc="distribute"`, which also spreads the
 * line that closes it).
 */
export declare const justifiedFinalLineStretches: (block: ParagraphBlock) => boolean;
/** Resolve logical OOXML paragraph sides into physical inline geometry. */
export declare const resolvePhysicalParagraphInlineLayout: (block: ParagraphBlock) => PhysicalParagraphInlineLayout;
export {};
