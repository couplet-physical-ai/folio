/**
 * Apply a letterhead DOCX's headers, footers, and page setup onto a target DOCX
 * without altering the target document's body content or body styles.
 */
import { Result, type TaggedErrorClass } from "better-result";
export declare const LETTERHEAD_ERROR_CODES: {
    readonly invalidDocument: "invalid_document";
    readonly invalidLetterhead: "invalid_letterhead";
    readonly unsupportedMultipleSections: "unsupported_multiple_sections";
    readonly unsupportedLinkedMedia: "unsupported_linked_media";
};
export type LetterheadErrorCode = (typeof LETTERHEAD_ERROR_CODES)[keyof typeof LETTERHEAD_ERROR_CODES];
declare const LetterheadErrorBase: TaggedErrorClass<"LetterheadError">;
export declare class LetterheadError extends LetterheadErrorBase<{
    code: LetterheadErrorCode;
    message: string;
}> {
}
export type ApplyLetterheadOptions = {
    /** Target DOCX package bytes. */
    document: Uint8Array;
    /** Letterhead DOCX package bytes supplying headers, footers, and page setup. */
    letterhead: Uint8Array;
    /**
     * Behavior when the target document already declares a header or footer:
     * - `"skip-if-present"` (default): return the target untouched (`applied: false`).
     * - `"replace"`: replace existing header/footer references in the target section.
     */
    ifDocumentHasHeaders?: "skip-if-present" | "replace";
};
export type ApplyLetterheadResult = {
    docx: Uint8Array;
    applied: boolean;
    reason?: "document_has_headers" | "letterhead_has_no_headers";
    copiedParts: {
        headers: number;
        footers: number;
        media: number;
    };
};
/** Apply one single-section letterhead without exposing a partial package on read failure. */
export declare const applyLetterhead: (input: ApplyLetterheadOptions) => Promise<Result<ApplyLetterheadResult, LetterheadError>>;
export {};
