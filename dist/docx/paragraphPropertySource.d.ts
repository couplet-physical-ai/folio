import { type TaggedErrorClass } from "better-result";
import type { Fragment, Mark, Node as PMNode, NodeType } from "prosemirror-model";
import type { Transaction } from "prosemirror-state";
import { type ModeledParagraphFormattingEmission } from "../internal/paragraphFormattingSerialization.js";
import type { Comment } from "../types/content.js";
import type { Document, Paragraph, ParagraphFormatting, TableCell } from "../types/document.js";
import { type ReadonlyDocument } from "../types/documentModel.js";
/** Fix the facts of `paragraph`: a reader keeps them. */
export declare const sealParagraphFacts: (paragraph: Paragraph) => void;
declare const paragraphPropertySourceEmissionFingerprint: unique symbol;
declare const paragraphPropertySourceIndentationBaseline: unique symbol;
declare const INDENTATION_FIELDS: readonly ["indentLeft", "indentRight", "indentFirstLine", "hangingIndent"];
type ParagraphPropertySource = Readonly<{
    xml: string;
    [paragraphPropertySourceEmissionFingerprint]: string;
    [paragraphPropertySourceIndentationBaseline]: Readonly<Pick<ParagraphFormatting, (typeof INDENTATION_FIELDS)[number]>>;
}>;
type IndentationFormatting = Pick<ParagraphFormatting, (typeof INDENTATION_FIELDS)[number]>;
type SameParagraphIndentationProjectionOptions = {
    left: Paragraph;
    right: Paragraph;
};
/** Fixed points retain both authored indentation and its effective baseline. */
export declare const sameParagraphIndentationProjection: ({ left, right, }: SameParagraphIndentationProjectionOptions) => boolean;
type CopyParagraphIndentationProjectionOptions = {
    target: Paragraph;
    source: Paragraph;
};
/** Retain effective-value provenance without copying a durable source identity. */
export declare const copyParagraphIndentationProjection: ({ target, source, }: CopyParagraphIndentationProjectionOptions) => void;
/** History restores its captured authored/effective baseline before normalization. */
export declare const restoreParagraphIndentationProjection: ({ target, source, }: CopyParagraphIndentationProjectionOptions) => void;
type AssignParagraphIndentationProjectionOptions = {
    paragraph: Paragraph;
    authored: ParagraphFormatting | undefined;
    inherited: IndentationFormatting;
};
/** Keep the model's effective indentation without making inherited values authored. */
export declare const assignParagraphIndentationProjection: ({ paragraph, authored, inherited, }: AssignParagraphIndentationProjectionOptions) => void;
export declare const PROSE_PARAGRAPH_SOURCE_TOKEN_ATTR = "_docxParagraphSourceToken";
/**
 * Where a paragraph-mark join takes the source attributes from: the next
 * paragraph, whose mark stays. The joins then record the source transfer.
 */
