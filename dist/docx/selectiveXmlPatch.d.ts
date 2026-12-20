/**
 * Selective XML Patch Module
 *
 * Patches only changed paragraphs in document.xml, preserving
 * unchanged content byte-for-byte. Uses string offset tracking
 * with proper tag depth counting (not regex) to handle nested elements.
 */
import { type XmlElement } from "./xmlParser.js";
/**
 * Whether `char` ends an element's tag name in XML — a whitespace separator
 * (space, tab, CR, or LF, all valid before attributes per XML 1.0 §3.1), the
 * tag close `>`, or a self-close `/`. Manual tag scanners must accept every
 * whitespace form, not just a literal space, so newline-formatted markup
 * (`<w:p\n  w14:paraId="…">`) is still recognized as the element rather than
 * mistaken for a longer-named sibling.
 */
export declare function isXmlNameBoundary(char: string | undefined): boolean;
/**
 * Find the exact string start and end offsets of a <w:p> element
 * identified by its w14:paraId attribute.
 *
 * Handles nested <w:p> elements (e.g. inside mc:AlternateContent)
 * via proper depth counting.
 *
 * Returns null if paraId not found or appears more than once (ambiguous).
 */
export declare function findParagraphOffsets(xml: string, paraId: string): {
    start: number;
    end: number;
} | null;
/**
 * Extract the serialized XML for a specific paragraph by paraId
 * from a fully serialized document.xml string.
 */
export declare function extractParagraphXml(serializedXml: string, paraId: string): string | null;
export type ParagraphOffsets = {
    start: number;
    end: number;
};
/**
 * Single linear-scan index of every `<w:p>` element's start/end offsets,
 * keyed by `w14:paraId`. Generalizes {@link findParagraphOffsets} (one
 * regex-scan-plus-depth-walk per lookup) to build every paragraph's offsets
 * in a single pass, so a caller that needs many paragraphs from the same XML
 * (e.g. `collectChangedNoteParaIds` in rezip.ts, walking every note paraId)
 * does O(1) map lookups afterward instead of re-scanning the whole XML once
 * per id — O(ids * XML length) collapses to O(XML length).
 *
 * A `<w:p>` nested inside another (e.g. inside `mc:AlternateContent`) is
 * indexed too via a depth stack, matching every element `findParagraphOffsets`
 * can resolve. A paraId that appears on more than one element is ambiguous —
 * mirroring {@link findParagraphOffsets}'s single-match requirement — and is
 * omitted from the index, so a lookup misses exactly where the per-id
 * function would return null.
 */
export declare function buildParagraphOffsetIndex(xml: string): Map<string, ParagraphOffsets>;
/**
 * The containers a `<w:p>` sits in, as far as a splice has to care.
 *
 * A paragraph is addressed inside one *story*: the main flow of the part (its
 * body, table cells and block-level content controls included), or the text
 * of a text box (`w:txbxContent`, DrawingML or VML). The two are separate
 * ordinal spaces, because the model can legitimately represent a text box
 * differently from the source (a VML box read as DrawingML, a box it cannot
 * read at all) without that saying anything about the main flow.
 *
 * `mc:Fallback` is a copy of its `mc:Choice` for consumers that cannot read
 * the Choice. The model reads the Choice and owns nothing in the Fallback, so
 * a Fallback paragraph is never addressed: it is neither a splice target nor
 * an ordinal, which is also the rule `ensureParaIds` stamps by.
 */
export type ParagraphContainer = {
    /** Inside `mc:Fallback`. */
    inFallback: boolean;
    /** Inside `mc:AlternateContent`, whose Fallback repeats this paragraph. */
    inAlternateContent: boolean;
    /** How many text-box stories (`w:txbxContent`) enclose the paragraph. */
    textBoxDepth: number;
    /** How many table cells (`w:tc`) enclose the paragraph. */
    tableDepth: number;
};
/** One `<w:p>` of a part: its byte range, the paraId its open tag carries, and where it sits. */
export type ScannedParagraph = ParagraphOffsets & {
    paraId: string | undefined;
    container: ParagraphContainer;
};
/**
 * Every `<w:p>` element of `xml`, in the document order of its opening tags,
 * with the `w14:paraId` that tag carries and the containers around it.
 *
 * Document order is what makes the array an ordinal space: within one story
 * (see {@link ParagraphContainer}), the *n*th paragraph of the source part and
 * the *n*th paragraph of the model's serialization name the same paragraph,
 * which is the only way to address a paragraph the producer gave no id. A
 * `<w:p>` nested inside another (inside `mc:AlternateContent`, a text box) is
 * one entry of its own, exactly as {@link countParagraphElements} counts it.
 * An unterminated paragraph keeps `end === start`: it occupies its ordinal but
 * no splice can be built from it.
 */
