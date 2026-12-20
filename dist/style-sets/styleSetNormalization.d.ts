/**
 * The boundary an external `DocumentStyleSet` crosses to become a document.
 *
 * A style set is portable by design: hosts persist one as JSON, ship it
 * between workspaces, and hand it back months later. That makes it untrusted
 * input on the same footing as a `.docx`, and it can carry the same defects a
 * package can: a style numbering the set never defines, two styles under one
 * id, an initial paragraph style that is not in the set. A set written before
 * folio learned to normalise those still carries them.
 *
 * So it is normalised here, once, on the way in, through the same owners the
 * parser and the extractor use, rather than at a third call site with its own
 * rules. `createEmptyDocument` is the only door, so this is the only place
 * that has to run.
 *
 * `DOCUMENT_STYLE_SET_VERSION` does not move: the shape is unchanged and a v1
 * value is still a v1 value. What changed is that folio repairs one instead of
 * trusting it.
 */
import type { ParseContext } from "../docx/parseContext.js";
import { type DocumentStyleSet } from "./types.js";
/** The codes this normalisation is reported under, owned here, not at the caller. */
export declare const DUPLICATE_STYLE_ID_WARNING: "style-set-duplicate-style-id";
export declare const INITIAL_PARAGRAPH_STYLE_WARNING: "style-set-initial-style-missing";
export declare const UNNUMBERED_STYLE_SET_STYLE_WARNING: "unnumbered-style";
/** The part a style-set normalisation names: the set itself, not a package. */
export declare const STYLE_SET_PART = "style-set";
/**
 * A normalised copy of the set, leaving the caller's value untouched.
 *
 * The version is the one thing still refused rather than repaired: a value
 * folio has no reader for is programmer misuse, not a document defect, and
 * guessing at its meaning would be worse than saying so.
 */
export declare const normalizeDocumentStyleSet: (styleSet: DocumentStyleSet, context?: ParseContext) => DocumentStyleSet;
