/**
 * Document to ProseMirror Conversion
 *
 * Converts our Document type (from DOCX parsing) to a ProseMirror document.
 * Preserves all formatting attributes for round-trip fidelity.
 *
 * Style Resolution:
 * When styles are provided, paragraph properties are resolved from the style chain:
 * - Document defaults (docDefaults)
 * - Normal style (if no explicit styleId)
 * - Style chain (basedOn inheritance)
 * - Inline properties (highest priority)
 */
import type { Node as PMNode } from "prosemirror-model";
import { type ListRenderingDefinition } from "../../docx/listRendering.js";
import { type NumberingMap } from "../../docx/numberingParser.js";
import type { ParseContext } from "../../docx/parseContext.js";
import { type PageBreakRunSourceDescendantIndex } from "../../internal/pageBreakRunSourceDescendantIndex.js";
import type { StyleEngine } from "../../style-engine/index.js";
import type { BlockContent, Document, NumberingDefinitions, Paragraph, StyleDefinitions, Table, TableCell, Theme } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
import { type MarkFactory } from "../extensions/marks/markUtils.js";
import { CarrierContinuationCache } from "../runIdentityAcrossRevisions.js";
import type { TextBoxAttrs } from "../schema/nodes.js";
import { type ValidatedStory } from "../validation.js";
/**
 * Options for document conversion
 */
export type ToProseDocOptions = {
    /** Style definitions for resolving paragraph styles */
    styles?: DeepReadonly<StyleDefinitions>;
    /** Package definitions used to recompute secondary-story list rendering. */
    numbering?: NumberingDefinitions;
    /** Theme used when converting themed table/cell values in nested content. */
    theme?: DeepReadonly<Theme> | null;
    /**
     * Where a projection approximation is reported, on the channel the parsers
     * already use. Absent means nobody is listening, not that nothing happened.
     */
    warn?: ParseContext["warn"];
    /**
     * Blocks converted by earlier projections of the same story, reused where
     * nothing a block's conversion read has changed. See
     * {@link createProjectionBlockCache}.
     */
    blockCache?: ProjectionBlockCache;
    /** A canonical projection displays the cells that are still pending deletion. */
    tableReviewGeometry?: "physical";
    /**
     * The salt of minted text-box anchor ids. Each conversion draws its own;
     * a block cache keeps one for every projection it serves, and a caller
     * comparing a cached projection with a fresh one gives the fresh one the
     * cache's salt.
     */
    textBoxGroupSalt?: string;
};
/** Records that a page break is projected less than exactly. */
type PageBreakProjectionWarn = (detail: string) => void;
type HyperlinkInstanceIndexAllocator = () => number;
/**
 * One end of a bookmark. A `structural` one stands between blocks, rows or
 * cells and always has a place of its own in the projection; an `inline` one
 * stands in a paragraph.
 */
export type BookmarkBoundary = {
    id: number;
    type: "start" | "end";
    placement: "inline" | "structural";
};
/**
 * Every bookmark boundary of a story's blocks, in the document order the
 * conversion meets them, across every editable inline wrapper. Each endpoint
 * is converted at its own structural position, so a range may start outside
 * a hyperlink and end inside it (or the inverse).
 */
export declare const visitBookmarkBoundaries: (blocks: readonly BlockContent[], countBoundary: (boundary: BookmarkBoundary) => void) => void;
/** The bookmarks of a story's blocks projected as a start and an end (`pairedOf`). */
export declare const collectPairedBookmarkIds: (blocks: readonly BlockContent[]) => ReadonlySet<number>;
/**
 * What each field of the conversion context depends on: the package alone,
 * or the story before the block being converted. A block's conversion reads
 * the package fields freely; it reads the story fields only through a
 * recorder, so a converted block is reused only where every story fact it
 * read still holds. Total over the context: a field added to it does not
 * compile until it is placed in one half or the other.
 */
declare const CONVERSION_CONTEXT_DEPENDENCY: {
    readonly listRenderings: "package";
    readonly numbering: "package";
    readonly theme: "package";
    readonly pageBreakRunSourceDescendants: "package";
    readonly warnPageBreakProjection: "package";
    readonly tableReviewGeometry: "package";
    readonly createMark: "package";
    readonly nextTextBoxGroupId: "story";
    readonly placedTextBoxGroup: "story";
    readonly nextHyperlinkInstanceIndex: "story";
    readonly nextNoteReferenceOccurrenceId: "story";
    readonly pairedBookmarkIds: "story";
    readonly storyRangedCommentIds: "story";
    readonly openCommentIds: "story";
};
type ContextDependency = typeof CONVERSION_CONTEXT_DEPENDENCY;
type PackageContextField = {
    [K in keyof ContextDependency]: ContextDependency[K] extends "package" ? K : never;
}[keyof ContextDependency];
/** The conversion context a block may read without recording. */
type PackageConversionContext = Pick<TableConversionContext, PackageContextField>;
/** Whether a story holds an id: all a block's conversion asks of a story id set. */
type IdMembership = Pick<ReadonlySet<number>, "has">;
/** One story counter, as the conversion advances it. */
type StoryCounter = {
    value: number;
};
/** The story state a block conversion starts from and advances. */
type StoryState = {
    textBoxGroups: StoryCounter;
    hyperlinks: StoryCounter;
    noteOccurrences: StoryCounter;
    pairedBookmarkIds: IdMembership;
    storyRangedCommentIds: IdMembership;
    openCommentIds: Set<number>;
};
type ProjectionPackageInputs = {
    styles: DeepReadonly<StyleDefinitions> | undefined;
    theme: DeepReadonly<Theme> | null;
    numbering: NumberingDefinitions | undefined;
    warn: ParseContext["warn"] | undefined;
    tableReviewGeometry: ToProseDocOptions["tableReviewGeometry"];
};
/**
 * Converted blocks kept across projections of one story.
 *
 * A block is the same object in the next document when an edit left it, so
 * its nodes can be reused where the story facts its conversion read are the
 * same: the counters it drew from, the comments open at its start, and the
 * bookmark and comment ids it asked about. The package inputs (styles,
 * theme, numbering) are part of the cache: a projection over other ones
 * starts the cache over.
 */
