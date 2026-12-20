/**
 * ProseMirror transaction helpers for the block-level content controls API.
 *
 * Each helper finds the target `blockSdt` PM node, mutates the doc via a
 * normal transaction, and returns it so the caller can dispatch (writes are
 * undoable and suggestion-mode-safe via `isHistoryTransaction`). The
 * headless helpers in `core/content-controls/` are the source of truth for
 * lock / type validation; we re-implement the search here because we need to
 * walk PM nodes (not the Document model).
 */
import type { Node as PMNode } from "prosemirror-model";
import type { Command, EditorState, Transaction } from "prosemirror-state";
import type { ContentControlFilter, SetContentControlContentInput, SetContentControlValueInput } from "../../content-controls/index.js";
import type { SdtProperties } from "../../types/document.js";
type ForceOption = {
    force?: boolean;
};
export type BlockSdtPMMatch = {
    node: PMNode;
    /** Absolute PM position of the blockSdt's open tag. */
    pos: number;
    /** Outer→inner index path through doc children. */
    path: number[];
};
/** All blockSdt nodes in `doc` matching `filter`. Outer→inner traversal. */
export declare function findBlockSdtMatches(doc: PMNode, filter?: ContentControlFilter): BlockSdtPMMatch[];
/** First match or null — convenience for editor-ref callers. */
export declare function findBlockSdtMatch(doc: PMNode, filter: ContentControlFilter): BlockSdtPMMatch | null;
/**
 * Project a `blockSdt` PM node's attrs onto the full modeled `SdtProperties`
 * shape so the editor-ref `getContentControls` and lock-error messages
 * surface every field downstream tooling expects (lock, placeholder,
 * dateFormat, listItems, checked, etc.). Raw XML payloads are not exposed —
 * those are for serializer replay, not for callers.
 */
export declare function blockSdtAttrsToSdtProperties(node: PMNode): SdtProperties;
/**
 * Replace a control's children with plain text (one paragraph) or
 * pre-built PM blocks. Returns null when no match is present.
 */
export declare function setContentControlContentTr(state: EditorState, filter: ContentControlFilter, input: SetContentControlContentInput, options?: ForceOption): Transaction | null;
/**
 * Internal helper for the block-content fill variant. Lives in this module
 * so callers reuse the same lock-check and `replaceWith` shape; the
 * conversion-aware `setContentControlContentBlocksTr` in
 * `./contentControlsBlockFill.ts` wraps it.
 */
export declare function replaceBlockSdtChildrenForFill(state: EditorState, filter: ContentControlFilter, children: readonly PMNode[], options?: ForceOption): Transaction | null;
export declare function setContentControlValueTr(state: EditorState, filter: ContentControlFilter, input: SetContentControlValueInput, options?: ForceOption): Transaction | null;
export declare function removeContentControlTr(state: EditorState, filter: ContentControlFilter, options?: ForceOption & {
    keepContent?: boolean;
}): Transaction | null;
/**
 * A typed control's value as an editor command: the dropdown, combo box, date
 * and checkbox widgets run it through the view's command owner, so a canonical
 * session journals the value and its shown text as one edit. A lock, type or
 * binding refusal throws its typed error.
 */
export declare const setContentControlValueCommand: (pmPos: number, input: SetContentControlValueInput) => Command;
export {};
