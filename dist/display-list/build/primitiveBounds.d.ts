import type { DisplayPrimitive } from "../types.js";
/** A box on the page, by its edges. */
export type PrimitiveBounds = {
    readonly left: number;
    readonly right: number;
    readonly top: number;
    readonly bottom: number;
};
/**
 * The box `primitives` paint in. A glyph run spans its advances across and a
 * full em above and below its baseline; a stroke counts out to the edge of
 * the band it paints, joins included.
 * Undefined when nothing is painted.
 */
export declare const primitivesBounds: (primitives: readonly DisplayPrimitive[]) => PrimitiveBounds | undefined;
