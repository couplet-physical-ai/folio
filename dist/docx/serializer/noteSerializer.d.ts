/**
 * Footnote/Endnote Serializer - Serialize footnotes/endnotes back to OOXML XML
 *
 * Converts the parsed Footnote[] / Endnote[] model back into valid
 * word/footnotes.xml / word/endnotes.xml. Reuses the same paragraph, table,
 * and block-SDT serializers the document body and header/footer serializers
 * use, so note bodies round-trip the full block model (runs, tracked changes,
 * fields, content controls) instead of a flattened subset.
 *
 * OOXML Reference:
 * - Footnotes root: w:footnotes; each note: w:footnote[@w:id][@w:type]
 * - Endnotes root:  w:endnotes;  each note: w:endnote[@w:id][@w:type]
 *
 * The document model only retains the normal (content) notes: the separator /
 * continuationSeparator notes Word requires are dropped during parsing
 * (`getNormalFootnotes`). Callers therefore must NOT overwrite the whole part
 * with this output — it would lose those separators. The selective save path
 * uses this serializer only to extract the edited note paragraph by `paraId`
 * and splices it into the original part, keeping separators and unedited notes
 * byte-exact.
 */
import type { Document, Endnote, Footnote } from "../../types/document.js";
/** What a new note part is written for. */
export type NewNotePartContext = {
    /** The document the notes belong to, which says whether a note's reference shows a custom mark. */
    document?: Document;
    /**
     * Notes the source package already has. Their content says whether they
     * show a reference mark, as read, edited and resolved; only a note new to
     * the package is given one.
     */
    sourceNoteIds?: ReadonlySet<number>;
};
/**
 * Serialize footnotes to a complete word/footnotes.xml string.
 *
 * @param footnotes - Notes to serialize (the model's normal footnotes).
 * @returns Complete footnotes.xml string.
 */
export declare function serializeFootnotes(footnotes: readonly Footnote[]): string;
/**
 * Serialize endnotes to a complete word/endnotes.xml string.
 *
 * @param endnotes - Notes to serialize (the model's normal endnotes).
 * @returns Complete endnotes.xml string.
 */
export declare function serializeEndnotes(endnotes: readonly Endnote[]): string;
/** Serialize a brand-new footnote part, including Word's required separators
 * and the automatic reference mark at the start of every normal note new to
 * the package. */
export declare function serializeNewFootnotesPart(footnotes: readonly Footnote[], context?: NewNotePartContext): string;
/** Serialize a brand-new endnote part, including Word's required separators
 * and the automatic reference mark at the start of every normal note new to
 * the package. */
export declare function serializeNewEndnotesPart(endnotes: readonly Endnote[], context?: NewNotePartContext): string;
