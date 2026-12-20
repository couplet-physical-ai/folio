declare const EnsureParaIdsErrorBase: TaggedErrorClass<"EnsureParaIdsError">;
/**
 * Headless `w14:paraId` normalization for a `.docx` buffer.
 *
 * Word 2010+ stamps every paragraph with a `w14:paraId`, but Google Docs
 * exports, LibreOffice, python-docx, and docx4j generally do not. Paragraphs
 * without one are invisible to everything that anchors on paraId (block ids,
 * comment threads, AI-edit targeting) and fall back to positional `seq-NNNN`
 * ids that renumber after structural edits. Hosts call {@link ensureParaIds}
 * once at ingest so every stored version has full id coverage before any
 * snapshot or external anchor is created.
 *
 * IDs remain stable in folio and identity-preserving DOCX round-trips.
 * Microsoft Word can establish a new `w14:docId` and replace all paragraph
 * IDs on its first save of a non-Word-produced package; callers that ingest
 * such an externally edited version must normalize it again and cannot assume
 * the pre-save IDs still match.
 *
 * The pass patches part XML in place (string splices, no model round-trip),
 * so documents carrying features folio's parser does not model come back
 * with those features byte-identical. Contract:
 *
 * - Parts covered: the officeDocument relationship target, the header,
 *   footer, footnotes, and endnotes parts its relationships name (wherever
 *   they live), and `word/header*.xml`, `word/footer*.xml`,
 *   `word/footnotes.xml`, `word/endnotes.xml`. Paragraphs nested in table
 *   cells and in `mc:Choice` text boxes are plain `<w:p>` elements inside
 *   those parts and are covered by the same scan. The comments part mints its
 *   own deterministic paraIds at save time (see `commentSerializer`) and is
 *   left untouched; its ids still count toward uniqueness.
 * - Paragraphs inside `mc:Fallback` are never modified: Word regenerates the
 *   fallback branch (duplicating the `mc:Choice` ids) on save, so stamping or
 *   deduplicating there would churn on every Word round-trip.
 * - Existing ids are preserved. Only these cases get a fresh id: a missing
 *   `paraId`, the reserved all-zero value (Word reads `00000000` as "no id"),
 *   a value that is not eight hex digits (the parser drops it as no id),
 *   and a duplicate of an id already seen earlier in the scan (first
 *   occurrence keeps it — the same rule `ParaIdAllocatorExtension` applies in
 *   the editor). `w14:textId` is written alongside a newly minted `paraId`
 *   (same value) and never touched otherwise; it is a text-revision marker,
 *   not identity.
 * - Fresh ids are deterministic (`deterministicHexId` over the part path,
 *   the paragraph's own markup, and how many earlier paragraphs of the part
 *   repeat that markup), so the pass is a pure function of the input bytes:
 *   retrying an ingest produces identical output. A paragraph an edit
 *   elsewhere left as it was keeps its id in the edited version.
 * - Each patched part's root element gets `xmlns:w14` / `xmlns:mc`
 *   declarations and a `mc:Ignorable` listing `w14` when missing — non-Word
 *   producers declare neither, and absent `mc:Ignorable` handling is what
 *   makes pre-2010 consumers choke on the new attributes.
 * - Prefixes are aliases: elements and attributes resolve against their
 *   in-scope namespace URI, including Strict and Transitional profiles and
 *   nested rebinding. Minted attributes use a root prefix with no conflicting
 *   nested binding; a fresh prefix is declared when necessary.
 * - A DrawingML graphic with a missing namespace declaration is repaired in
 *   its own scope when its drawing container establishes the OOXML profile.
 * - Idempotent: a document that already has full coverage is returned as the
 *   original bytes, untouched (`alreadyComplete: true`). A body with
 *   paragraphs the scan did not see is refused, never reported complete.
 * - Digitally signed packages are returned untouched when already complete.
 *   When normalization would rewrite the package, it fails unless the caller
 *   explicitly allows signature invalidation after warning the user.
 */
