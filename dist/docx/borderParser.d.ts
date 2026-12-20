/**
 * The one reader for `CT_Border`, shared by the paragraph (`w:pBdr`), style,
 * table (`w:tblBorders`/`w:tcBorders`) and page (`w:pgBorders`) tiers.
 *
 * `w:val` is `ST_Border`, whose 193 members include two distinct "no border"
 * tokens: `nil` and `none`. They are not interchangeable downstream, and an
 * explicit one overrides a border inherited from the container, so the member
 * the author wrote is preserved exactly. A token outside the enumeration is
 * kept verbatim and reported, which is how the repo already treats `w:numFmt`,
 * `w:suff` and `w:tab`.
 */
import type { BorderSpec } from "../types/document.js";
import type { ParseContext } from "./parseContext.js";
import type { XmlElement } from "./xmlParser.js";
/**
 * `w:val` is `use="required"` on `CT_Border`. An element without it states no
 * style at all, so the border is dropped rather than invented as `none`:
 * `none` is an authored token that cancels an inherited border, and a
 * malformed element is not evidence the author wanted that.
 */
export declare function parseBorderSpec(border: XmlElement | null, context?: ParseContext): BorderSpec | undefined;
