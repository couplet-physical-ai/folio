import type { Mark, Node as PMNode } from "prosemirror-model";
import type { EditorState, Transaction } from "prosemirror-state";
import type { FolioRevisionStamp } from "../ai-edits/applyTypes.js";
import type { FolioAIEditSnapshot } from "../ai-edits/types.js";
import { type RunFormattingCarrierRepresentation } from "../prosemirror/runFormattingInlineCarriers.js";
import type { TextFormatting } from "../types/document.js";
export type InlineProvenanceTargetOptions = {
    targetSnapshot: FolioAIEditSnapshot;
    revisionStamp: FolioRevisionStamp;
    /** First id reserved for this comparison, before other planned operations allocated ids. */
    originalRevisionIdSeed: number;
    maxRanges: number;
};
export type MatchInlineProvenanceOptions = InlineProvenanceTargetOptions & {
    state: EditorState;
    author: string;
};
export type MatchInlineProvenanceResult = {
    status: "matched";
    transaction: Transaction;
    nextRevisionId: number;
    changedTargetBlockIds: readonly string[];
    rangeCount: number;
} | {
    status: "unalignable";
    detail?: string;
} | {
    status: "budget-exceeded";
};
type CarrierRepresentation = RunFormattingCarrierRepresentation & {
    from: number;
    to: number;
    /** The nearest enclosing paragraph, which the run's style context comes from. */
    paragraph: PMNode | null;
};
type MatchedRepresentation = {
    live: CarrierRepresentation;
    target: CarrierRepresentation;
    targetBlockId: string;
};
/** A matched stretch whose run formatting or link the comparison changes. */
export type PlannedInlineProvenance = MatchedRepresentation & {
    formatting: TextFormatting;
    previousFormatting: TextFormatting;
    inserted: boolean;
    propertyChange: Mark | undefined;
    hyperlinkChange: "unchanged" | "replace";
    /**
     * Whether the stretch is written as `w:softHyphen` / `w:noBreakHyphen` on
     * one side and as the same character inside `w:t` on the other.
     */
    representationChange: boolean;
};
/**
 * The link a run carries, as the model writes a new one: its destination and
 * tooltip, which are what a comparison compares.
 */
export declare const hyperlinkLinkOf: (node: PMNode) => {
    href: string;
    tooltip?: string;
} | undefined;
export declare const hyphenElementOf: (node: PMNode) => Mark | undefined;
/** A tab or line break, which a link is written again over as its own run. */
export declare const isLinkableControl: (node: PMNode) => boolean;
export type PlanInlineProvenanceOptions = Omit<InlineProvenanceTargetOptions, "revisionStamp"> & {
    state: EditorState;
};
export type PlanInlineProvenanceResult = {
    status: "planned";
    changes: readonly PlannedInlineProvenance[];
} | {
    status: "unalignable";
    detail?: string;
} | {
    status: "budget-exceeded";
};
/**
 * The run formatting and link changes that make the reviewed story's text
 * read as the revised story's, once the comparison plan has aligned text.
 * Every stream, revision-slot, and range-budget check runs here, before
 * anything is written.
 */
export declare const planInlineProvenance: ({ state, targetSnapshot, originalRevisionIdSeed, maxRanges, }: PlanInlineProvenanceOptions) => PlanInlineProvenanceResult;
/**
 * Reconcile direct inline run formatting after the comparison plan has aligned
 * text, as one transaction on the reviewed story's editor state.
 */
export declare const matchInlineProvenance: ({ state, targetSnapshot, revisionStamp, originalRevisionIdSeed, author, maxRanges, }: MatchInlineProvenanceOptions) => MatchInlineProvenanceResult;
/**
 * Where two snapshots' authored run provenance first differs: the block, the
 * stretch and the property (run properties, link, or hyphen form), or
 * `undefined` when it does not.
 */
export declare const authoredInlineProvenanceDifference: (actualSnapshot: FolioAIEditSnapshot, expectedSnapshot: FolioAIEditSnapshot) => string | undefined;
/** Compare full authored run-property provenance in two snapshot source documents. */
export declare const sameAuthoredInlineProvenance: (baseSnapshot: FolioAIEditSnapshot, targetSnapshot: FolioAIEditSnapshot) => boolean;
export {};
