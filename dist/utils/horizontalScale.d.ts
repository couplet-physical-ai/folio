/**
 * Normalize OOXML `w:w` horizontal text scale percentages.
 *
 * The OOXML value is bounded from 0% through 600%. Missing or malformed
 * values use the document default (100%) and stay absent in the model.
 */
export declare function normalizeHorizontalScalePercent(horizontalScale: number | null | undefined): number | undefined;
/**
 * Parse the lexical forms accepted by OOXML `ST_TextScale`.
 *
 * Decimal values use the XML Schema integer grammar; percent values use the
 * unsigned decimal grammar defined by `ST_TextScalePercent`. Surrounding
 * whitespace is ignored, but an empty value or partial numeric prefix is not.
 */
export declare function parseHorizontalScalePercent(horizontalScale: string | null | undefined): number | undefined;
/**
 * Word lays out an authored zero at normal width. Keep zero in the model
 * for round trips and resolve it only when crossing into layout or CSS.
 */
export declare function resolveTextScalePercent(authored: number | null | undefined): number | undefined;
export declare function getHorizontalScaleFactor(horizontalScale: number | null | undefined): number;
/**
 * Quantize an in-range model value for OOXML's integer-only representation.
 *
 * Imported documents use strict integer normalization. Serialization also
 * tolerates finite floating-point residue produced by editing calculations,
 * preserving the existing integer-attribute contract without emitting an
 * invalid fractional value.
 */
export declare function roundHorizontalScalePercentForSerialization(horizontalScale: number | null | undefined): number | undefined;
