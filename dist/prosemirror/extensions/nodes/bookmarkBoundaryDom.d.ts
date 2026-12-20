/**
 * What a bookmark boundary looks like in the DOM, at either level.
 *
 * The inline atom and the block one are two ProseMirror node types because
 * ProseMirror decides inline or block per type, not per node. Everything else
 * about them is the same marker, so the attribute spec, the DOM it writes and
 * the DOM it reads back live here once: a bookmark cannot come back describing
 * itself differently depending on which side of a paragraph it was written on.
 */
import type { Node as PMNode } from "prosemirror-model";
export declare const bookmarkBoundaryAttrSpec: {
    type: {};
    id: {};
    name: {
        default: null;
    };
    colFirst: {
        default: null;
    };
    colLast: {
        default: null;
    };
    displacedByCustomXml: {
        default: null;
    };
    copyOriginAncestors: {
        default: null;
    };
};
/** `false` when the element does not describe a boundary ProseMirror can hold. */
export declare const parseBookmarkBoundaryDom: (dom: HTMLElement | string, internalClipboardToken?: string) => Record<string, unknown> | false;
export declare const bookmarkBoundaryDomAttributes: (node: PMNode, internalClipboardToken?: string) => Record<string, string>;
