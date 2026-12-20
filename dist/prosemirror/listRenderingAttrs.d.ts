/**
 * The one table that ties `Paragraph.listRendering` to the editor's `list*`
 * attrs. Both projections (model → attrs in `toProseDoc`, attrs → model in
 * `fromProseDoc`) and the cleared-attr set derive from it, so a field added
 * to `ListRendering` without a projection fails to compile instead of being
 * silently dropped on the way out of the editor.
 *
 * `level` and `numId` are not here: they travel in `numPr`.
 */
import type { ListRendering, RecordField } from "../types/document.js";
import { type ParagraphNumberingBoundarySources } from "./numberingAttr.js";
import type { ParagraphAttrs } from "./schema/nodes.js";
/** `ListRendering` fields that have their own editor attr. */
export type ListRenderingAttrField = Exclude<RecordField<ListRendering>, "level" | "numId">;
export declare const LIST_RENDERING_ATTR_BY_FIELD: {
    readonly marker: "listMarker";
    readonly markerTemplate: "listMarkerTemplate";
    readonly foldedMarkerSuffix: "listFoldedMarkerSuffix";
    readonly isBullet: "listIsBullet";
    readonly isLegal: "listIsLegal";
    readonly numFmt: "listNumFmt";
    readonly markerHidden: "listMarkerHidden";
    readonly markerFormatting: "listMarkerFormatting";
    readonly markerAlignment: "listMarkerAlignment";
    readonly markerAllCaps: "listMarkerAllCaps";
    readonly markerSuffix: "listMarkerSuffix";
    readonly levelTabs: "listLevelTabs";
    readonly levelNumFmts: "listLevelNumFmts";
    readonly levelStarts: "listLevelStarts";
    readonly abstractNumId: "listAbstractNumId";
    readonly startOverride: "listStartOverride";
    readonly implicitChildLevelAdvances: "listImplicitChildLevelAdvances";
    readonly markerSecondSlotOffsetTwips: "listMarkerSecondSlotOffsetTwips";
};
export type ListRenderingAttrKey = (typeof LIST_RENDERING_ATTR_BY_FIELD)[ListRenderingAttrField];
export declare const LIST_RENDERING_ATTR_KEYS: readonly ListRenderingAttrKey[];
/**
 * Editor attrs carrying `rendering`. A falsy marker, flag or format is left
 * unset: the editor treats `null` and absent alike for those. An empty marker
 * is distinct from an absent one: it keeps a numbered paragraph a list item
 * while reserving the marker suffix's body spacing.
 */
export declare const listRenderingAttrPatch: (rendering: ListRendering) => Partial<ParagraphAttrs>;
/**
 * Whether `attrs` carry what their numbering level renders as. Only a level
 * the numbering defines gets a rendering (`toProseDoc` projects the parser's,
 * a list command or operation writes the level's), so a reference without one
 * names a level nothing defines: Word paints no marker for it.
 */
export declare const hasListRendering: (attrs: Pick<ParagraphAttrs, "listMarker" | "listMarkerTemplate" | "listIsBullet" | "listIsLegal" | "listNumFmt">) => boolean;
/** The attrs a rendering is read back from: a paragraph's, or a recorded previous state's. */
export type ListRenderingSourceAttrs = Pick<ParagraphAttrs, ListRenderingAttrKey> & Partial<ParagraphNumberingBoundarySources>;
type ListRenderingFromAttrsOptions = {
    attrs: ListRenderingSourceAttrs;
    numId: number;
};
/**
 * Inverse of `listRenderingAttrPatch`. The caller decides whether the
 * paragraph is a list item at all; this only reassembles the fields.
 */
export declare const listRenderingFromAttrs: ({ attrs, numId, }: ListRenderingFromAttrsOptions) => ListRendering;
export {};
