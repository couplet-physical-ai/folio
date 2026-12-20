/**
 * Replace a document range with plain text, as typing over it would: menu
 * actions such as cut, delete and delete image run this through the view's
 * command owner, so a canonical session takes it into its journal and a
 * suggesting session records it as a suggestion.
 */
import type { Command } from "prosemirror-state";
export type RangeTextReplacement = {
    from: number;
    to: number;
    text: string;
};
export declare const replaceRangeText: ({ from, to, text, }: RangeTextReplacement) => Command;
/**
 * Replace several ranges with the same text in one step, as find and replace
 * does. The ranges must not overlap and run from the end of the document
 * backwards, so each replacement leaves the ones before it in place.
 */
export declare const replaceRangesText: (ranges: readonly {
    from: number;
    to: number;
}[], text: string) => Command;
