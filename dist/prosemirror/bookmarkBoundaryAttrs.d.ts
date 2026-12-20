import type { Node as PMNode } from "prosemirror-model";
import type { BookmarkEnd, BookmarkStart, DisplacedByCustomXml } from "../types/document.js";
import type { ReadProseMirrorAttrsResult } from "./attrs/index.js";
import type { BookmarkBoundaryAttrs } from "./schema/nodes.js";
export declare const isDisplacedByCustomXml: (value: unknown) => value is DisplacedByCustomXml;
/**
 * A boundary's `w:displacedByCustomXml`, as a fragment to spread into the model
 * content it rebuilds. Both a start and an end may carry it, so the callers
 * that build either one share this rather than each remembering the attribute.
 */
export declare const bookmarkBoundaryDisplacement: (attrs: BookmarkBoundaryAttrs) => {
    displacedByCustomXml?: DisplacedByCustomXml;
};
/**
 * The model marker a boundary node carries, at either level.
 *
 * A paragraph, a hyperlink, a revision wrapper and a block container each
 * rebuild the same two elements from the same attributes; spelling that out
 * per caller is how one of them comes to forget `w:colFirst`.
 */
export declare const bookmarkMarkerFromAttrs: (attrs: BookmarkBoundaryAttrs) => BookmarkStart | BookmarkEnd;
export declare const bookmarkBoundaryAttrsFromMarker: (marker: BookmarkStart | BookmarkEnd) => BookmarkBoundaryAttrs;
export declare const readBookmarkBoundaryAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<BookmarkBoundaryAttrs>;
export declare const expectBookmarkBoundaryAttrs: (node: PMNode) => BookmarkBoundaryAttrs;