export declare const PARAGRAPH_SOURCE_JOIN_RULES: Readonly<Record<typeof PROSE_PARAGRAPH_SOURCE_TOKEN_ATTR, "next">>;
export declare const PROSE_PARAGRAPH_SOURCE_CONTRACT_ATTR = "_docxParagraphSourceContract";
/** Durable identity nested inside opaque collapsed-cell ProseMirror attrs; stripped on restore. */
export declare const TABLE_CELL_PARAGRAPH_SOURCE_BINDING_ATTR = "_docxParagraphSourceBinding";
export declare const PARAGRAPH_PROPERTY_SOURCE_VALIDATION_CODES: readonly ["contract_mismatch", "duplicate_token", "invalid_token", "unknown_token"];
export type ParagraphPropertySourceValidationCode = (typeof PARAGRAPH_PROPERTY_SOURCE_VALIDATION_CODES)[number];
export declare const TABLE_CELL_PARAGRAPH_SOURCE_PAYLOAD_ERROR_CLASSIFICATIONS: readonly ["complexity_limit", "cyclic_or_aliased_graph", "depth_limit", "expected_array", "expected_block", "expected_cell", "expected_inline_content", "expected_paragraph", "expected_record", "expected_row", "invalid_binding", "invalid_block_type", "invalid_cell_type", "invalid_graph_value", "invalid_inline_content_type", "invalid_paragraph_type", "invalid_row_type", "malformed_source_token"];
export type TableCellParagraphSourcePayloadErrorClassification = (typeof TABLE_CELL_PARAGRAPH_SOURCE_PAYLOAD_ERROR_CLASSIFICATIONS)[number];
declare const ParagraphPropertySourceValidationErrorBase: TaggedErrorClass<"ParagraphPropertySourceValidationError">;
export declare class ParagraphPropertySourceValidationError extends ParagraphPropertySourceValidationErrorBase<{
    code: ParagraphPropertySourceValidationCode;
    classification?: TableCellParagraphSourcePayloadErrorClassification;
    message: string;
    path?: string;
}> {
}
export declare const isParagraphPropertySourceToken: (token: unknown) => token is string;
/** True only for a body-story token derived from the exact source contract. */
export declare const paragraphPropertySourceTokenMatchesContract: (token: unknown, contract: string) => token is string;
/** Visit the v1 provenance scope in canonical OOXML body-story order. */
export declare const visitDocumentStoryParagraphs: (content: Document["package"]["document"]["content"], visit: (paragraph: Paragraph) => void) => void;
export declare const assignParagraphPropertySource: (paragraph: Paragraph, xml: string) => void;
export declare const getParagraphPropertySource: (paragraph: Paragraph) => ParagraphPropertySource | undefined;
/**
 * Read authored indentation while preserving edits to the parsed effective
 * values. Formatting registered as stated, as a rejected property change
 * restores it, is authored as it stands: an indentation baseline projected
 * before no longer describes it, even where a value coincides.
 */
export declare const paragraphFormattingWithAuthoredIndentation: (paragraph: Paragraph) => ParagraphFormatting | undefined;
/** Equal effective values must not replay a capture that lacks newly authored indentation. */
export declare const paragraphPropertySourceMatchesAuthoredIndentation: (paragraph: Paragraph) => boolean;
export declare const paragraphPropertySourceMatchesEmission: (source: ParagraphPropertySource, emission: ModeledParagraphFormattingEmission) => boolean;
/** Copy the captured `w:pPr` without claiming the source paragraph's durable identity. */
export declare const copyParagraphPropertyCapture: (target: Paragraph, source: Paragraph) => void;
export declare const copyParagraphPropertySource: (target: Paragraph, source: Paragraph) => void;
type CarryParagraphPropertySourceOptions = {
    target: Paragraph;
    source: Paragraph;
    /** Also give `target` the indentation projection `source` held, as history restores it. */
    indentation?: "derive" | "restore";
};
/**
 * `target` with the facts of `source` copied onto it, as
 * `copyParagraphPropertySource` copies them. A paragraph a reader has kept
 * keeps its facts, so when the copy would change one of them the result is a
 * new paragraph carrying the change, and the caller puts it in `target`'s
 * place; otherwise it is `target`.
 */
export declare const carryParagraphPropertySource: ({ target, source, indentation, }: CarryParagraphPropertySourceOptions) => Paragraph;
/**
 * {@link carryParagraphPropertySource} for a paragraph derived from `source`,
 * as a split's new half: it reads its properties from the same source, and
 * takes neither the durable token nor the transfer identity that name
 * `source` alone.
 */
export declare const deriveParagraphPropertySource: ({ target, source, indentation, }: CarryParagraphPropertySourceOptions) => Paragraph;
/** Bind parsed body paragraphs to one exact source package. */
export declare const assignDocumentParagraphPropertySourceContract: (document: Document, sourceDigest: string) => void;
export declare const getDocumentParagraphPropertySourceContract: (document: Document) => string | undefined;
export declare const copyDocumentParagraphPropertySources: (document: Document) => Map<string, Paragraph> | undefined;
export declare const paragraphPropertySourceBelongsToDocument: (paragraph: Paragraph, document: Document) => boolean;
export declare const getProseDocumentParagraphPropertySourceContract: (document: PMNode) => string | null;
export declare const getProseParagraphPropertySourceToken: (paragraph: PMNode) => unknown;
export declare const copyDocumentParagraphPropertySourceContract: (target: Document, source: Document) => void;
/**
 * Every fact this module keeps for a paragraph outside its fields, by
 * identity. A conversion of the paragraph may read any of them, so a
 * converted paragraph is reused only while they are the ones it was
 * converted with.
 */
