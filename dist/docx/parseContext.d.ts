/**
 * The channel a parser reports a normalisation through.
 *
 * Folio accepts input Word accepts, which means normalising at the parse
 * boundary rather than refusing. Every such decision has to be visible, and
 * before this the only place that could say so was `parseDocx` itself: the
 * leaf readers are pure functions with no way to report, so a value outside
 * `ST_OnOff` or a `w:type` outside `ST_HdrFtr` was normalised in silence.
 *
 * The context is an explicit parameter, never a module-level accumulator and
 * never async-local storage. Parsers stay re-entrant, a test can hand one in
 * and read what a single reader reported, and two documents parsed at once
 * cannot write into each other's list. The cost is a threaded argument, which
 * is also the thing that makes the reporting greppable.
 */
import { type ImportedIdCollisionKind, type ParseWarning, type ParseWarningCode } from "@stll/docx-core/model";
/** What a call site states; the collector supplies the rest. */
export type ParseWarningReport = {
    code: ParseWarningCode;
    identityKind?: ImportedIdCollisionKind;
    /** The element as written, prefix included. */
    element?: string;
    /** The best position this part can name, e.g. `style "Heading1"`. */
    at?: string;
    /** The value folio declined to read, as written. */
    value?: string;
    /** Text passed through from another owner, for the pass-through codes. */
    detail?: string;
    /** How many occurrences this one report stands for; defaults to 1. */
    count?: number;
};
export type ParseContext = {
    /** Record one normalisation applied to input folio accepted. */
    warn: (report: ParseWarningReport) => void;
    /** The same collector, reporting against another part or position. */
    scoped: (location: {
        part?: string;
        at?: string;
    }) => ParseContext;
};
export type ParseWarningCollector = {
    context: ParseContext;
    /**
     * Everything recorded, in the order it was recorded, followed by one entry
     * per code whose occurrences ran past the cap. Deterministic: the same
     * document yields the same list.
     */
    warnings: () => ParseWarning[];
};
export declare const createParseWarningCollector: (part?: string) => ParseWarningCollector;
