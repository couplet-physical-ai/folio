/**
 * The producer's "I could not paint this" channel.
 *
 * A backend cannot tell an empty region from an unimplemented one, so every
 * construct that reaches the builder and does not become primitives is named
 * here instead of being dropped. Entries are deduplicated by
 * construct+page+scope+detail+item: a repeated construct on one page is one
 * fact, not one fact per occurrence, and a list that grows with document length
 * is a list nobody reads. An entry that names its item is a fact about that item,
 * so two items keep two entries.
 */
import type { BlockId } from "../../layout-engine/types.js";
import type { DisplayStoryRef, DisplayUnsupported, DisplayUnsupportedItem, DisplayUnsupportedItemPart } from "../types.js";
export declare class UnsupportedCollector {
    private readonly entries;
    private readonly seen;
    report(entry: DisplayUnsupported): void;
    snapshot(): readonly DisplayUnsupported[];
}
/**
 * A block of the story being painted, or one of its own paints where it has
 * more than one.
 */
export declare const unsupportedItem: (context: {
    readonly story: DisplayStoryRef;
}, blockId: BlockId, part?: DisplayUnsupportedItemPart) => DisplayUnsupportedItem;
type UnsupportedRun = {
    readonly pmStart?: number;
    readonly pmEnd?: number;
};
/**
 * One run of `block`. A run with no model range is named by its index, so two
 * alike runs of one block stay two items; the painter hands non-text runs on
 * as they are, so the run is always one of the block's own.
 */
export declare const unsupportedRunItem: (context: {
    readonly story: DisplayStoryRef;
}, block: {
    readonly id: BlockId;
    readonly runs: readonly UnsupportedRun[];
}, run: UnsupportedRun) => DisplayUnsupportedItem;
export {};