export declare const paragraphPropertySourceState: (paragraph: Paragraph) => readonly unknown[];
export declare const getParagraphPropertySourceToken: (paragraph: Paragraph) => string | undefined;
type ParagraphSourceIdentity = {
    type: "durable";
    token: string;
} | {
    type: "capture-only";
} | {
    type: "authored";
} | {
    type: "missing-token";
} | {
    type: "invalid";
};
/** Byte captures can follow derivations; only explicit copies carry durable tokens. */
export declare const inspectParagraphSourceIdentity: (paragraph: Paragraph, document: Document) => ParagraphSourceIdentity;
type ParagraphCloneOverrides = Omit<Partial<Paragraph>, "type">;
/** Clone a paragraph while deliberately retaining its parsed `w:pPr` owner. */
export declare const cloneParagraphWithPropertySource: (paragraph: Paragraph, overrides: ParagraphCloneOverrides) => Paragraph;
/** Clone a paragraph whose formatting provenance is deliberately no longer applicable. */
export declare const cloneParagraphWithoutPropertySource: (paragraph: Paragraph, overrides: ParagraphCloneOverrides) => Paragraph;
/**
 * `paragraph`, or a copy whose indentation baseline is the indentation it
 * states, when its formatting is registered as stated and the baseline it
 * carries reads that formatting otherwise. The registration names this
 * paragraph object only; the copy keeps stating its formatting through any
 * later edit.
 */
export declare const withStatedIndentationBaseline: (paragraph: Paragraph) => Paragraph;
/**
 * Deep-clone a document and transfer each private paragraph capture across the
 * exact graph clone. `structuredClone` preserves graph topology, so any count
 * mismatch is an internal invariant failure rather than a position heuristic.
 */
export declare const cloneDocumentWithParagraphPropertySources: (model: ReadonlyDocument) => Document;
/**
 * Deep-clone a document's comments, keeping each comment paragraph's parsed
 * `w:pPr` owner, for a holder that writes its own comment list.
 */
export declare const cloneCommentsWithParagraphPropertySources: (comments: ReadonlyDocument["package"]["document"]["comments"]) => Comment[];
/**
 * Carry the parse facts this module keeps by identity for `source`, a
 * paragraph, over to `target`, an object rebuilt from it with the same
 * content: for an adapter that rebuilds a host's objects without copying
 * them, as unwrapping a framework's proxies does. A document's own facts are
 * own properties, which a rebuild that keeps the property descriptors keeps.
 */
export declare const carryParseFacts: (target: object, source: object) => void;
export type TableCellParagraphPropertySourceBinding = Readonly<{
    type: "authored";
}> | Readonly<{
    token: string;
    type: "source";
}>;
declare const decodedTableCellParagraphSourcePayloadBrand: unique symbol;
export type DecodedTableCellParagraphSourcePayload = Readonly<{
    [decodedTableCellParagraphSourcePayloadBrand]: true;
    cells: readonly TableCell[];
}>;
/** Decode and freeze the opaque collapsed-cell wire payload before typed use. */
export declare const decodeTableCellParagraphSourcePayload: (value: unknown) => DecodedTableCellParagraphSourcePayload;
/** Prepare opaque continuation cells for ProseMirror and Yjs transport. */
export declare const transportTableCellsWithParagraphPropertySources: (cells: TableCell[]) => TableCell[];
/** Restore decoded identities privately and remove them from the document model. */
export declare const restoreTableCellsWithParagraphPropertySources: (payload: DecodedTableCellParagraphSourcePayload) => TableCell[];
/** Visit every transported hidden paragraph in canonical cell-story order. */
export declare const visitTableCellParagraphPropertySourceBindings: (payload: DecodedTableCellParagraphSourcePayload, visit: (binding: TableCellParagraphPropertySourceBinding, path: string) => void) => void;
/**
 * Clone package-crossing vertical-merge payloads with their captured `w:pPr`,
 * but without the durable paragraph tokens owned by the source package.
 */
