/**
 * Places a measured paragraph's lines onto pages: keep rules, widow/orphan
 * control, rendered-break reconciliation, and per-line footnote reservation.
 */
import { type paragraphBorderAdvances } from "../utils/paragraphGrouping.js";
import { createPaginator } from "./paginator.js";
import type { ParagraphBlock, ParagraphMeasure } from "./types.js";
/**
 * Layout a paragraph block onto pages.
 *
 * When `footnoteHeightById` is provided, each line carrying a footnote
 * ref additionally reserves space on its host page for the fn's
 * content. Pagination decisions include only the reservation growth
 * beyond any retry floor, so a line cannot land on a page that lacks
 * room for both body and note content.
 */
type LayoutParagraphOptions = {
    borders: ReturnType<typeof paragraphBorderAdvances>;
    block: ParagraphBlock;
    measure: ParagraphMeasure;
    paginator: ReturnType<typeof createPaginator>;
    contentWidth: number;
    footnoteHeightById: Map<number, number> | undefined;
    /**
     * What of each note must fit below its reference line for the line to keep
     * its page when the whole note does not; the note then fills the rest of the
     * page and continues on the next. Absent, a note moves with its line.
     */
    footnoteHeadHeightById?: Map<number, number> | undefined;
    /**
     * Last lines of a `w:keepNext` paragraph that open the next column with the
     * rest of its group (see `keepNextTailLineCount`), or 0.
     */
    keepNextTailLines?: number;
    suppressSpaceBefore: boolean;
};
export declare function layoutParagraph({ borders, block, measure, paginator, contentWidth, footnoteHeightById, footnoteHeadHeightById, keepNextTailLines, suppressSpaceBefore, }: LayoutParagraphOptions): void;
export {};
