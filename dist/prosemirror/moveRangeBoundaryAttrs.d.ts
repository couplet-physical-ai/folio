import type { Node as PMNode } from "prosemirror-model";
import type { ParagraphContent } from "../types/document.js";
import type { ReadProseMirrorAttrsResult } from "./attrs/index.js";
export type MoveRangeMarker = Extract<ParagraphContent, {
    type: "moveFromRangeStart" | "moveFromRangeEnd" | "moveToRangeStart" | "moveToRangeEnd";
}>;
export declare const withoutUntrustedCopyOrigin: (value: unknown) => unknown;
export declare const moveRangeMarkerForDom: (marker: MoveRangeMarker, internalClipboardToken: string | undefined) => MoveRangeMarker;
/** Read one hidden move-range boundary from an untyped editor or clipboard attribute. */
export declare const readMoveRangeMarker: (value: unknown, path?: string) => ReadProseMirrorAttrsResult<MoveRangeMarker>;
export declare const readMoveRangeBoundaryAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<MoveRangeMarker>;
export declare const expectMoveRangeBoundaryAttrs: (node: PMNode) => MoveRangeMarker;
