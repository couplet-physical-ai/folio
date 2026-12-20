/**
 * The display list's font table: faces interned in first-use order.
 *
 * Order matters beyond tidiness. `DisplayFontRef` is an index, so two builds of
 * the same layout must intern in the same sequence or the two lists compare
 * unequal for reasons that have nothing to do with what is painted. First use
 * in page order is the only ordering the producer can derive without a clock.
 */
import type { EmbeddedFont } from "../../fonts/embeddedFonts.js";
import type { FontStyle } from "../../layout-engine/measure/measureTypes.js";
import type { DisplayFontFace, DisplayFontRef } from "../types.js";
export type FontFaceRequest = {
    readonly fontFamily: string;
    readonly alternateFontFamily?: string;
    readonly bold?: boolean;
    readonly italic?: boolean;
    /**
     * The style the run measures with. The face's font-box ratios come from the
     * measurer, not from a table of our own, so a backend places a baseline
     * where the engine placed it.
     */
    readonly measureStyle: FontStyle;
};
export declare class FontTable {
    private readonly faces;
    private readonly indexByKey;
    private readonly embeddedByKey;
    /**
     * `embeddedFonts` are the package's own faces (`fonts/embeddedFonts.ts`).
     * Without them a face the measurer used but no host can supply travels as a
     * family name a backend has no way to resolve.
     */
    constructor(embeddedFonts?: readonly EmbeddedFont[]);
    intern({ fontFamily, alternateFontFamily, bold, italic, measureStyle, }: FontFaceRequest): DisplayFontRef;
    snapshot(): readonly DisplayFontFace[];
}
