/**
 * The text a painter draws for a field run: the text its line was measured at.
 *
 * Every story evaluates its fields once, when it is measured, and each line
 * carries the result (`MeasuredLine.fieldText`). The DOM painter and the
 * display-list builder both paint from here, so neither evaluates a field on
 * its own and neither can draw what layout did not measure. The one thing left
 * to paint time is a `perPage` field's value on the page it is drawn on.
 */
import type { FieldRun, MeasuredFieldText, MeasuredLine, Page, ParagraphBlock } from "../layout-engine/types.js";
import type { NumberFormat } from "../types/document.js";
import type { RunningStyleContext, RunningStyleReferences } from "./runningStyleReferences.js";
/**
 * Held only by a context `layoutPageFieldContext` built: no other module can
 * name the key, so a page's field context has one owner.
 */
declare const LAID_OUT_PAGE: unique symbol;
/** The page a field is painted on, which is all a `perPage` field reads. */
export type PageFieldContext = {
    readonly [LAID_OUT_PAGE]: true;
    readonly pageNumber: number;
    readonly pageNumberFormat?: NumberFormat;
    readonly totalPages: number;
    readonly sectionPages?: number;
    readonly runningStyle?: RunningStyleContext;
};
type LayoutPageFieldContextOptions = {
    readonly page: Page;
    readonly totalPages: number;
    /** Section index -> its page count, for `SECTIONPAGES`. */
    readonly sectionPageCounts: ReadonlyMap<number, number>;
    readonly runningStyleReferences: RunningStyleReferences | undefined;
};
/** The page context fields on a laid-out page are painted with. */
export declare const layoutPageFieldContext: ({ page, totalPages, sectionPageCounts, runningStyleReferences, }: LayoutPageFieldContextOptions) => PageFieldContext;
/** The page fields alone, of a context that carries more. */
export declare const pageFieldsOf: ({ pageNumber, pageNumberFormat, totalPages, sectionPages, runningStyle, }: PageFieldContext) => PageFieldContext;
/**
 * One line's field runs, by the run object a painter holds, to the text the
 * line was measured at. A painter's slice of a line keeps each field run as
 * the block's own object, so the lookup survives slicing.
 */
export type LineFieldText = ReadonlyMap<FieldRun, MeasuredFieldText>;
export declare const lineFieldText: (block: ParagraphBlock, line: MeasuredLine) => LineFieldText;
/**
 * What `run` paints on `page`. A field its line does not name was measured at
 * its cached result, so it paints that.
 */
export declare const paintedFieldText: (run: FieldRun, fields: LineFieldText | undefined, page: PageFieldContext) => string;
export {};
