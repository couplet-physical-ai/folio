import type { Node as PMNode } from "prosemirror-model";
import { StepMap } from "prosemirror-transform";
import type { RevisionDecision } from "@stll/docx-core/ops";
type MarkupViewPositionMapOptions = {
    before: PMNode;
    after: PMNode;
    decision: RevisionDecision;
};
/**
 * Match positions between authored and resolved projections. A surviving
 * paragraph's closing edge anchors the region: on a join, preceding content
 * can move into that paragraph, before its original opening edge. PM
 * positions outside monotone matches are replacement ranges.
 */
export declare const markupViewPositionMap: ({ before, after, decision, }: MarkupViewPositionMapOptions) => StepMap;
export {};
