/**
 * Property-change reject scope + patch builders.
 *
 * Word tracks formatting changes by storing the COMPLETE old property set
 * inside the change element (`w:pPrChange` stores the old `CT_PPrBase`,
 * `w:sectPrChange` the old `CT_SectPrBase`, `w:tblPrChange`/`w:trPrChange`/
 * `w:tcPrChange` the old tblPr/trPr/tcPr). Rejecting such a change therefore
 * replaces the live properties WHOLESALE within that scope: a property the
 * change ADDED (present on the live node, absent from the stored old set)
 * must reset, not survive. Properties OUTSIDE the stored scope (an inline
 * sectPr on a paragraph, header/footer references inside a sectPr, the
 * paragraph-mark rPr) are separately modeled and must survive a reject.
 *
 * This module is the single place that maps stored "previous" records onto
 * ProseMirror node attrs. Records come in two shapes:
 *
 * - parser-shaped: `parseParagraphPropertyChanges` (docx/paragraphParser.ts)
 *   stores a `ParagraphFormatting`, whose keys mostly match paragraph attr
 *   names except `bidi` (attr `direction`) and the autospacing flags (attr
 *   `_autospacingBase`); table records store `TableFormatting` /
 *   `TableRowFormatting` / `TableCellFormatting`.
 * - attr-shaped: editor-created suggestions (ListExtension) snapshot the
 *   paragraph attrs directly (including list-rendering bookkeeping attrs).
 *
 * Both shapes normalize here; per key, an attr-shaped value wins when present.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { ParagraphFormatting, TableCellFormatting, TableFormatting, TablePropertyExceptionFormatting, TableRowFormatting } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
import type { ParagraphPropertyChangeAttrs } from "../schema/nodes.js";
/** Editor-only suggestions are rebased away before save; every other entry emits `w:pPrChange`. */
export declare const hasSerializableParagraphPropertyChange: (changes: readonly ParagraphPropertyChangeAttrs[] | null | undefined) => boolean;
type AttrPatch = Record<string, unknown>;
type ParagraphPropertySnapshot = NonNullable<ParagraphPropertyChangeAttrs["previousFormatting"]>;
export type ParagraphPropertyChangeRemoval = {
    type: "unchanged";
} | {
    type: "keep-live";
    remaining: ParagraphPropertyChangeAttrs[];
} | {
    type: "restore-previous";
    remaining: ParagraphPropertyChangeAttrs[];
    previousFormatting: ParagraphPropertyChangeAttrs["previousFormatting"];
};
/**
 * Remove selected entries from an oldest-to-newest paragraph-property chain.
 * A retained entry immediately after a removed run inherits that run's
 * earliest previous snapshot. Only a removed trailing run restores the live
 * paragraph properties. This makes repeated scoped rejection independent of
 * the order in which revisions are resolved.
 */
export declare const removeParagraphPropertyChanges: (changes: readonly ParagraphPropertyChangeAttrs[], shouldRemove: (change: ParagraphPropertyChangeAttrs) => boolean) => ParagraphPropertyChangeRemoval;
/**
 * Paragraph attrs governed by a `w:pPrChange` — the attrs
 * `paragraphFormattingToAttrs` (conversion/toProseDoc.ts) can produce from a
 * parsed `CT_PPrBase` (ECMA-376 §17.13.5.29). Rejecting a pPrChange restores
 * the stored old pPr wholesale for exactly these keys: a key absent from the
 * stored record resets to the schema default (`null`).
 *
 * Deliberately OUT of scope (preserved across a reject):
 * - identity/structure: `paraId`, `textId`, `_sectionProperties`,
 *   `_propertyChanges`, `pPrMark`, `bookmarks`, `_emptyHyperlinks`,
 *   `renderedPageBreakBefore`
 * - paragraph-mark run properties — `pPr/rPr` is CT_PPr-only, not part of the
 *   CT_PPrBase payload a pPrChange stores: `defaultTextFormatting`,
 *   `runInWithNext` (`w:specVanish` lives in that rPr)
 * - load-time style/numbering bookkeeping the command layer cannot recompute
 *   without a style resolver: `numPrFromStyle`, the `list*` rendering attrs,
 *   `alignmentFromStyle`, `spacingFromDocDefaults`, and resolved style-spacing
 *   provenance in `spacingFromImplicitDefaultStyle`
 */
