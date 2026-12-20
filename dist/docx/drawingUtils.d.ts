/**
 * Shared DrawingML Parsing Utilities
 *
 * Common functions used by imageParser and textBoxParser
 * for parsing DrawingML elements (positions, wrapping, colors, fills, outlines).
 */
import type { ColorValue, ImagePadding, ImagePosition, ImageWrap, ShapeFill, ShapeOutline, WrapDistances } from "../types/document.js";
import type { ParseContext } from "./parseContext.js";
import type { XmlElement } from "./xmlParser.js";
/**
 * Parse a color value from a DrawingML element.
 * Handles: a:srgbClr, a:schemeClr, a:sysClr, a:prstClr
 * Applies shade/tint modifiers when present.
 */
export declare function parseColorElement(element: XmlElement | null): ColorValue | undefined;
/**
 * Parse fill from shape properties (a:solidFill, a:noFill, a:gradFill).
 */
export declare function parseFill(spPr: XmlElement | null): ShapeFill | undefined;
/**
 * Parse outline from shape properties (a:ln).
 */
export declare function parseOutline(spPr: XmlElement | null, context?: ParseContext): ShapeOutline | undefined;
export declare function parsePositionH(posH: XmlElement | null): ImagePosition["horizontal"] | undefined;
/**
 * Parse vertical position from wp:positionV element.
 */
export declare function parsePositionV(posV: XmlElement | null): ImagePosition["vertical"] | undefined;
/**
 * Parse position for anchored drawings (combines positionH + positionV).
 */
export declare function parseAnchorPosition(anchor: XmlElement): ImagePosition;
/** The `EG_WrapType` child of a `wp:anchor`, resolved by namespace. */
export declare function findWrapElement(anchor: XmlElement): XmlElement | null;
/**
 * `wp:effectExtent`'s four sides in EMU, exactly as the element states them.
 *
 * `CT_EffectExtent` requires all four, so a missing one is a malformed element
 * rather than an unstated side, and zero is its own value: an explicit all-zero
 * reservation on a wrap child says "this wrap reserves nothing", which is not
 * what an absent element says.
 */
export declare const parseEffectExtent: (el: XmlElement | null) => ImagePadding | undefined;
/**
 * The drawing's own `wp:effectExtent`, which is also what `Image.padding` holds.
 *
 * An all-zero reservation is what Word writes on a drawing with no effect, and
 * a rebuild writes zeros for a drawing the record holds none for, so the two
 * are the same document and neither the padding nor the slot keeps it. The wrap
 * child's is read as authored instead: an absent one there inherits the
 * drawing's, so an explicit all-zero says something an absent one does not.
 */
export declare const parseDrawingEffectExtent: (el: XmlElement | null) => ImagePadding | undefined;
/** The wrap insets `CT_Inline` carries, read the same way for every graphic. */
export declare function parseInlineWrap(inlineEl: XmlElement): ImageWrap;
export type WrapElementOptions = {
    /** The `EG_WrapType` child of the anchor, or null when it declared none. */
    wrapEl: XmlElement | null;
    /** `wp:anchor/@behindDoc`, which decides which side of the text a `wrapNone` sits on. */
    behindDoc: boolean;
    /** The insets `wp:anchor` itself states. */
    anchorDistances?: WrapDistances;
    /** The `wp:effectExtent` `wp:anchor` itself states. */
    anchorEffectExtent?: ImagePadding;
};
/**
 * Parse wrap settings from a wrap element.
 *
 * Both the insets and the effect extent are declared twice over — on the
 * drawing and on the wrap child — and each is kept in the slot that stated it.
 * The insets differ in that the wrap child's take priority as the value in
 * force; the two effect extents are two values (the object's own reservation
 * and the one the text flow is computed against), so neither overrides the
 * other.
 */
export declare function parseWrapElement({ wrapEl, behindDoc, anchorDistances, anchorEffectExtent, }: WrapElementOptions): ImageWrap;
/**
 * Parse wrap from an anchor element (finds wrap child internally).
 */
/**
 * Read `wp:anchor/@behindDoc`, the flag that puts an anchored object behind the
 * body text. The attribute is xsd:boolean, so `1`, `0`, `true` and `false` are
 * all legal spellings and producers differ: Word writes `1`, others `true`.
 * Absent means in front of the text.
 */
export declare function parseAnchorBehindDoc(anchor: XmlElement): boolean;
export declare function parseAnchorWrap(anchor: XmlElement): ImageWrap | undefined;
/**
 * Resolve a ColorValue to a CSS hex string using default theme colors.
 * For use when no Theme object is available (e.g., shape/text box parsing).
 */
export declare function resolveColorValueToHex(color: ColorValue | undefined): string | undefined;
