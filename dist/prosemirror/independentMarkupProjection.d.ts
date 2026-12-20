import { type Node as PMNode } from "prosemirror-model";
import { StepMap } from "prosemirror-transform";
import { type ResolvedMarkupDocumentView, type RevisionDecision } from "@stll/docx-core/ops";
type InlineChanges = NonNullable<ResolvedMarkupDocumentView["independentInline"]>;
type PositionRange = {
    from: number;
    to: number;
};
export type IndependentMarkupProjection = {
    doc: PMNode;
    positionMap: StepMap;
    changeBarRanges: readonly PositionRange[];
};
/**
 * The native resolver supplies exactly which text ranges disappeared. Keep the
 * original formatting and addresses of the rest, without converting standing
 * blocks or reconstructing their run styles.
 */
export declare const projectIndependentMarkup: ({ doc, changes, indices, }: {
    doc: PMNode;
    changes: InlineChanges;
    /** For a detached source, where the inspected paragraphs originally stood. */
    indices?: readonly number[];
}) => IndependentMarkupProjection | undefined;
/** Project a detached text story after canonical resolution of its text carriers. */
export declare const projectDetachedText: (doc: PMNode, decision: RevisionDecision) => IndependentMarkupProjection | undefined;
export {};
