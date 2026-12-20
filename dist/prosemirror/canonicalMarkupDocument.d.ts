import type { Node as PMNode } from "prosemirror-model";
import type { EditorState } from "prosemirror-state";
import type { StepMap } from "prosemirror-transform";
import { type RevisionDecision } from "@stll/docx-core/ops";
type CanonicalMarkupDocumentOptions = {
    state: EditorState;
    decision: RevisionDecision;
};
type CanonicalMarkupDocument = {
    doc: PMNode;
    partial: boolean;
    positionMap?: StepMap;
    changeBarRanges?: readonly {
        from: number;
        to: number;
    }[];
};
/** Resolve a copy of the authored model and project the selected review view. */
export declare const canonicalMarkupDocument: ({ state, decision, }: CanonicalMarkupDocumentOptions) => CanonicalMarkupDocument;
export {};
