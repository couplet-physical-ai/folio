import type { Node as PMNode } from "prosemirror-model";
import type { RevisionSelection } from "./keptRangeBoundaries.js";
/** Resolve copied-boundary ownership using the same nearest-first ordinals as DOCX ops. */
export declare const copyOriginBoundaryAfterResolution: (node: PMNode, selection: RevisionSelection) => PMNode | null;
export declare const copyOriginBoundaryAfterRemovingAddedAncestors: (node: PMNode) => PMNode | null;
type CopyOriginBoundaryAttrsAfterResolutionOptions = {
    source: PMNode;
    current: PMNode;
    baseAttrs: PMNode["attrs"];
    selection: RevisionSelection;
};
export declare const copyOriginBoundaryAttrsAfterResolution: ({ source, current, baseAttrs, selection, }: CopyOriginBoundaryAttrsAfterResolutionOptions) => PMNode["attrs"] | null;
export {};
