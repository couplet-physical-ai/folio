import { type Node as PMNode } from "prosemirror-model";
import { type ListCounterState } from "./listMarker.js";
type NumberSwitch = "n" | "r" | "w";
type NumberedRefSpec = {
    bookmark: string;
    numberSwitch: NumberSwitch;
};
export type NumberedRefResolutionOptions = {
    /** Counter snapshot at the start of this body story. The resolver consumes it in place. */
    listCounterState?: ListCounterState;
    /** Counter snapshot for tracked deletions in the original document view. */
    originalListCounterState?: ListCounterState;
};
export declare function parseNumberedRefInstruction(instruction: string): NumberedRefSpec | null;
/** Stamp only proven numbered REF fields with clone-safe calibration state. */
export declare function stampNumberedRefFieldBaselines(doc: PMNode): PMNode;
/**
 * Resolve bounded, numbered REF fields against bookmarks in the ProseMirror body story.
 * Unsupported or uncalibrated fields are absent from the returned map and retain their cache.
 */
export declare function resolveNumberedRefFields(doc: PMNode, options?: NumberedRefResolutionOptions): ReadonlyMap<PMNode, string>;
/** The resolution visiting every node, skipping none: the reference for the skip. */
export declare function resolveNumberedRefFieldsVisitingEveryNode(doc: PMNode, options?: NumberedRefResolutionOptions): ReadonlyMap<PMNode, string>;
export {};
