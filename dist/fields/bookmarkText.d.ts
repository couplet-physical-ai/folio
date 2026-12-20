import type { FieldTextValues, FlowBlock } from "../layout-engine/types.js";
type BookmarkTextInputs = {
    fieldValues?: FieldTextValues;
    seqValues?: ReadonlyMap<number, number>;
};
/**
 * Map each bookmark name to the text of its anchoring paragraph, for REF
 * cross-references (e.g. "see Section 1.3"). Folio anchors bookmarks at the
 * paragraph level, so a REF resolves to that paragraph's visible text. Document
 * order, independent of layout. First paragraph carrying a name wins.
 */
export declare function buildBookmarkText(blocks: readonly FlowBlock[], inputs?: BookmarkTextInputs): Map<string, string>;
export {};
