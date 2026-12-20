import { type TaggedErrorClass } from "better-result";
import { type CopyOriginAncestorList, type KeptCutPiece, type VersionOneKept } from "@stll/docx-core/ops";
import type { Insertion, KeptCut, ParagraphMarkChange, ParagraphPropertyChange, RunPropertyChange, TableGridChange } from "../types/document.js";
import type { XmlSplice } from "./selectiveXmlPatch.js";
import { type XmlElement } from "./xmlParser.js";
/**
 * The review history version folio writes. Version 2 adds the revision a
 * paragraph property change belongs to (`folio:resolvesWith`) and records a
 * kept range marker's cut on the marker (`folio:keptCut`). Version 1 files
 * carry no such link and no marker cut: their changes name the kept markers
 * instead, which the reader translates onto the markers
 * ({@link versionOneKeptMarkers}).
 */
export declare const REVIEW_HISTORY_VERSION = 2;
type ResolutionJoins = NonNullable<Insertion["resolutionJoins"]>;
type BoundaryJoins = NonNullable<RunPropertyChange["boundaryJoins"]>;
export declare const isResolutionJoins: (value: unknown) => value is ResolutionJoins;
export declare const isParagraphMarkResolutionJoin: (value: unknown) => value is NonNullable<ParagraphMarkChange["resolutionJoin"]>;
export declare const isBoundaryJoins: (value: unknown) => value is BoundaryJoins;
declare const ReviewResolutionProvenanceErrorBase: TaggedErrorClass<"ReviewResolutionProvenanceError">;
export declare class ReviewResolutionProvenanceError extends ReviewResolutionProvenanceErrorBase<{
    message: string;
    attribute: string;
    reason: "invalid" | "unsupportedVersion" | "unrepresentable";
}> {
}
export declare const parseResolutionJoins: (node: XmlElement) => ResolutionJoins | undefined;
/**
 * What version 1 history said of the kept markers `joins` name, when they
 * were read from it.
 */
export declare const versionOneKeptMarkers: (joins: ResolutionJoins) => VersionOneKept | undefined;
export declare const parseBoundaryJoins: (node: XmlElement) => BoundaryJoins | undefined;
export declare const parseCopyOriginAncestors: (node: XmlElement) => CopyOriginAncestorList | undefined;
export declare const legacyKeptCutPiece: (cut: KeptCut) => KeptCutPiece | undefined;
/** The cut a kept range marker stands in (`folio:keptCut`). */
export declare const parseKeptCut: (node: XmlElement) => KeptCut | undefined;
export declare const serializeKeptCut: (value: KeptCut | undefined) => string | undefined;
export declare const serializeResolutionJoins: (value: Insertion["resolutionJoins"]) => string;
export declare const serializeBoundaryJoins: (value: RunPropertyChange["boundaryJoins"]) => string;
export declare const serializeCopyOriginAncestors: (value: CopyOriginAncestorList | undefined) => string | undefined;
/**
 * A paragraph mark's private review provenance: its rejection join depth
 * (null carries an owned undefined depth), the paragraph rejecting it keeps,
 * when the split whose cut a deleted mark holds was made, and whether a
 * deleted mark hands its properties to the join's receiver. A missing
 * attribute carries no field.
 */
export declare const parseParagraphMarkResolutionJoin: (node: XmlElement) => Pick<ParagraphMarkChange, "resolutionJoin" | "survivor" | "takenOverMark" | "splitDate" | "handsOverProperties" | "joinsPastTables" | "awaitsFollower" | "emptiedCutPiece">;
export declare const serializeParagraphMarkResolutionJoin: (mark: ParagraphMarkChange) => string;
/** Captured paragraph properties compose the same envelopes into a parsed XML element. */
export declare const paragraphMarkResolutionJoinAttributes: (mark: ParagraphMarkChange) => Record<string, string>;
/**
 * One piece of a tracked change written around a lifted hyperlink: a revision that
 * holds a hyperlink is written with the revision inside the link, so a
 * change spanning text and a link becomes one element per stretch. The first
 * piece carries the whole change's resolution joins; every piece says which
 * one it is, so a reader rebuilds the one change, and a change nested in it
 * can be rebuilt in turn. It is its own attribute: a reader that does not know
 * it drops the joins and keeps the revisions.
 * A single piece records lifted ancestry even when no element was split.
 * Older readers reject that positive-count extension and keep ordinary OOXML.
 */
export type SplitResolutionPiece = {
    piece: number;
    pieces: number;
    joins?: ResolutionJoins;
};
export declare const isSplitResolutionPiece: (value: unknown) => value is SplitResolutionPiece;
type AttributeSpan = {
    start: number;
    end: number;
};
type RevisionCutAttribute = AttributeSpan & {
    split: boolean;
    encoded: string;
};
export declare const revisionCutAttributes: (element: XmlElement, spans: ReadonlyMap<string, AttributeSpan>) => RevisionCutAttribute[];
export type RevisionCutRecord = {
    cuts: readonly RevisionCutAttribute[];
    previousId: number;
    revisionId: number;
};
/** Keep deferred seams bound to their holders when a revision acquires a fresh id. */
export declare const remintedDeferredCutEdits: (revisions: readonly RevisionCutRecord[]) => XmlSplice[];
export declare const parseSplitResolutionPiece: (node: XmlElement) => SplitResolutionPiece | undefined;
export declare const serializeSplitResolutionPiece: (value: SplitResolutionPiece) => string;
/**
 * The revision a paragraph property change belongs to (`folio:resolvesWith`
 * on `w:pPrChange`): a tracked join's paragraph-mark deletion, decided with
 * it. A reader that does not know it resolves the two records separately.
 */
export declare const parseParagraphPropertyChangeOwner: (node: XmlElement) => Pick<ParagraphPropertyChange, "resolvesWith">;
export declare const serializeParagraphPropertyChangeOwner: (change: ParagraphPropertyChange) => string;
export declare const parseTableGeometryChange: (node: XmlElement) => Pick<TableGridChange, "geometryChange">;
export declare const serializeTableGeometryChange: (change: TableGridChange) => string;
/**
 * Why the reader drops a provenance attribute's value, or `undefined` when it
 * reads it (or does not read that attribute at all).
 */
export declare const reviewProvenanceIssue: (attribute: string, encoded: string) => "invalid" | "unsupportedVersion" | undefined;
export {};