export declare const PPR_CHANGE_SCOPED_ATTR_KEYS: readonly [
    "styleId",
    "numPr",
    "alignment",
    "spaceBefore",
    "spaceAfter",
    "lineSpacing",
    "lineSpacingRule",
    "lineSpacingExplicit",
    "snapToGrid",
    "spacingExplicit",
    "indentLeft",
    "indentRight",
    "indentFirstLine",
    "hangingIndent",
    "borders",
    "shading",
    "tabs",
    "pageBreakBefore",
    "keepNext",
    "keepLines",
    "widowControl",
    "contextualSpacing",
    "outlineLevel",
    "direction",
    "_autospacingBase"
];
/** The in-scope paragraph properties as they stand, for a `w:pPrChange` record. */
export declare const paragraphPropertiesSnapshot: (node: PMNode) => ParagraphPropertySnapshot;
/**
 * Build the attr patch that rejecting one pPrChange applies to a paragraph:
 * every in-scope key set to the stored previous value, or to what the style
 * (`inheritedFormatting`) supplies when the stored old pPr does not carry it,
 * `null` when neither does. Keys the record captured beyond
 * the scoped set (editor-created list suggestions snapshot list-rendering
 * bookkeeping attrs) merge through 1:1 so their pre-change values restore too.
 */
export declare function paragraphRejectAttrPatch(previousFormatting: ParagraphPropertySnapshot | null | undefined, inheritedFormatting?: DeepReadonly<ParagraphFormatting>): AttrPatch;
/**
 * Rebuild the paragraph's `_originalFormatting` (the serializer's pPr source)
 * after a reject: the stored old pPr wholesale within CT_PPrBase scope, with
 * the paragraph-mark rPr fields (`runProperties`, `runInWithNext`) preserved
 * from the live original — a pPrChange cannot store them, so a reject must
 * not drop them.
 */
export declare function paragraphRejectOriginalFormatting(previousFormatting: ParagraphPropertySnapshot | null | undefined, liveOriginal: unknown): ParagraphFormatting | null;
/**
 * Attr patch for rejecting a `w:tblPrChange`: the stored old tblPr wholesale
 * (`w:tblPrChange` stores the complete previous tblPr, so every tblPr-derived
 * attr resets when absent). `columnWidths` comes from `w:tblGrid`, not tblPr,
 * and is untouched.
 */
export declare function tableRejectAttrPatch(previousFormatting: TableFormatting | undefined): AttrPatch;
/**
 * Attr patch for rejecting a `w:tblPrExChange`: the stored old `w:tblPrEx`
 * wholesale. The exceptions ride the row node whole rather than as attrs (the
 * editor surfaces none of the nine properties), so restoring the previous set
 * is restoring that one attr — and a record with no stored set says the row
 * overrode nothing, which is the element's absence, not an empty one.
 */
export declare function tablePropertyExceptionsRejectAttrPatch(previousFormatting: TablePropertyExceptionFormatting | undefined): AttrPatch;
/** Attr patch for rejecting a `w:trPrChange`: the stored old trPr wholesale. */
export declare function tableRowRejectAttrPatch(previousFormatting: TableRowFormatting | undefined): AttrPatch;
/**
 * Attr patch for rejecting a `w:tcPrChange`: the stored old tcPr wholesale
 * for the non-structural attrs. `gridSpan` / `vMerge` are structural in
 * ProseMirror (`colspan` / `rowspan` shape the table grid); restoring them
 * from the record would desync the grid without a full table restructure, so
 * the live structure is kept and the rebuilt `_originalFormatting` inherits
 * the live original's `gridSpan` / `vMerge` to stay consistent with it.
 * (Word would also restore tracked merges; folio deliberately does not.)
 */
export declare function tableCellRejectAttrPatch(previousFormatting: TableCellFormatting | undefined, liveOriginalFormatting: TableCellFormatting | null | undefined): AttrPatch;
export {};
