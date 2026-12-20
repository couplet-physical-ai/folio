import type { Node as ProseMirrorNode } from "prosemirror-model";
/** Native note-reference labels are navigation anchors, outside searchable text. */
export declare const isNoteReferenceText: (node: ProseMirrorNode) => boolean;
/** A leaf's logical text; null means a transparent container to descend into. */
export declare const getInlineDisplayToken: (node: ProseMirrorNode) => string | null;
/** Visible inline text, including cached source atoms and native run tokens. */
export declare const getInlineDisplayText: (paragraph: ProseMirrorNode) => string;