export declare function scanParagraphs(xml: string): ScannedParagraph[];
/**
 * Count <w:p> elements in an XML string (top-level paragraph count).
 * Counts opening <w:p tags that are NOT self-closing.
 */
export declare function countParagraphElements(xml: string): number;
/**
 * Find all paraIds in an XML string and return counts (to detect duplicates).
 */
export declare function collectParaIds(xml: string): Map<string, number>;
export type PatchValidationResult = {
    safe: boolean;
    reason?: string;
};
/**
 * A `word/document.xml` written as the part it is saved over with some of the
 * body's blocks replaced, as the canonical save's block replay writes it.
 */
export type BodyReplay = {
    /** The part the blocks were replayed onto. */
    readonly source: string;
    /**
     * The replaced regions of `source`, ascending and disjoint. Each replaces
     * whole children of the source's `w:body` (or inserts between them), and
     * applying them to `source` gives the written part.
     */
    readonly splices: readonly XmlSplice[];
};
/** A serialized part and, when it was written by a {@link BodyReplay}, that replay. */
export type SerializedPart = {
    readonly xml: string;
    readonly replay: BodyReplay | undefined;
};
/**
 * Validate that a selective patch can be safely applied: every changed
 * paragraph routes to exactly one region of the original part (see
 * {@link routeChangedParagraphs} for what is refused and why).
 *
 * The rest of the part does not have to match the model's serialization. The
 * splice keeps every unchanged byte of the source, so a paragraph the model
 * represents differently elsewhere (a text box it re-reads, a Fallback it
 * does not own) is simply kept as the source wrote it.
 */
export declare function validatePatchSafety(originalXml: string, serializedXml: string, changedIds: Set<string>): PatchValidationResult;
/**
 * Build a patched document.xml by splicing new paragraph XML into
 * the original at the correct offsets. Only changed paragraphs
 * are replaced; everything else is preserved byte-for-byte.
 *
 * Returns null when a changed paragraph cannot be routed (see
 * {@link validatePatchSafety}) or {@link spliceXml} refuses the result; the
 * caller then falls back to a full repack, whose parts are all re-serialized
 * from one model.
 *
 * A serialization written by the canonical block replay comes with that
 * replay ({@link SerializedPart}), so the routing reads it from the original
 * part and the replaced regions instead of scanning and parsing it again.
 */
export declare function buildPatchedDocumentXml(originalXml: string, serialized: string | SerializedPart, changedIds: Set<string>): string | null;
/**
 * Build a patched note part (word/footnotes.xml / word/endnotes.xml) by
 * splicing edited note paragraphs into the original, preserving unchanged
 * content byte-for-byte.
 *
 * The routing is the document's: the model only retains the normal notes, so
 * the serialized note XML omits the separator / continuationSeparator
 * paragraphs the original part still carries, and splicing by `paraId` keeps
 * those separators and every unedited note byte-exact while replacing only the
 * edited ones. (An id-less note paragraph does not route here, because the
 * separators misalign its story's ordinals; {@link buildPatchedNotePartXml}
 * addresses it by note instead.)
 *
 * Returns null if any changed id is missing or ambiguous in either input, so
 * the caller can fall back to preserving the original part verbatim.
 */
export declare function buildPatchedNoteXml(originalXml: string, serializedXml: string, changedIds: Set<string>): string | null;
/** One region of a part replaced by re-serialized XML. */
export type XmlSplice = {
    start: number;
    end: number;
    newXml: string;
};
/**
 * Apply `splices` to `xml`, end-to-start so earlier offsets stay valid.
 *
 * Every offset is a position in `xml` itself. The kept source regions and the
 * replacements are collected back to front and joined once, so a part with
 * many splices (a paragraph id stamped into every paragraph) is assembled in
 * one pass rather than rebuilt once per splice.
 *
 * Every selective patch is a splice, and every splice goes through here, so
 * the refusal below is a property of the operation rather than a check each
 * site has to remember. A patch rewrites the regions an edit touched and keeps
 * the rest of the part byte-for-byte, so it can write half a comment range:
 * invalid OOXML that anchors the comment to nothing. Answers null when it
 * would, leaving the caller to rewrite a wider region — ultimately the whole
 * part from the model, which is balanced with itself. Overlapping source
 * regions are refused too: replacing an inner region moves the outer region's
 * end, so its original offsets cannot be applied to the resulting string.
 */
export declare const spliceXml: (xml: string, splices: readonly XmlSplice[]) => string | null;
/**
 * A paragraph splice cannot change the owning part's root declarations. Refuse
 * fragments that inherit a prefix from the serialized root when the source
 * root does not bind that prefix to the same URI; the caller can then use the
 * full serializer, which owns the root namespace set.
 */