import { type TaggedErrorClass } from "better-result";
import { type XmlElement } from "./xmlParser.js";
export declare const ENSURE_PARA_IDS_REASONS: {
    readonly NORMALIZATION_FAILED: "normalization-failed";
    readonly NAMESPACE_INVALID: "namespace-invalid";
    readonly SIGNED_PACKAGE: "signed-package";
};
/** A malformed or unsupported package prevented paragraph-ID normalization. */
export declare class EnsureParaIdsError extends EnsureParaIdsErrorBase<{
    message: string;
    reason: (typeof ENSURE_PARA_IDS_REASONS)[keyof typeof ENSURE_PARA_IDS_REASONS];
    cause?: unknown;
}> {
}
/** Counts and normalized bytes returned by {@link ensureParaIds}. */
export type EnsureParaIdsResult = {
    /** The normalized `.docx`; the input bytes verbatim when `alreadyComplete`. */
    docx: Uint8Array;
    /** Paragraphs that received a paraId (missing or all-zero before). */
    assigned: number;
    /** Duplicate paraIds reassigned (the first occurrence keeps the id). */
    deduplicated: number;
    /** True when the input already had full, unique coverage. */
    alreadyComplete: boolean;
    /**
     * Every id this pass wrote (assigned or deduplicated), in scan order. An id
     * absent from this list was already the package's own.
     */
    mintedParaIds: readonly string[];
};
/** Controls mutation of package metadata that has security implications. */
export type EnsureParaIdsOptions = {
    /**
     * Allow normalization to invalidate existing OPC digital signatures.
     * Callers must warn the user before opting in.
     */
    allowSignedPackageMutation?: boolean;
};
/** Every paragraph id the part's XML holds, as the reader decodes it, upper-cased. */
export declare const collectExistingParaIds: (xml: string, into: Set<string>) => void;
export declare const isWordprocessingElement: (element: XmlElement, localName: string) => boolean;
/** A place in a story part that holds a paragraph. */
export type StoryParagraphSlot = {
    type: "paragraph";
    element: XmlElement;
}
/** The empty paragraph a cell that ends without one is read with. */
 | {
    type: "impliedCellParagraph";
    cell: XmlElement;
};
/**
 * A story part's paragraphs in the order {@link ensureParaIds} numbers them:
 * every `w:p` outside `mc:Fallback` in document order, and after a cell's
 * content the paragraph the cell implies when it ends in a table or holds
 * none. A fallback branch is another rendering of content read elsewhere.
 */
export declare const storyParagraphSlots: (root: XmlElement) => StoryParagraphSlot[];
/**
 * Whether every cell of a part ends in a paragraph as its source spells it,
 * so none implies one, without parsing the part: no cell is self-closing,
 * each closing tag follows its own prefix's paragraph close, and that prefix
 * is declared once, so cell and paragraph share its namespace. `false` only
 * means the part has to be parsed to tell.
 */
export declare const cellsVisiblyEndInParagraphs: (xml: string) => boolean;
export type MintContext = {
    /** Every id in the document (all parts) plus every id minted so far. */
    taken: Set<string>;
};
/**
 * What a fresh id is keyed on for each paragraph of a part, by ordinal (from
 * 1): its own markup, and how many earlier paragraphs repeat that markup. An
 * edit elsewhere in the part changes neither, so a paragraph it left as it
 * was is given the same id in both versions of the document.
 */
export declare const paragraphMintKeys: (xml: string) => readonly string[] | undefined;
/**
 * Deterministic fresh id for the paragraph at `ordinal` in `partPath`,
 * salted past collisions with any id anywhere in the document. `keys` are
 * the part's {@link paragraphMintKeys}; a part they cannot be read for is
 * keyed on the ordinal alone.
 */
