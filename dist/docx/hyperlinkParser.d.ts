/**
 * Hyperlink Parser - Parse hyperlinks (w:hyperlink) with URL resolution
 *
 * OOXML Reference:
 * - Hyperlink element: w:hyperlink
 * - Attributes:
 *   - r:id - Relationship ID for external link (resolves via .rels)
 *   - w:anchor - Internal bookmark name
 *   - w:tooltip - Tooltip/title text
 *   - w:tgtFrame - Target frame (_blank, _self, etc.)
 *   - w:history - Whether to add to history
 *   - w:docLocation - Location within a document
 *
 * External links use r:id to reference a relationship in document.xml.rels
 * Internal links use w:anchor to reference a bookmark in the same document
 */
import type { Hyperlink, MediaFile, RelationshipMap, Run, Theme } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import { type ChildReader } from "./containerChildren.js";
import { type PreviewLedger } from "./previewBudget.js";
import type { StyleMap } from "./styleParser.js";
import type { XmlElement } from "./xmlParser.js";
/**
 * Parse a hyperlink element (w:hyperlink)
 *
 * Handles both external links (via r:id relationship) and internal
 * links (via w:anchor bookmark reference).
 *
 * @param node - The w:hyperlink XML element
 * @param rels - Relationship map to resolve r:id references
 * @param styles - Style map for resolving run styles
 * @param theme - Theme for resolving colors/fonts
 * @param media - Media files map for image data
 * @param previews - The ledger of the package this link belongs to; a link
 *   read on its own charges its previews to no package
 * @returns Parsed Hyperlink object
 */
export declare function parseHyperlink(node: XmlElement, rels: RelationshipMap | null, styles?: StyleMap | null, theme?: DeepReadonly<Theme> | null, media?: Map<string, MediaFile> | null, rootXmlns?: Record<string, string>, previews?: PreviewLedger): Hyperlink;
/**
 * A `w:hyperlink`'s own attributes as a link with no children yet.
 *
 * The paragraph parser's revision-segmenting walk reads the children itself,
 * so it takes the shell rather than a link whose children it would discard.
 */
export declare function parseHyperlinkShell(node: XmlElement, rels: RelationshipMap | null): Hyperlink;
/** What {@link HYPERLINK_CHILD_HANDLERS} needs to read one child of a link. */
export type HyperlinkChildContext = {
    /** Where a parsed or captured child lands, in source order. */
    push: (child: Hyperlink["children"][number]) => void;
    styles: StyleMap | null;
    theme: DeepReadonly<Theme> | null;
    rels: RelationshipMap | null;
    media: Map<string, MediaFile> | null;
    previews: PreviewLedger;
    inScopeXmlns: Record<string, string>;
};
/**
 * What a `w:hyperlink` does with every child its content model declares.
 *
 * `CT_Hyperlink` is `EG_PContent`, so a link may hold a permission range, a
 * proofing error, a nested field or one of the eight custom-XML revision
 * ranges between its runs; folio models three of the thirty-two names and
 * used to drop the other twenty-nine off the end of a `switch`.
 *
 * Three callers read this one map: {@link parseHyperlink}, the paragraph
 * parser's revision-segmenting walk, which overrides the four
 * `CT_RunTrackChange` wrappers because OOXML nests a revision inside a link
 * and the model nests the link inside the revision, and
 * {@link parseLinkedInlineWrapper}, which walks a transparent wrapper the link
 * holds. Everything else is decided here once, so a child one caller starts
 * recognising is recognised by all of them rather than by whichever list
 * somebody remembered to update.
 */
