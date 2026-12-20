import type { Node as PMNode } from "prosemirror-model";
import type { ReadProseMirrorAttrsResult } from "./attrs/index.js";
import { type RangeAnchorAttrs } from "./emptyRangeAnchor.js";
/** An ordered, nonempty balanced sequence from one zero-width source cluster. */
export declare const readRangeAnchorValues: (markers: unknown) => ReadProseMirrorAttrsResult<RangeAnchorAttrs>;
/**
 * The anchor's attrs, checked before a save can call string methods or emit
 * invalid range-marker XML.
 */
export declare const readRangeAnchorAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<RangeAnchorAttrs>;
export declare const expectRangeAnchorAttrs: (node: PMNode) => RangeAnchorAttrs;
