import type { HeaderFooterContent, PageMargins } from "../../layout-engine/types.js";
/** Whether two layouts of one header or footer leave the body where it is. */
export declare const pushesBodyAlike: (before: HeaderFooterContent, after: HeaderFooterContent) => boolean;
export type BodyMarginClearanceOptions = {
    authoredMargins: PageMargins;
    /** The height of the page these margins belong to. */
    pageHeight: number;
    preparedHeader: HeaderFooterContent | undefined;
    preparedFooter: HeaderFooterContent | undefined;
};
/**
 * The body margins of a page once its header and footer have pushed them.
 *
 * The authored top and bottom margins (`w:pgMar`, §17.6.11) are a floor: a
 * header or footer taller than its margin pushes the body by its full height.
 * A negative margin is an exact inset that the header or footer overlaps
 * instead; its magnitude is the distance from the page edge.
 *
 * The push stops where it would leave the body less than one point: the
 * header pushes at most to one point above the bottom margin, and the footer
 * at most to one point below the body top. Margins that already leave less
 * than that stay as authored; the paginator keeps the point there.
 */
export declare function bodyMarginsClearHeaderFooter({ authoredMargins, pageHeight, preparedHeader, preparedFooter, }: BodyMarginClearanceOptions): PageMargins;