export declare const mintParaId: (context: MintContext, partPath: string, ordinal: number, keys: readonly string[] | undefined) => string;
/** Whether a package with these part paths carries a digital signature. */
export declare const isDigitallySignedPackage: (entries: readonly string[]) => boolean;
type PackageStoryPartsOptions = {
    documentPartName: string;
    /** The main part's relationships part, when the package has one. */
    documentRels: string | null;
    entries: readonly string[];
};
type PackageStoryParts = {
    storyParts: ReadonlySet<string>;
    isTargetPart: (name: string) => boolean;
};
/** The parts besides the main one whose paragraphs get ids. */
export declare const packageStoryParts: ({ documentPartName, documentRels, entries, }: PackageStoryPartsOptions) => PackageStoryParts;
/** What {@link assignPackageParaIds} reads: a package's XML parts by name. */
type AssignPackageParaIdsOptions = {
    partTexts: ReadonlyMap<string, string>;
    documentPartName: string;
    /** Whether a part other than the main one holds stories whose paragraphs get ids. */
    isTargetPart: (name: string) => boolean;
};
/** The ids a story part's paragraphs take where the package names none. */
export type UnnamedParagraphIds = {
    /** Each such paragraph's id, by its ordinal among the part's {@link storyParagraphSlots} (from 1). */
    byOrdinal: ReadonlyMap<number, string>;
    /** How many slots the part has, as the assignment counted them. */
    paragraphs: number;
};
/**
 * The id {@link ensureParaIds} writes for each story paragraph the package
 * names no usable id for, by part, without writing it: a package opened as
 * bytes on either engine so gives each paragraph the same id. A fresh id is
 * keyed on the main part's content, the part, and the paragraph's ordinal in
 * it. A repeated authored id is left for its readers to judge.
 */
export declare const assignPackageParaIds: (options: AssignPackageParaIdsOptions) => ReadonlyMap<string, UnnamedParagraphIds>;
/**
 * A package's XML parts as one bounded read decoded them, and the texts that
 * write the paragraph ids {@link ensureParaIds} would write.
 */
export type PackageParaIdPlan = {
    /** The package's part paths. */
    entries: readonly string[];
    /** Each XML part the read decoded, by path, as the package holds it. */
    partTexts: ReadonlyMap<string, string>;
    /** The part texts that write the ids, by path. */
    updates: ReadonlyMap<string, string>;
    /** Every id the texts write, in scan order. */
    mintedParaIds: readonly string[];
    assigned: number;
    deduplicated: number;
};
/**
 * The paragraph ids {@link ensureParaIds} writes into a package whose parts
 * `read` gives as text, by path: the plan of {@link planPackageParaIds} for
 * a package already open, as a save holds it.
 */
export declare const planParaIdsReading: ({ entries, read, }: {
    entries: readonly string[];
    read: (name: string) => Promise<string | null>;
}) => Promise<PackageParaIdPlan>;
/**
 * Read a `.docx` buffer's XML parts once and plan the paragraph ids
 * {@link ensureParaIds} writes, without writing them. Failures are surfaced
 * as {@link EnsureParaIdsError}, as {@link ensureParaIds} surfaces them.
 */
export declare const planPackageParaIds: (docx: Uint8Array | ArrayBuffer) => Promise<PackageParaIdPlan>;
/** The error for a normalization that would invalidate a package's signatures. */
export declare const signedPackageMutationError: () => EnsureParaIdsError;
/**
 * `docx` with each part of `updates` written as its text, in one write of the
 * package. Every other entry keeps its stored bytes.
 */
export declare const writePackageParts: (docx: Uint8Array | ArrayBuffer, updates: ReadonlyMap<string, string>) => Promise<Uint8Array>;
/**
 * Like {@link writePackageParts}, also returning the original uncompressed
 * bytes of each updated part so the canonical opener can preserve them for
 * save without re-reading and comparing both archives on open.
 */
export declare const writePackagePartsWithOriginals: (docx: Uint8Array | ArrayBuffer, updates: ReadonlyMap<string, string>) => Promise<{
    docx: Uint8Array;
    originalParts: Map<string, Uint8Array<ArrayBuffer>>;
    standardMainDocumentPath: boolean;
}>;
/**
 * Backfill `w14:paraId` on every paragraph of a `.docx` buffer. All package,
 * XML, and compression failures are surfaced as {@link EnsureParaIdsError}.
 */
export declare const ensureParaIds: (docx: Uint8Array | ArrayBuffer, options?: EnsureParaIdsOptions) => Promise<EnsureParaIdsResult>;
export {};
