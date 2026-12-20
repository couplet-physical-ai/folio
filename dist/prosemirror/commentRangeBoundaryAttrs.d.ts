import type { Node as PMNode } from "prosemirror-model";
import type { ParagraphContent } from "../types/content.js";
import type { ReadProseMirrorAttrsResult } from "./attrs/index.js";
type CommentRangeBoundaryMarker = Extract<ParagraphContent, {
    type: "commentRangeStart" | "commentRangeEnd";
}>;
type CommentRangeBoundaryAttrs = {
    marker: CommentRangeBoundaryMarker;
};
/**
 * Whether a node is a comment range boundary, inside a paragraph or between
 * blocks. Both carry the same marker, so every reader asks this rather than
 * naming one of them.
 */
export declare const isCommentRangeBoundaryNode: (node: PMNode) => boolean;
export declare const readCommentRangeBoundaryMarker: (value: unknown) => CommentRangeBoundaryMarker | undefined;
export declare const readCommentRangeBoundaryAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<CommentRangeBoundaryAttrs>;
export declare const expectCommentRangeBoundaryAttrs: (node: PMNode) => CommentRangeBoundaryAttrs;
export {};
