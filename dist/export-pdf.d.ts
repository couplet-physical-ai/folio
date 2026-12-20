/**
 * `.docx` to PDF, with no browser and no second painter.
 *
 * The chain is four steps and no shortcuts: paginate headlessly, build the
 * display list, hand the display list to the PDF backend, return the bytes.
 * The editor's DOM backend consumes the same display list from the same
 * builder, so the exported page and the displayed page cannot be laid out by
 * two different sets of rules.
 *
 * ## One font source, two consumers
 *
 * Measurement and embedding read the same {@link HeadlessFontSource}. Laying
 * out against one face and embedding another is the subtle version of the
 * divergence this design exists to prevent: the pagination would be right for
 * a font the reader never sees.
 *
 * ## Determinism
 *
 * `exportDocxToPdf(bytes, options)` is a pure function of its arguments.
 * `options.timestamp` is required rather than defaulted, the same contract
 * `compareDocx` uses, so a caller cannot get nondeterministic output by
 * omission. It is also the instant `DATE` and `TIME` fields are read at, in
 * `options.timeZone` and `options.locale`, whose defaults are fixed values
 * rather than the process's.
 */
import { Result, type TaggedErrorClass } from "better-result";
import type { DisplayList, DisplayMetadata } from "./display-list/types.js";
import { type PdfExportDiagnostics, type PdfExportFidelityReport } from "./export-pdf-fidelity.js";
import { type FieldClock } from "./fields/fieldClock.js";
import type { HeadlessFontSource, HeadlessFontSubstitution } from "./fonts/headlessMeasure.js";
import type { HeadlessLayoutGap } from "./headless-layout.js";
import type { DocxInput } from "./utils/docxInput.js";
declare const ExportPdfErrorBase: TaggedErrorClass<"ExportPdfError">;
export declare class ExportPdfError extends ExportPdfErrorBase<{
    message: string;
    cause?: unknown;
}> {
}
export type ExportDocxToPdfOptions = {
    /** Supplies face binaries for measurement and for embedding alike. */
    readonly fonts: HeadlessFontSource;
    /**
     * ISO-8601 instant stamped as the PDF's creation and modification date.
     * Required rather than defaulted so a caller cannot get a nondeterministic
     * document by omission; pass the source package's own timestamp or a fixed
     * epoch.
     */
    readonly timestamp: string;
    /**
     * IANA time zone `DATE` and `TIME` fields read `timestamp` in. Defaults to
     * `UTC`, never to the process's zone.
     */
    readonly timeZone?: string;
    /**
     * BCP 47 locale a `DATE` or `TIME` field without a `\@` picture is written
     * in. Defaults to `en-US`, never to the process's locale.
     */
    readonly locale?: string;
    readonly metadata?: DisplayMetadata;
    readonly producer?: string;
    /**
     * 0-based indices of the pages to write, in order. Links and outline
     * entries to other pages are dropped. Omit for every page.
     */
    readonly pages?: readonly number[];
};
export type ExportDocxToPdfResult = PdfExportDiagnostics & {
    readonly bytes: Uint8Array;
    readonly pageCount: number;
    /** Layout and measurement diagnostics cover the document. Painting and
     * embedding diagnostics cover the selected pages. No reported loss does
     * not establish visual equivalence. */
    readonly fidelity: PdfExportFidelityReport;
};
export type BuildDocxDisplayListOptions = {
    /** Supplies face binaries for measurement. */
    readonly fonts: HeadlessFontSource;
    /** The instant, zone and locale `DATE` and `TIME` fields are read with. */
    readonly clock: FieldClock;
    readonly metadata?: DisplayMetadata;
};
export type BuildDocxDisplayListResult = {
    /** The pages every backend paints: the PDF writer, the DOM and HTML backends. */
    readonly list: DisplayList;
    /** Stories the headless pipeline does not paginate. */
    readonly layoutGaps: readonly HeadlessLayoutGap[];
    /** Faces measured with a stand-in. */
    readonly measurementSubstitutions: readonly HeadlessFontSubstitution[];
};
/**
 * Lay a package out headlessly and build its display list: the one structure
 * the PDF writer and the DOM backend both paint. Runs one at a time with
 * every other headless build and export, for the reason
 * {@link runExclusively} gives.
 */
export declare const buildDocxDisplayList: (input: DocxInput, options: BuildDocxDisplayListOptions) => Promise<Result<BuildDocxDisplayListResult, ExportPdfError>>;
export declare const exportDocxToPdf: (input: DocxInput, options: ExportDocxToPdfOptions) => Promise<Result<ExportDocxToPdfResult, ExportPdfError>>;
export type WriteDisplayListPdfOptions = Pick<ExportDocxToPdfOptions, "fonts" | "timestamp" | "producer">;
export type WriteDisplayListPdfResult = Pick<ExportDocxToPdfResult, "bytes" | "pageCount" | "embeddingSubstitutions" | "unencodable" | "unsupported">;
/**
 * Write a display list built by {@link buildDocxDisplayList} (or narrowed by
 * `selectDisplayPages`) as a PDF, embedding faces from the same source the
 * layout measured with.
 */
export declare const writeDisplayListPdf: (list: DisplayList, options: WriteDisplayListPdfOptions) => Promise<Result<WriteDisplayListPdfResult, ExportPdfError>>;
export {};
