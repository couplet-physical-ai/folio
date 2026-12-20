/**
 * GENERATED FILE — do not edit.
 *
 * Unicode Joining_Type ranges, derived from the pinned UCD sources by
 * `scripts/generate-joining-types.ts`. Regenerate with:
 *
 *   bun run generate:joining-types
 *
 * ArabicShaping.txt: 17.0.0
 * DerivedGeneralCategory.txt: 17.0.0
 *
 * Each table is a flat sorted `[start, end, …]` list of inclusive code-point
 * ranges. Transparent is dominated by the General_Category Mn/Me/Cf default,
 * which is why it is by far the largest table.
 */
/** Joining_Type D, L or C: connects to the FOLLOWING character. */
export declare const JOINS_FORWARD_RANGES: readonly number[];
/** Joining_Type D, R or C: connects to the PRECEDING character. */
export declare const JOINS_BACKWARD_RANGES: readonly number[];
/** Joining_Type T: transparent, skipped when looking for a joining neighbour. */
export declare const JOINING_TRANSPARENT_RANGES: readonly number[];
/** Joining_Type D, L or R: a cursive letter. Gates the whole joining path. */
export declare const JOINING_LETTER_RANGES: readonly number[];
