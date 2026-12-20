/**
 * Where a header or footer story puts what its flow does not: a floating table
 * (`w:tblpPr`), an anchored text box, an anchored picture.
 *
 * The DOM painter and the display list both place these, and the header/footer
 * layout measures how far they reach, so the rule has one owner. Coordinates are relative to the story's flow origin, which is
 * `flowLeft` / `flowTop` on the page: the painter hands them to a positioned
 * container, the display list adds the origin back.
 */
import type { FlowBlock, ParagraphBlock, ParagraphMeasure, TableBlock, TableMeasure, TextBoxBlock, TextBoxMeasure } from "../types.js";
export type HeaderFooterLayoutInfo = {
    flowTop: number;
    flowLeft: number;
    contentWidth: number;
    pageWidth: number;
    pageHeight: number;
    margins: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
};
/** Whether a paragraph has nothing but blank text. */
export declare function isVisuallyEmptyParagraph(block: FlowBlock): boolean;
/**
 * Whether an empty paragraph was authored as a spacer, and so keeps the
 * spacing its style gives it.
 */
export declare function preservesInheritedSpacing(block: ParagraphBlock): boolean;
/**
 * Whether a header or footer paragraph holds the space on this side. Spacing
 * from a style is dropped on a paragraph with text (#380), and kept on an
 * empty one that was authored as a spacer.
 */
export declare const headerFooterHoldsSpacing: (block: ParagraphBlock, side: "before" | "after") => boolean;
/**
 * The space above a paragraph's first line. The measure reserves it and both
 * painters start the lines below it. A blank paragraph measured to no height
 * holds none.
 */
export declare const headerFooterSpaceBefore: (block: ParagraphBlock, measure: Pick<ParagraphMeasure, "totalHeight">) => number;
type HeaderFooterHorizontalPosition = {
    relativeTo?: string;
    posOffset?: number;
    align?: string;
    alignment?: string;
};
export declare function resolveHeaderFooterFloatTop(floatImg: {
    height: number;
    paragraphY: number;
    position: {
        vertical?: {
            relativeTo?: string;
            posOffset?: number;
            align?: string;
            alignment?: string;
        };
    };
}, layout: HeaderFooterLayoutInfo): number;
/**
 * Resolve the on-page position of a floating header/footer table
 * (`<w:tbl><w:tblpPr ...>`). ECMA-376 §17.4.57. Returns coordinates
 * relative to the HF container (which itself is positioned at the page's
 * header or footer slot).
 */
export declare function resolveHeaderFooterFloatingTablePosition(floating: NonNullable<TableBlock["floating"]>, measure: TableMeasure, layout: HeaderFooterLayoutInfo, sourceY: number): {
    left: number;
    top: number;
};
/**
 * The left edge of an anchored object (image or text box) in a header/footer,
 * honoring `wp:positionH` (relativeTo page/margin, align
 * left/center/right, or posOffset). Shared by floating images and text boxes so
 * a page-centered banner in the header lands centered like Word, not pinned to
 * the left. Ported from eigenpal/docx-editor#700.
 */
export declare function resolveHeaderFooterFloatLeftPx(width: number, h: HeaderFooterHorizontalPosition | undefined, layout: HeaderFooterLayoutInfo): number;
/** {@link resolveHeaderFooterFloatLeftPx} as a CSS `left`. */
export declare function resolveHeaderFooterFloatLeft(width: number, h: HeaderFooterHorizontalPosition | undefined, layout: HeaderFooterLayoutInfo): string;
export declare function resolveHeaderFooterIntrinsicFrameHorizontalPosition(h: HeaderFooterHorizontalPosition | undefined, layout: HeaderFooterLayoutInfo): {
    left: string;
    transform?: string;
};
/**
 * Whether a text box is out of its story's flow. An explicit display mode keeps
 * it in.
 */
export declare function isPositionedHeaderFooterTextBoxBlock(block: TextBoxBlock): boolean;
type HeaderFooterTextBoxOptions = {
    readonly block: TextBoxBlock;
    readonly measure: TextBoxMeasure;
    /** Where the flow stands when it reaches the box. */
    readonly flowY: number;
    /** Top of every paragraph the flow has passed, by block id. */
    readonly paragraphTopById: ReadonlyMap<ParagraphBlock["id"], number>;
    readonly layout: HeaderFooterLayoutInfo;
};
/**
 * A text box's top-left corner. A `paragraph`-relative offset measures from the
 * paragraph holding the anchor, which the flow may already have passed.
 */
export declare function resolveHeaderFooterTextBoxPosition({ block, measure, flowY, paragraphTopById, layout, }: HeaderFooterTextBoxOptions): {
    left: number;
    top: number;
};
export {};
