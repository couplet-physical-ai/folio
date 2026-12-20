import type { TextFormatting } from "../types/document.js";
import type { DeepReadonly, OwnRecord } from "../types/documentModel.js";
export declare const STYLE_TOGGLE_KEYS: readonly [
    "bold",
    "boldCs",
    "italic",
    "italicCs",
    "allCaps",
    "emboss",
    "imprint",
    "outline",
    "shadow",
    "smallCaps",
    "strike",
    "hidden"
];
/**
 * Merge one style's own run-formatting declarations onto its already-resolved
 * `w:basedOn` ancestor.
 *
 * ECMA-376 §17.7.3 resolves a toggle property (bold, italic, allCaps, ...) for a
 * single style tier by walking the `basedOn` chain from the style itself towards
 * its root: read the value the style declares; if it declares none, move to the
 * parent and repeat. The first value found — whether an explicit "on" or an
 * explicit "off" — is that tier's value, and it is *not* combined with whatever
 * a weaker ancestor further up the chain happened to say. A style's own
 * `<w:b w:val="0"/>` therefore turns bold off outright, even when its base style
 * is bold; it does not defer to the base.
 *
 * That is exactly last-defined-wins, i.e. `mergeTextFormatting`'s existing
 * behaviour for every other property. The toggle behaviour §17.7.3 is actually
 * known for — combining a table style's, a paragraph style's and a character
 * style's resolved values by Boolean XOR — combines the *outputs* of separate
 * `basedOn` walks like this one; it is not part of resolving a single walk, so
 * it has no place in this function.
 */
export declare function mergeStyleTextFormatting(target: DeepReadonly<TextFormatting> | undefined, source: DeepReadonly<TextFormatting> | undefined): DeepReadonly<TextFormatting> | undefined;
/**
 * A merge's own record: a merge with a source always builds a new top-level
 * record, so its fields are the caller's to set, while the nested values in
 * it (an underline, a colour, a font family) stay shared with the inputs.
 */
export type MergedTextFormatting = OwnRecord<TextFormatting>;
/**
 * The merge shares nested values with its inputs and, without a source,
 * returns the target itself, so its result is read-only. A merge with a
 * source returns a new record ({@link MergedTextFormatting}) whose own fields
 * the caller may set. There is no writable variant: TypeScript lets a
 * readonly literal match a writable parameter, which would hand its shared
 * values out writable.
 */
export declare function mergeTextFormatting(target: DeepReadonly<TextFormatting> | undefined, source: DeepReadonly<TextFormatting>): MergedTextFormatting;
export declare function mergeTextFormatting(target: DeepReadonly<TextFormatting> | undefined, source: DeepReadonly<TextFormatting> | undefined): DeepReadonly<TextFormatting> | undefined;
