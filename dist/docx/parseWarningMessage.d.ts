/**
 * The one place a parse warning becomes a sentence.
 *
 * `Document.warnings` is the string list hosts have always read, and it is now
 * rendered from `Document.parseWarnings` rather than written at the call site,
 * so a warning cannot say one thing in the structured list and another in the
 * prose. The map is total over the code union: a new code does not compile
 * until it has a message.
 */
import { type ParseWarning } from "@stll/docx-core/model";
export declare const formatParseWarning: (warning: ParseWarning) => string;
export declare const formatParseWarnings: (warnings: readonly ParseWarning[]) => string[];
