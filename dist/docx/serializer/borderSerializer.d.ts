/**
 * Shared single-border serializer for every `CT_Border` field — table borders
 * (`w:tblBorders`/`w:tcBorders`), paragraph borders (`w:pBdr`), and page borders
 * (`w:pgBorders`). The per-container helpers in the table/paragraph/section
 * serializers all delegate here so a border rule round-trips identically
 * everywhere; previously each carried its own copy and the same bug three times
 * (eigenpal/docx-editor#959).
 */
import type { BorderSpec, ExhaustiveFields } from "../../types/document.js";
type ClassifiedBorderField = "style" | "color" | "size" | "space" | "shadow" | "frame" | "artRelationshipId" | "topLeftArtRelationshipId" | "topRightArtRelationshipId" | "bottomLeftArtRelationshipId" | "bottomRightArtRelationshipId" | "preservedAttributes";
type ExhaustiveBorder = ExhaustiveFields<BorderSpec, ClassifiedBorderField>;
/**
 * Serialize a single border element (`<w:top .../>`, `<w:left .../>`, ...).
 *
 * `nil`/`none` mean "no border", but an *explicit* one overrides an inherited
 * border (a table-level grid via `w:tblBorders`, a paragraph-style border, a
 * section page border), so it must still round-trip as `<w:side w:val="nil"/>`.
 * A `BorderSpec` only reaches here when the source set it or the user turned the
 * border off, so emitting it is faithful, not noise — dropping it silently
 * re-inherited the container default (e.g. hidden table gridlines reappeared as
 * a full grid on reload). A `nil`/`none` side usually carries no
 * size/color/space, but Word writes `w:sz="0" w:space="0" w:color="auto"` on a
 * turned-off side; those are emitted when present so the value survives a
 * save→parse round-trip and is not otherwise added.
 *
 * An unrecognised `w:val` and the color values come straight from the parsed
 * DOCX, so they are untrusted and are `escapeXmlAttribute`'d before re-entering
 * XML attributes; for valid documents these are enum/hex values, so escaping is
 * a no-op.
 */
export declare function serializeBorder(input: ExhaustiveBorder | undefined, elementName: string): string;
export {};
