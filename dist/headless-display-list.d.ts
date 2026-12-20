/**
 * A package laid out headlessly and its display list, built the way the PDF
 * export builds them.
 *
 * The export and anything that checks the export against the layout it was
 * built from must lay out and build with the same inputs: a check that built
 * its own list from a subset of them would audit a page the export never
 * painted.
 */
import { Result } from "better-result";
import type { CellTextMode } from "./display-list/build/buildContext.js";
import { type DisplayListBuilder } from "./display-list/build/buildDisplayList.js";
import type { DisplayList, DisplayMetadata } from "./display-list/types.js";
import type { FieldClock } from "./fields/fieldClock.js";
import { type HeadlessLayoutError, type HeadlessLayoutResult } from "./headless-layout.js";
import type { DocxInput } from "./utils/docxInput.js";
export type HeadlessDisplayList = {
    readonly laidOut: HeadlessLayoutResult;
    readonly list: DisplayList;
    /** The image table entry each picture source was painted from. */
    readonly imageOf: DisplayListBuilder["imageOf"];
};
export type HeadlessDisplayListOptions = {
    /** `print` for a PDF, `interactive` for a list a viewer hit-tests. */
    readonly cellTextMode: CellTextMode;
    /** The instant, zone and locale `DATE` and `TIME` fields are read with. */
    readonly clock: FieldClock;
    readonly metadata?: DisplayMetadata;
};
/** Measures with whatever provider is installed; the caller installs one. */
export declare const layoutHeadlessDisplayList: (input: DocxInput, { cellTextMode, clock, metadata }: HeadlessDisplayListOptions) => Promise<Result<HeadlessDisplayList, HeadlessLayoutError>>;
