/**
 * Every construct name the builder or a backend can report. Named rather than
 * free-form so a consumer can switch over them, and so a typo cannot invent a
 * new category.
 */
import type { DisplayUnsupportedConstruct, DisplayUnsupportedItemPart } from "./types.js";
export declare const UNSUPPORTED_CONSTRUCT: {
    readonly [Construct in DisplayUnsupportedConstruct]: Construct;
};
/**
 * Which of a block's paints a report is about, for a block that paints more
 * than one item of its own: a text box's fill and its outline.
 */
export declare const UNSUPPORTED_ITEM_PARTS: {
    readonly [Part in DisplayUnsupportedItemPart]: Part;
};
export type UnsupportedConstruct = DisplayUnsupportedConstruct;