export declare const HYPERLINK_CHILD_HANDLERS: {
    readonly r: (child: XmlElement, { push, styles, theme, rels, media, previews, inScopeXmlns, }: HyperlinkChildContext) => void;
    readonly bookmarkStart: (child: XmlElement, { push }: HyperlinkChildContext) => void;
    readonly bookmarkEnd: (child: XmlElement, { push }: HyperlinkChildContext) => void;
    readonly bdo: ChildReader<HyperlinkChildContext>;
    readonly dir: ChildReader<HyperlinkChildContext>;
    readonly customXml: ChildReader<HyperlinkChildContext>;
    readonly smartTag: ChildReader<HyperlinkChildContext>;
    readonly del: "capture";
    readonly ins: "capture";
    readonly moveFrom: "capture";
    readonly moveTo: "capture";
    readonly commentRangeEnd: ChildReader<HyperlinkChildContext>;
    readonly commentRangeStart: ChildReader<HyperlinkChildContext>;
    readonly customXmlDelRangeEnd: "capture";
    readonly customXmlDelRangeStart: "capture";
    readonly customXmlInsRangeEnd: "capture";
    readonly customXmlInsRangeStart: "capture";
    readonly customXmlMoveFromRangeEnd: "capture";
    readonly customXmlMoveFromRangeStart: "capture";
    readonly customXmlMoveToRangeEnd: "capture";
    readonly customXmlMoveToRangeStart: "capture";
    readonly fldSimple: (child: XmlElement, { push }: HyperlinkChildContext) => void;
    readonly hyperlink: (child: XmlElement, { push }: HyperlinkChildContext) => void;
    readonly moveFromRangeEnd: ChildReader<HyperlinkChildContext>;
    readonly moveFromRangeStart: ChildReader<HyperlinkChildContext>;
    readonly moveToRangeEnd: ChildReader<HyperlinkChildContext>;
    readonly moveToRangeStart: ChildReader<HyperlinkChildContext>;
    readonly permEnd: "capture";
    readonly permStart: "capture";
    readonly proofErr: "capture";
    readonly sdt: (child: XmlElement, { push }: HyperlinkChildContext) => void;
    readonly subDoc: "capture";
};
/**
 * Get the display text of a hyperlink
 *
 * Concatenates text from all child runs.
 *
 * @param hyperlink - Parsed Hyperlink object
 * @returns Display text string
 */
export declare function getHyperlinkText(hyperlink: Hyperlink): string;
/**
 * Check if a hyperlink is an external link
 *
 * @param hyperlink - Parsed Hyperlink object
 * @returns true if this links to an external URL
 */
export declare function isExternalLink(hyperlink: Hyperlink): boolean;
/**
 * Check if a hyperlink is an internal bookmark link
 *
 * @param hyperlink - Parsed Hyperlink object
 * @returns true if this links to an internal bookmark
 */
export declare function isInternalLink(hyperlink: Hyperlink): boolean;
/**
 * Get the resolved URL of a hyperlink
 *
 * For external links, returns the full URL.
 * For internal links, returns the anchor prefixed with #.
 * Returns undefined if the link couldn't be resolved.
 *
 * @param hyperlink - Parsed Hyperlink object
 * @returns Resolved URL or undefined
 */
export declare function getHyperlinkUrl(hyperlink: Hyperlink): string | undefined;
/**
 * Check if a hyperlink has any content (runs)
 *
 * @param hyperlink - Parsed Hyperlink object
 * @returns true if hyperlink has child runs
 */
export declare function hasContent(hyperlink: Hyperlink): boolean;
/**
 * Get all runs from a hyperlink, including those inside a transparent wrapper
 *
 * A `w:bdo`, `w:dir`, `w:smartTag` or run-level `w:customXml` says how the
 * linked text is laid out or what it is tagged as, never that it is not the
 * link's text, so the walk goes through it.
 *
 * @param hyperlink - Parsed Hyperlink object
 * @returns Array of Run objects
 */
export declare function getHyperlinkRuns(hyperlink: Hyperlink): Run[];
/**
 * Resolve a hyperlink's rId to a URL using a relationship map
 *
 * This is useful when you have a hyperlink that was parsed without
 * relationship context and need to resolve it later.
 *
 * @param hyperlink - Parsed Hyperlink object (will be modified)
 * @param rels - Relationship map to resolve against
 * @returns The resolved URL or undefined
 */
export declare function resolveHyperlinkUrl(hyperlink: Hyperlink, rels: RelationshipMap): string | undefined;
/**
 * Create an internal hyperlink to a bookmark
 *
 * Utility function for creating hyperlinks programmatically.
 *
 * @param anchor - Bookmark name to link to
 * @param children - Child runs for display text
 * @param options - Optional properties (tooltip, etc.)
 * @returns New Hyperlink object
 */
export declare function createInternalHyperlink(anchor: string, children: Run[], options?: {
    tooltip?: string;
}): Hyperlink;
/**
 * Create an external hyperlink
 *
 * Utility function for creating hyperlinks programmatically.
 * Note: The rId would need to be assigned when serializing.
 *
 * @param url - External URL
 * @param children - Child runs for display text
 * @param options - Optional properties (tooltip, target, etc.)
 * @returns New Hyperlink object
 */
export declare function createExternalHyperlink(url: string, children: Run[], options?: {
    tooltip?: string;
    target?: string;
}): Hyperlink;
