/**
 * `wp:inline` and `wp:anchor` — the element a drawing hangs off, and the one
 * place that reads and writes its own attributes.
 *
 * A picture, a shape and a text box are the same `CT_Inline` or `CT_Anchor`
 * with a different graphic inside, and they had two writers. The picture path
 * wrote what the author stated; the shape path wrote `simplePos="0"
 * relativeHeight="251658240" locked="0" layoutInCell="1" allowOverlap="1"` and
 * `<wp:simplePos x="0" y="0"/>` on every shape it rebuilt, so a shape a
 * document stacked above a picture came back under it. One owner is what keeps
 * the two from drifting apart again.
 *
 * `CT_Anchor` requires five of these attributes plus `@behindDoc`, so a rebuilt
 * anchor states a value for each. The model holding nothing for one is the
 * author having stated nothing, and what is written then is OOXML's own default
 * rather than a value folio chose.
 */
import type { DrawingAnchor, ImagePadding, ImageWrap, WrapDistances } from "../types/document.js";
import type { XmlElement } from "./xmlParser.js";
/** WordprocessingDrawing, Transitional and Strict (ECMA-376 Parts 1 and 4). */
export declare const WORDPROCESSING_DRAWING_NAMESPACE_URIS: ReadonlySet<string>;
/** The anchor fields that are a single `ST_OnOff`-style attribute. */
type DrawingAnchorFlag = {
    [Key in keyof DrawingAnchor]-?: NonNullable<DrawingAnchor[Key]> extends boolean ? Key : never;
}[keyof DrawingAnchor];
/** Every boolean the anchor models, from the total map above. */
export declare const DRAWING_ANCHOR_FLAG_KEYS: DrawingAnchorFlag[];
/**
 * Read `CT_Anchor`'s own attributes and its `wp:simplePos` offsets.
 *
 * Undefined when the element states none of them: an anchor whose every
 * attribute is the spec default holds nothing the model needs to remember, and
 * recording an empty record would make a rebuild write values the source did
 * not.
 */
export declare const parseDrawingAnchor: (anchorEl: XmlElement) => DrawingAnchor | undefined;
/**
 * The insets to write on each of the two elements that can carry them.
 *
 * A drawing whose slots say where its insets were authored gets each one back
 * on that element, which is the only way the wrap child's own set survives a
 * rebuild. A drawing with no slots, or one an editor command has moved an inset
 * on, states the value in force on the drawing: that is where OOXML reads an
 * inset from when the wrap child states none, so the effective value is right
 * either way, and inventing a wrap-child inset from a moved value would not be.
 */
export declare const resolveWrapDistances: (wrap: ImageWrap | undefined) => {
    drawing: WrapDistances;
    wrapChild: WrapDistances;
};
export type ResolvedEffectExtents = {
    /** `wp:inline` or `wp:anchor`; undefined writes the all-zero reservation. */
    drawing: ImagePadding | undefined;
    /** `wp:wrapSquare` or `wp:wrapTopAndBottom`, which write nothing when undefined. */
    wrapChild: ImagePadding | undefined;
};
/**
 * The `wp:effectExtent` to write on each of the two elements that carry one.
 *
 * {@link resolveWrapDistances}'s rule, one element over: a drawing whose slots
 * say where the reservations were authored gets each one back on that element,
 * which is the only way the wrap child's own survives a rebuild. Once the
 * drawing's reservation has been resized the two no longer describe the same
 * object, so the rebuild states the value in force on the drawing and lets
 * OOXML's own default apply to the wrap — keeping a wrap reservation computed
 * against the old size would flow text around a shape that is no longer there.
 *
 * `effective` is the reservation the model holds for the drawing itself:
 * `Image.padding`. A shape and a text box have no such field — the rebuild has
 * always written zeros — so they pass the drawing slot back and nothing can
 * have moved a value the model cannot hold.
 */
export declare const resolveEffectExtents: (wrap: ImageWrap | undefined, effective: ImagePadding | undefined) => ResolvedEffectExtents;
/** `wp:effectExtent`, whose four sides `CT_EffectExtent` all requires. */
export declare const serializeEffectExtent: (extent: ImagePadding | undefined) => string;
/** The inset attributes an element states, in schema order, or nothing. */
export declare const serializeWrapDistances: (distances: WrapDistances) => string;
/**
 * Only the wrap insets `wp:inline` or `wp:anchor` itself carries. OOXML
 * defaults an omitted one to zero, so writing all four would put a value on
 * every drawing that never had one.
 */
export declare const serializeWrapDistanceAttributes: (wrap: ImageWrap | undefined) => string;
/** `wp:inline` carries the wrap insets and nothing else of `CT_Anchor`'s set. */
export declare const serializeInlineAttributes: (wrap: ImageWrap | undefined) => string;
export type AnchorAttributesOptions = {
    anchor: DrawingAnchor | undefined;
    wrap: ImageWrap | undefined;
    /** `@behindDoc`, which the wrap type decides rather than the anchor record. */
    behindDoc: boolean;
};
/**
 * Every attribute `CT_Anchor` declares of its own, in schema order.
 *
 * The walk is over {@link DRAWING_ANCHOR_FLAG_KEYS} rather than a hand-written list, so
 * a flag added to the model cannot be written by the parser and forgotten here.
 */
export declare const serializeAnchorAttributes: ({ anchor, wrap, behindDoc, }: AnchorAttributesOptions) => string;
/**
 * `wp:simplePos`, which `CT_Anchor` requires whether or not `@simplePos` says to
 * use it, so an anchor that authored no offsets still writes the origin.
 */
export declare const serializeSimplePos: (anchor: DrawingAnchor | undefined) => string;
export {};
