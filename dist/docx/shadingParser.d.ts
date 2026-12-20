/**
 * The one reader for `w:shd`, shared by the run, paragraph, style and table
 * tiers.
 *
 * `w:color` and `w:fill` are `ST_HexColor`: either six hex digits or the
 * reserved token `auto`. `auto` is not a colour and paints nothing, but it is
 * distinct from an absent attribute: an explicit `w:fill="auto"` on a cell
 * cancels a fill the table style would otherwise supply, and dropping it also
 * loses the attribute the next time the paragraph is saved.
 */
import type { ShadingProperties } from "../types/document.js";
import type { ParseContext } from "./parseContext.js";
import type { XmlElement } from "./xmlParser.js";
/**
 * Whether a `w:shd` states no shading (`w:val="nil"`), so the shading of the
 * level below it still shows. A `clear` pattern with an `auto` fill does not:
 * it states a fill that paints nothing.
 */
export declare const statesNoShading: (shading: Pick<ShadingProperties, "pattern"> | undefined) => boolean;
export declare function parseShading(shd: XmlElement | null, context?: ParseContext): ShadingProperties | undefined;
