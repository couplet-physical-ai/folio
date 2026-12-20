/**
 * Converters between the model's run-level shading (`ShadingProperties`, from
 * `w:shd`) and the `runShading` ProseMirror mark's attrs. The mark carries the
 * shading FILL flattened as a ColorValue (mirroring the textColor mark) plus a
 * non-default pattern, so a custom run background survives the PM round-trip
 * (it was previously dropped on import) and re-serializes to `w:shd`.
 *
 * eigenpal #722 (#712) — folio models highlight as a strict OOXML named-palette
 * union, so arbitrary run backgrounds (Word/Google Docs `w:shd` fills) cannot be
 * represented as a highlight here; they round-trip as this dedicated mark.
 */
import type { ShadingProperties } from "../../types/colors.js";
import type { DeepReadonly } from "../../types/documentModel.js";
import type { RunShadingAttrs } from "../schema/marks.js";
/**
 * Build the mark attrs for a run shading, or null when the shading has no
 * renderable/round-trippable fill (theme-less, `auto`, or fill-less). The
 * default `clear` pattern is the no-op carrier for a solid fill and is dropped:
 * absence re-serializes to `w:val="clear"` via the run serializer, and
 * `resolveShadingFill` only paints the fill when the pattern is not `clear`.
 */
export declare function shadingToRunShadingAttrs(shading: DeepReadonly<ShadingProperties> | undefined): RunShadingAttrs | null;
/** Reconstruct the model shading (`w:shd` fill) from the mark attrs. */
export declare function runShadingAttrsToShading(attrs: RunShadingAttrs): ShadingProperties;
