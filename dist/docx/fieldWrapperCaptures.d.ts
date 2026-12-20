/**
 * A simple field's transparent wrappers, holding only what the field holds.
 *
 * The model types a wrapper's content as any paragraph content, so a field
 * built through the model may hold, inside a `w:dir` or a smart tag, an
 * equation, a bookmark, a content control or another field, and a resolved
 * change inside a field leaves what it held in the field itself. The parser
 * never reads one: a field and a wrapper inside `w:fldSimple` read with the
 * field's own map, which keeps everything else as the markup it is. The
 * editor's field node holds the field's content only, so a built field reads
 * here as the parser would read the markup the serializer writes for it.
 */
import type { ParagraphContent } from "../types/document.js";
/**
 * Inline content with every simple field's wrappers holding only field
 * content: anything else they hold becomes the capture the parser would read.
 * Returns `content` itself when no field needed it.
 */
export declare const withFieldWrapperCaptures: (content: readonly ParagraphContent[]) => readonly ParagraphContent[];
