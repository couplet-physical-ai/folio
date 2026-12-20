/**
 * Header/footer document-model operations, extracted from the React
 * `useHeaderFooterEditor` hook. Pure functions over the folio `Document`
 * model: resolving which header/footer renders for each slot, and building the
 * new `Document` produced by creating, saving, or removing a header/footer.
 *
 * ProseMirror stays in the adapter: the save path serialises the live hidden
 * header/footer PM doc to `BlockContent[]` (`proseDocToBlocks`) and passes the
 * blocks in here.
 */
import type { BlockContent, Document, DocumentBody, DocxPackage, HeaderFooter, SectionProperties } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
export type HeaderFooterPosition = "header" | "footer";
/**
 * The resolved header/footer slots for the active document, plus the
 * relationship ids that save/remove must target (the *displayed* slot's rId,
 * not necessarily `finalSectionProperties`).
 */
export type HeaderFooterResolution = {
    headerContent: HeaderFooter | null;
    footerContent: HeaderFooter | null;
    firstPageHeaderContent: HeaderFooter | null;
    firstPageFooterContent: HeaderFooter | null;
    hasTitlePg: boolean;
    activeHeaderRId: string | null;
    activeFooterRId: string | null;
    activeFirstHeaderRId: string | null;
    activeFirstFooterRId: string | null;
};
/**
 * Resolve the header/footer content (and the active relationship ids) for a
 * parsed package. Returns the empty resolution when no package is loaded.
 */
export declare const resolveHeaderFooterContent: (pkg: DocxPackage | undefined) => HeaderFooterResolution;
/**
 * The section properties that drive the rendered chrome, with `titlePg` merged
 * in when title-page mode was inferred from header/footer references. They are
 * the document's own section properties when nothing is merged, so a read-only
 * document gives read-only ones; a plain one still gives plain ones.
 */
export declare function resolveEffectiveSectionProperties(documentBody: DocumentBody | undefined, hasTitlePg: boolean): SectionProperties | undefined;
export declare function resolveEffectiveSectionProperties(documentBody: DeepReadonly<DocumentBody> | undefined, hasTitlePg: boolean): DeepReadonly<SectionProperties> | undefined;
/** Pick the relationship id for the slot a save/remove targets. */
export declare const pickActiveHeaderFooterRId: (resolution: HeaderFooterResolution, position: HeaderFooterPosition, isFirstPage: boolean) => string | null;
/**
 * Build a Document with a fresh empty header/footer for the given slot, wired
 * into `finalSectionProperties` via a new reference. Returns null when the
 * document has no final section properties to attach the reference to.
 */
export declare const createEmptyHeaderFooter: (document: Document, position: HeaderFooterPosition, isFirstPage: boolean) => Document | null;
export type SaveHeaderFooterArgs = {
    document: Document;
    position: HeaderFooterPosition;
    isFirstPage: boolean;
    /** The relationship id the displayed slot resolves to (`pickActiveHeaderFooterRId`). */
    activeRId: string;
    /** The serialised header/footer body (from the live PM doc). */
    blocks: BlockContent[];
};
/**
 * Serialise edited header/footer content into a new Document. A brand-new
 * HeaderFooter inside a brand-new Map keeps every earlier history entry's
 * Document untouched so undo can step back to the pre-edit state. Returns null
 * when the target header/footer cannot be found.
 */
export declare const saveHeaderFooterContent: ({ document, position, isFirstPage, activeRId, blocks, }: SaveHeaderFooterArgs) => Document | null;
export type RemoveHeaderFooterArgs = {
    document: Document;
    position: HeaderFooterPosition;
    /** The relationship id the displayed slot resolves to (`pickActiveHeaderFooterRId`). */
    activeRId: string;
};
/**
 * Remove a header/footer and drop its reference from every section that points
 * at it, returning the new Document.
 */
export declare const removeHeaderFooter: ({ document, position, activeRId, }: RemoveHeaderFooterArgs) => Document;
