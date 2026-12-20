/**
 * ECMA-376's unit-carrying length, and the numbers Transitional counts it in.
 *
 * `ST_UniversalMeasure` spells a length as a decimal with its unit attached
 * (`155.85pt`, `2.54cm`). Strict producers write it wherever the type allows;
 * Transitional attributes are read as plain numbers in a fixed unit, so both
 * the verbatim-capture conversion and the typed projection have to agree on
 * what one of those strings is worth. They share this module so they cannot.
 */
/** The unit a Transitional attribute's number is counted in. */
export type MeasureUnit = "emu" | "halfPoints" | "hundredthPoints" | "twips";
/** Round half away from zero, so a negative offset keeps a positive one's magnitude. */
export declare const roundHalfAwayFromZero: (value: number) => number;
/** The value of a universal measure in points, or `undefined` if it is not one. */
export declare const universalMeasureInPoints: (value: string) => number | undefined;
/** A universal measure as the whole number a Transitional attribute of `unit` holds. */
export declare const universalMeasureAs: (value: string, unit: MeasureUnit) => number | undefined;
