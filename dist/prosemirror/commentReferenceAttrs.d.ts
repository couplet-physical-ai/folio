import type { Node as PMNode } from "prosemirror-model";
import type { ReadProseMirrorAttrsResult } from "./attrs/index.js";
import type { CommentReferenceAttrs } from "./schema/nodes.js";
export declare const readCommentReferenceAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<CommentReferenceAttrs>;
export declare const expectCommentReferenceAttrs: (node: PMNode) => CommentReferenceAttrs;