export declare const cloneTableCellsWithParagraphPropertyCaptures: (payload: DecodedTableCellParagraphSourcePayload) => TableCell[];
export declare const linkProseParagraphPropertySource: (proseParagraph: PMNode, sourceParagraph: Paragraph) => void;
type CreateProseParagraphOptions = {
    attrs?: PMNode["attrs"];
    content?: Fragment | PMNode | readonly PMNode[] | null;
    marks?: readonly Mark[];
};
/** Create a parsed paragraph with both its same-process owner and durable body token. */
export declare const createProseParagraphWithPropertySource: (nodeType: NodeType | undefined, sourceParagraph: Paragraph, options?: CreateProseParagraphOptions) => PMNode;
export type ParagraphPropertySourceTransfer = {
    displacedToken: string | null;
    selectedToken: string | null;
};
type JoinProseParagraphsWithRightPropertySourceOptions = {
    attrs: PMNode["attrs"];
    pos: number;
    transaction: Transaction;
};
/** Join adjacent paragraphs when revision semantics deliberately select the right owner. */
export declare const joinProseParagraphsWithRightPropertySource: ({ attrs, pos, transaction, }: JoinProseParagraphsWithRightPropertySourceOptions) => Transaction;
/** Record the property owners deliberately selected by a batch of paragraph joins. */
export declare const markParagraphPropertySourceTransfers: (transaction: Transaction, transfers: readonly ParagraphPropertySourceTransfer[]) => void;
export declare const getExplicitParagraphPropertySourceTransfers: (transaction: Transaction) => readonly ParagraphPropertySourceTransfer[];
type RecreateProseNodeOptions = {
    attrs?: PMNode["attrs"];
    content?: Fragment | PMNode | readonly PMNode[] | null;
    marks?: readonly Mark[];
};
/** Rebuild a PM node and retain paragraph provenance when the node is one. */
export declare const recreateProseNodeWithParagraphPropertySource: (source: PMNode, options?: RecreateProseNodeOptions) => PMNode;
/**
 * Rebuild a PM node that is crossing from another package: retain its
 * same-process paragraph-property capture, but detach the durable token that
 * can only name a paragraph in the package it came from.
 */
export declare const recreateProseNodeWithDetachedParagraphPropertySource: (source: PMNode, options?: RecreateProseNodeOptions) => PMNode;
/**
 * A paragraph's attributes without its durable source token, for a copy of
 * them that is carried by another node and must not claim the paragraph.
 */
export declare const proseParagraphAttrsWithoutPropertySource: (attrs: PMNode["attrs"]) => PMNode["attrs"];
type SetProseParagraphMarkupOptions = {
    attrs: PMNode["attrs"];
    ownership: "preserve" | "transfer-allocated-id";
    pos: number;
    transaction: Transaction;
};
/** Replace paragraph markup without losing its private parser-owner link. */
export declare const setProseParagraphMarkupWithPropertySource: ({ attrs, ownership, pos, transaction, }: SetProseParagraphMarkupOptions) => void;
/**
 * Carry the parser-owned source identity across load-time paraId allocation.
 * The generated id is safe to use later because it was assigned while the
 * ProseMirror node still had an unambiguous source paragraph owner.
 */
export declare const transferProseParagraphPropertySource: (target: PMNode, source: PMNode, paraId: string) => void;
export declare const linkParagraphPropertySourceCandidate: (target: Paragraph, source: PMNode) => void;
export declare const getParagraphPropertySourceCandidate: (paragraph: Paragraph) => Paragraph | undefined;
export declare const getParagraphPropertySourceTransferId: (paragraph: Paragraph) => string | undefined;
export {};
