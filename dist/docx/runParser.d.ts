import type { Image, MediaFile, RelationshipMap, Run, TextFormatting, Theme } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import { type PreviewLedger } from "./previewBudget.js";
import type { StyleMap } from "./styleParser.js";
import type { XmlElement } from "./xmlParser.js";
/**
 * Which record beside this `w:rPr` reads children out of it.
 *
 * The four owners of a run property set share one handler map, because they
 * share one content model: `CT_RPr` is `EG_RPrBase` plus `w:rPrChange`, and
 * `CT_ParaRPr` opens that with `EG_ParaRPrTrackChanges`. They differ only in
 * which children a *sibling* record has already claimed, and a child claimed
 * twice is written twice. Naming the owner states that once, at the call site
 * that knows it, instead of leaving it to whichever reader ran first.
 */
export declare const RUN_PROPERTY_OWNERS: {
    /** A `w:r`'s own properties: `Run.propertyChanges` reads the `w:rPrChange`. */
    readonly run: "run";
    /**
     * `w:pPr/w:rPr`. The paragraph's record reads the mark's revision
     * (`ParagraphMarkChange`) and its `w:specVanish`
     * (`ParagraphFormatting.runInWithNext`).
     */
    readonly paragraphMark: "paragraphMark";
    /**
     * The snapshot inside the paragraph mark's `w:rPrChange`
     * (`CT_ParaRPrOriginal`). The mark's record reads its `w:specVanish`
     * (`ParagraphMarkPropertyChange.previousFormatting.runInWithNext`); the
     * mark revisions it can hold have no record and are kept as markup.
     */
    readonly paragraphMarkOriginal: "paragraphMarkOriginal";
    /**
     * A style, a numbering level, a comment's reference mark, the snapshot
     * inside a run's `w:rPrChange`: nothing beside it reads any of its children.
     */
    readonly standalone: "standalone";
};
export type RunPropertyOwner = (typeof RUN_PROPERTY_OWNERS)[keyof typeof RUN_PROPERTY_OWNERS];
/**
 * `w:vertAlign` `baseline` is the reserved value that means "no vertical
 * offset", not a third offset beside `superscript` and `subscript`. It is
 * answered here because this module reads the slot, so a consumer deciding
 * whether a run sits on the baseline cannot drift from how it was parsed.
 */
export declare const isBaselineVertAlign: (vertAlign: TextFormatting["vertAlign"]) => boolean;
/**
 * The one reader of a run property set (`w:rPr`).
 *
 * Every owner reads through here — a run, the paragraph mark, a style, a
 * numbering level, a comment's reference mark and the snapshot inside either
 * kind of `w:rPrChange` — so none of them can grow its own idea of which
 * children exist, which values it admits, or which of two statements of one
 * property wins. The style parser used to keep a copy of this function, and
 * the copies had drifted on all three.
 *
 * Every child the content model declares carries a decision: a handler that
 * reads it into {@link TextFormatting}, `ownedElsewhere` when the owner's
 * sibling record reads it, or `CAPTURE` for markup folio models nothing for.
 * A handler that looked and took nothing answers `CAPTURE` as well — `<w:sz/>`
 * states no size and `<w:highlight w:val="chartreuse"/>` states a value the
 * reader's enumeration does not admit, and neither can be decided by the
 * child's name. What no reader took goes to `TextFormatting.preserved` at its
 * schema ordinal, so a rebuild puts it back between the same two siblings.
 *
 * A property stated twice resolves to the last statement; see
 * {@link readLastOccurrenceOnly} for the evidence and for why the statements
 * it beat are not kept.
 *
 * An element that states nothing at all still yields a record: `undefined` here
 * means the owner carried no `w:rPr`, or a paragraph-mark carrier contained
 * only metadata owned by the paragraph. An authored empty set remains {}.
 */
export declare function parseRunProperties(rPr: XmlElement | null, theme: DeepReadonly<Theme> | null, owner: RunPropertyOwner): TextFormatting | undefined;
/**
 * Parse a run element (w:r)
 *
 * @param node - The w:r XML element
 * @param _styles - Unread: a run's properties are parsed as the source wrote
 *   them, and style resolution happens above this parser
 * @param theme - Theme for resolving theme colors/fonts
 * @param rels - Relationship map for resolving image references
 * @param media - Media files map for image data
 * @param previews - The ledger of the package this run belongs to; a run read
 *   on its own charges its previews to no package
 * @returns Parsed Run object
 */
export declare function parseRun(node: XmlElement, _styles: StyleMap | null, theme: DeepReadonly<Theme> | null, rels?: RelationshipMap | null, media?: Map<string, MediaFile> | null, rootXmlns?: Record<string, string>, previews?: PreviewLedger): Run;
/**
 * Get plain text from a run
 *
 * @param run - Parsed Run object
 * @returns Concatenated text content
 */
export declare function getRunText(run: Run): string;
/**
 * Check if a run contains any actual content
 *
 * @param run - Parsed Run object
 * @returns true if run has visible content
 */
export declare function hasContent(run: Run): boolean;
/**
 * Check if a run contains a drawing/image
 *
 * @param run - Parsed Run object
 * @returns true if run contains an image
 */
export declare function hasImage(run: Run): boolean;
/**
 * Get all images from a run
 *
 * @param run - Parsed Run object
 * @returns Array of Image objects
 */
export declare function getImages(run: Run): Image[];
/**
 * Check if a run is part of a complex field
 *
 * @param run - Parsed Run object
 * @returns true if run contains field characters
 */
export declare function hasFieldChar(run: Run): boolean;
/**
 * Get field character type if present
 *
 * @param run - Parsed Run object
 * @returns Field character type or null
 */
export declare function getFieldCharType(run: Run): "begin" | "separate" | "end" | null;