type SpliceNamespaceOptions = {
    originalXml: string;
    serializedXml: string;
    fragments: readonly string[];
    originalRoot?: XmlElement;
    serializedRoot?: XmlElement;
};
export declare const spliceSupportsRootNamespaces: ({ originalXml, serializedXml, fragments, originalRoot, serializedRoot, }: SpliceNamespaceOptions) => boolean;
type NoteElementName = "footnote" | "endnote";
export declare const collectChangedNoteParaIds: (baselineXml: string, currentXml: string) => Set<string>;
type BuildPatchedNotePartXmlOptions = {
    originalXml: string;
    baselineXml: string;
    serializedXml: string;
    replacementXml: string;
    elementName: NoteElementName;
    changedParaIds?: ReadonlySet<string>;
};
/** Why a note part could not be patched; see {@link NotePartPatch}. */
export type NotePartPatchRefusal = 
/** A note element, or a changed paragraph, was missing or ambiguous. */
"unroutable-paragraph"
/** Even rewriting whole notes would leave a comment range with one half. */
 | "comment-range-balance";
/**
 * What patching a note part produced. `refused` is not a failure to serialize:
 * the caller writes the part from the model instead, the note-part reading of
 * the fall back to a full repack the document story takes when its own splice
 * is refused.
 */
export type NotePartPatch = {
    type: "patched";
    xml: string;
} | {
    type: "refused";
    reason: NotePartPatchRefusal;
};
/**
 * Patch an existing note part from its model serialization.
 *
 * Dirty paragraph ids locate their owning note in the model serialization;
 * `(note w:id, paragraph ordinal)` then locates the corresponding source XML
 * even when the producer omitted paragraph ids. Equal-shape edits replace only
 * dirty paragraphs. A tracked paragraph-break resolution can change that
 * shape, so it replaces the one affected note. Separator notes, unrelated
 * notes, and unaffected equal-shape paragraphs remain byte-exact.
 * `replacementXml` gives a note new to the part its automatic reference mark;
 * a note the part already has carries its own, or none, in the model.
 *
 * A comment can be anchored on a note's own text, so its range spans that
 * note's paragraphs and an edit inside the span moves a range half from one
 * paragraph to another. Replacing only the dirty paragraph then drops the half
 * it held and leaves the other standing, so {@link spliceXml} refuses the
 * result and the changed notes are rewritten whole instead — model content on
 * both sides of the range, with every other note still byte-exact.
 */
export declare function buildPatchedNotePartXml({ originalXml, baselineXml, serializedXml, replacementXml, elementName, changedParaIds, }: BuildPatchedNotePartXmlOptions): NotePartPatch;
export type ChangedNumberingDefs = {
    abstractNums: Set<string>;
    nums: Set<string>;
};
/**
 * The numbering definitions whose current serialization differs from the
 * baseline (re-parsed original) serialization — the ones actually edited. An id
 * is only considered when it resolves uniquely in BOTH inputs, so a definition
 * added or removed relative to the original (which cannot be spliced by id) is
 * left out; both save paths defer those to the byte-exact original part.
 */
export declare function collectChangedNumberingDefs(baselineXml: string, currentXml: string): ChangedNumberingDefs;
/**
 * Build a patched `word/numbering.xml` by splicing the changed `w:abstractNum` /
 * `w:num` definitions from `currentXml` (the model's serialization) into
 * `originalXml`, preserving every other byte. Returns the original unchanged
 * when nothing changed, or null when a changed id cannot be resolved uniquely
 * in either input (so the caller preserves the original part verbatim).
 */
export declare function buildPatchedNumberingXml(originalXml: string, currentXml: string, changed: ChangedNumberingDefs): string | null;
/**
 * Numbering definitions present in `currentXml` (the model's serialization)
 * but absent from `baselineXml` (the re-parsed original): definitions a
 * transform minted. `collectChangedNumberingDefs` deliberately skips these
 * because they cannot be spliced by id; they are appended instead.
 */
export declare function collectAddedNumberingDefs(baselineXml: string, currentXml: string): ChangedNumberingDefs;
type PatchNumberingDefinitionsOptions = {
    originalXml: string;
    baselineXml: string;
    currentXml: string;
};
/** Both save paths must write changed definitions and newly referenced instances together. */
export declare const patchNumberingDefinitions: ({ originalXml, baselineXml, currentXml, }: PatchNumberingDefinitionsOptions) => string | null;
/**
 * Append added `w:abstractNum` / `w:num` definitions from `currentXml` to
 * `xml`. ECMA-376 §17.9 orders every `w:abstractNum` before the first `w:num`,
 * and `w:numIdMacAtCleanup` after the last, so abstract definitions go right
 * before the first `<w:num ` and instances right before that marker, or the
 * root close when the part has neither. A
 * synthetic numFmt in an added abstract is restored from the original
 * definition it was cloned from (the one with an identical body), so a custom
 * format survives cloning. Returns null when an added id cannot be extracted
 * or the part has no `</w:numbering>`.
 */
export declare function appendNumberingDefs(xml: string, currentXml: string, added: ChangedNumberingDefs): string | null;
export {};
