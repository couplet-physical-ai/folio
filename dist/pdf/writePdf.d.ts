import { Result, type TaggedErrorClass } from "better-result";
import type { DisplayList, DisplayUnsupported } from "../display-list/types.js";
import { type PdfFontSource, type PdfSubstitution } from "./fonts.js";
export type { PdfFontSource, PdfSubstitution } from "./fonts.js";
export type WritePdfOptions = {
    readonly fonts: PdfFontSource;
    /**
     * Creation and modification instant stamped into the PDF, ISO-8601.
     * Required rather than defaulted so a caller cannot get a
     * nondeterministic document by omission.
     */
    readonly timestamp: string;
    readonly producer?: string;
    /**
     * Refuse to write a document containing a code point no supplied face can
     * encode, instead of painting `.notdef` and reporting it. For a caller that
     * would rather fail than hand a reader a page of empty boxes.
     */
    readonly strictGlyphCoverage?: boolean;
};
/**
 * A code point no binary of its face could encode. It is painted as `.notdef`
 * and reported here, never dropped and never silently substituted: a reader
 * cannot tell an empty box from a character the document never had, and every
 * such code point collapses onto glyph 0, so even `/ToUnicode` cannot tell
 * them apart afterwards.
 */
export type PdfUnencodable = {
    readonly codePoint: number;
    readonly family: string;
    readonly weight: number;
    readonly italic: boolean;
};
export type WritePdfResult = {
    readonly bytes: Uint8Array;
    /** Faces the font source could not supply, painted with a base-14 stand-in. */
    readonly substitutions: readonly PdfSubstitution[];
    /** Code points painted as `.notdef` because no supplied face covers them. */
    readonly unencodable: readonly PdfUnencodable[];
    /**
     * Images this backend cannot represent (`imageFormat`), and what a picture
     * it does draw leaves out (`pictureOmission`), one entry per page that draws
     * one. An image left out leaves its box empty: one picture does not cost a
     * reader the rest of the document, and an empty box nobody reported would be
     * a silent loss.
     */
    readonly unsupported: readonly DisplayUnsupported[];
};
declare const WritePdfErrorBase: TaggedErrorClass<"WritePdfError">;
export declare class WritePdfError extends WritePdfErrorBase<{
    message: string;
    cause?: unknown;
}> {
}
/**
 * Writes the display list as a PDF.
 *
 * Asynchronous for one reason: a run in a script that shapes needs the shaper,
 * and the shaper is fetched the first time a document actually contains one. A
 * document in Latin, Cyrillic or Greek never awaits anything but the resolved
 * promise this returns.
 */
export declare const writePdf: (list: DisplayList, options: WritePdfOptions) => Promise<Result<WritePdfResult, WritePdfError>>;
