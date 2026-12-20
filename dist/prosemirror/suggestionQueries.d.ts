import type { Mark, Node as PMNode } from "prosemirror-model";
import type { EditorState } from "prosemirror-state";
import type { ParagraphMarkChange } from "@stll/docx-core/model";
import type { ParagraphPropertyChangeAttrs } from "./schema/nodes.js";
export declare const isSuggestionMark: (mark: Mark) => boolean;
/**
 * The suggestion a comment mark belongs to: a comment a suggestion proposed
 * is pending with it, never saved, accepted and rejected with it.
 */
export declare const suggestedCommentOf: (mark: Mark) => string | null;
/** The ids of the comments a pending suggestion proposes. */
export declare function suggestionCommentIds(state: EditorState, suggestionId: string): number[];
export type SuggestionKind = "insertion" | "deletion" | "formatting" | "insertBlock" | "insertTable" | "insertRow" | "deleteRow" | "insertColumn" | "deleteColumn" | "comment";
/**
 * How a suggestion is applied when accepted:
 * - `"tracked"` — converts to a normal OOXML tracked change (`w:ins`/`w:del`,
 *   paragraph-mark `w:ins`, row/cell `w:ins`/`w:del`);
 * - `"direct"` — no OOXML tracked representation exists (a whole inserted
 *   table), so accepting applies it directly; a suggestion that only
 *   proposes a comment is accepted as an ordinary comment;
 * - `"mixed"` — a heterogeneous group (one `suggestionId` spanning a whole
 *   inserted table AND other edits) whose parts apply both ways. Accept still
 *   resolves the whole group in one transaction; this flag lets the host
 *   message that some parts landed directly.
 */
export type SuggestionAppliedAs = "tracked" | "direct" | "mixed";
export type FolioSuggestion = {
    suggestionId: string;
    /** Contiguous document ranges the suggestion covers, in document order. */
    ranges: readonly {
        from: number;
        to: number;
    }[];
    /** Which kinds of change the suggestion contains (deduped, in a stable order). */
    kinds: readonly SuggestionKind[];
    /** How accepting this suggestion applies it (see {@link SuggestionAppliedAs}). */
    appliedAs: SuggestionAppliedAs;
};
/**
 * A node-attr (block/table) suggestion read off a single node: a whole-node
 * `_suggestedInsert`, or a suggested `trIns`/`trDel`/`cellMarker`.
 */
type StructuralSuggestion = {
    suggestionId: string;
    revisionId: number;
    kind: SuggestionKind;
    /** True for a whole-node insert (paragraph/table): rejected by node deletion. */
    isNodeInsert: boolean;
};
export declare const readSuggestedMarker: (marker: unknown) => {
    suggestionId: string;
    revisionId: number;
} | null;
export declare const readSuggestedParagraphPropertyChange: (change: ParagraphPropertyChangeAttrs) => {
    suggestionId: string;
    revisionId: number;
} | null;
type SuggestedParagraphMark = {
    suggestionId: string;
    revisionId: number;
    kind: SuggestionKind;
};
/** The suggestion one paragraph-mark record belongs to, read off its info. */
export declare const suggestionIdOfMarkRecord: (info: ParagraphMarkChange["info"]) => string | null;
/** The suggestion the paragraph mark's own record, its break's, belongs to. */
export declare const readSuggestedParagraphMark: (node: PMNode) => SuggestedParagraphMark | null;
export declare const readStructuralSuggestion: (node: PMNode) => StructuralSuggestion | null;
type SuggestionAccumulator = {
    segments: {
        from: number;
        to: number;
    }[];
    kinds: Set<SuggestionKind>;
    revisionIds: Set<number>;
    /** The comments the suggestion proposes. */
    commentIds: Set<number>;
};
export declare const collectSuggestions: (state: EditorState) => Map<string, SuggestionAccumulator>;
/** Merge sorted, possibly adjacent/overlapping segments into contiguous ranges. */
export declare const mergeSegments: (segments: readonly {
    from: number;
    to: number;
}[]) => {
    from: number;
    to: number;
}[];
/**
 * List every suggestion in the document for host consumption: its id, the
 * contiguous ranges it covers, which kinds of change it contains, and how
 * accepting it applies (tracked vs direct).
 */
export declare function getSuggestions(state: EditorState): FolioSuggestion[];
/** The disjoint projected ranges a single pending suggestion covers. */
export declare const getSuggestionRanges: (state: EditorState, suggestionId: string) => {
    from: number;
    to: number;
}[];
/** Physical revision IDs of every pending suggestion, in one document walk. */
export declare const pendingSuggestionRevisionIds: (state: EditorState) => ReadonlySet<number>;
/** The first owning suggestion for each physical revision, in source order. */
export declare const suggestionOwnersByRevision: (state: EditorState) => ReadonlyMap<number, string>;
/** The suggestion a revision belongs to, or `null` for an ordinary tracked change. */
export declare function suggestionIdOfRevision(state: EditorState, revisionId: number): string | null;
/**
 * The document range covering every mark belonging to `suggestionId`, plus the
 * revision ids those marks carry. Returns null when the suggestion is absent
 * (already accepted/rejected, or never existed).
 */
export declare function findSuggestionRange(state: EditorState, suggestionId: string): {
    from: number;
    to: number;
    revisionIds: number[];
} | null;
export {};