export declare class ProjectionBlockCache {
    readonly salt: string;
    /** The story's top-level blocks as the last pass continued them. */
    readonly carriers: CarrierContinuationCache;
    /** The last story document that passed validation. */
    validated: ValidatedStory | undefined;
    private inputs;
    private context;
    private blocks;
    /** Each top-level block's comment range starts and bookmark boundaries. */
    private markers;
    /**
     * `collectPairedBookmarkIds` and `rangedCommentIds` of a story's blocks,
     * from what each block holds, kept by the block: a block an edit left is
     * not walked again.
     */
    storyMarkers(blocks: readonly BlockContent[]): {
        pairedBookmarkIds: ReadonlySet<number>;
        rangedCommentIds: ReadonlySet<number>;
    };
    /** The package context for these inputs, the cache started over if they changed. */
    packageContext(inputs: ProjectionPackageInputs): PackageConversionContext & {
        styleResolver: StyleEngine;
    };
    /**
     * The nodes of `paragraph` from the story state it starts at, reused when
     * every story fact its last conversion read still holds, else converted.
     */
    block(block: Paragraph | Table, state: StoryState, convert: (context: TableConversionContext) => PMNode[]): readonly PMNode[];
}
/**
 * Convert a Document to a ProseMirror document
 *
 * @param document - The Document to convert
 * @param options - Conversion options including style definitions
 */
export declare function toProseDoc(document: Document, options?: ToProseDocOptions): PMNode;
type ResolvedListRendering = ListRenderingDefinition;
/**
 * Convert a Table to a ProseMirror table node
 *
 * Handles column widths from w:tblGrid - if cell widths aren't specified,
 * we use the grid column widths to set cell widths. This ensures tables
 * preserve their layout when opened from DOCX files.
 */
type TableConversionContext = {
    listRenderings: Map<string, ResolvedListRendering>;
    numbering: NumberingMap | undefined;
    theme: DeepReadonly<Theme> | null | undefined;
    nextTextBoxGroupId: () => string;
    /** Told when a paragraph puts the group id it drew on what it converts. */
    placedTextBoxGroup?: () => void;
    nextHyperlinkInstanceIndex: HyperlinkInstanceIndexAllocator;
    nextNoteReferenceOccurrenceId: () => string;
    pairedBookmarkIds: IdMembership;
    pageBreakRunSourceDescendants: PageBreakRunSourceDescendantIndex;
    /** Comments the story opens a range for, for the point-comment question. */
    storyRangedCommentIds: IdMembership;
    warnPageBreakProjection: PageBreakProjectionWarn;
    tableReviewGeometry: ToProseDocOptions["tableReviewGeometry"];
    /** Shares one mark instance per distinct run formatting across the conversion. */
    createMark: MarkFactory;
    /**
     * Comment ranges open at the walk's current position. A range is a story
     * fact, not a paragraph one: it opens in one paragraph and closes in another,
     * and every inline node between the two carries its mark. The walk visits the
     * story in document order, so the set the block walker carries is exactly the
     * set of ranges covering the node it is converting — the same way
     * `pairedBookmarkIds` answers for a boundary whose partner is elsewhere.
     */
    openCommentIds: Set<number>;
};
export declare function standaloneTableCellToProseMirror(cell: TableCell, nodeType: "tableCell" | "tableHeader"): PMNode;
/**
 * The host paragraph's attributes without its identity. The node may be
 * copied, and a copy must not make a second claim on the same `w:p`; the
 * attribute remainder travels in the node's own `_preservedAttributes`.
 */
export declare function hostParagraphAttrs(attrs: PMNode["attrs"]): NonNullable<TextBoxAttrs["_docxHostParagraph"]>;
/**
 * Convert HeaderFooter content (array of Paragraph/Table blocks) to a ProseMirror document.
 * Used for editing headers/footers in their own ProseMirror editor and for
 * the unified header/footer render pipeline (see
 * `core/layout-bridge/headerFooterLayout.ts`). Package numbering definitions
 * recompute list rendering for direct paragraphs and nested table content.
 */
export declare function headerFooterToProseDoc(content: BlockContent[], options?: ToProseDocOptions): PMNode;
export declare function footnoteToProseDoc(content: BlockContent[], options?: ToProseDocOptions): PMNode;
/**
 * Create an empty ProseMirror document
 */
export declare function createEmptyDoc(): PMNode;
export {};
