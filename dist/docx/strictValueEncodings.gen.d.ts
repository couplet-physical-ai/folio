/**
 * GENERATED FILE — do not edit.
 *
 * How a Strict-spelled measure or percentage is written under a Transitional
 * root, derived from the Transitional schema graph by
 * `scripts/generate-strict-value-encodings.ts`. Regenerate with:
 *
 *   bun run generate:strict-value-encodings
 */
import type { MeasureUnit } from "./universalMeasure.js";
/** The fraction of a percent a Transitional attribute's number counts. */
export type PercentUnit = "fiftiethPercent" | "thousandthPercent" | "wholePercent";
/** The number a slot's dual-spelling type accepts in place of a Strict string. */
export type SlotEncoding = {
    readonly measure?: MeasureUnit;
    readonly percent?: PercentUnit;
};
/** Slots whose Transitional type spells one value two ways. */
export declare const TRANSITIONAL_SLOT_ENCODINGS: ReadonlyMap<string, SlotEncoding>;
/** Every Strict namespace URI a WordprocessingML part can carry, and its Transitional pair. */
export declare const TRANSITIONAL_NAMESPACE_BY_STRICT_URI: ReadonlyMap<string, string>;
