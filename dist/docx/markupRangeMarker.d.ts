/**
 * The attributes shared by every WordprocessingML range marker.
 *
 * `w:bookmarkStart`, `w:bookmarkEnd`, `w:commentRangeStart`,
 * `w:commentRangeEnd` and the four move-range markers are all `CT_MarkupRange`
 * or a derivation of it, but each used to read and write its own hand-picked
 * subset of the attribute set, so each lost a different part of it on save.
 * One reader and one writer per schema type is what keeps a marker from
 * quietly forgetting an attribute again.
 */
import type { BlockContent, BookmarkStart, MarkupRangeMarker, MoveFromRangeStart, PositionedMoveRangeMarker } from "../types/document.js";
import { type XmlElement } from "./xmlParser.js";
export declare const parseMarkupRangeMarker: (node: XmlElement) => MarkupRangeMarker;
export declare const parseCopyOriginMarker: (node: XmlElement) => Pick<BookmarkStart, "copyOriginAncestors">;
/**
 * The cut a kept marker stands in, as folio's review history records it.
 * Only a marker inside a paragraph stands in a cut, so only the inline
 * readers take it; a block marker never carries one.
 */
export declare const parseKeptCutMarker: (node: XmlElement) => Pick<MarkupRangeMarker, "keptCut">;
export declare const parseBookmarkRangeMarker: (node: XmlElement) => Omit<BookmarkStart, "type">;
/**
 * `w:author` is required on `CT_MoveBookmark`, so an absent one takes the same
 * `Unknown` fallback a tracked change takes rather than leaving the saved
 * package short of an attribute the schema demands. `w:date` is required too,
 * but inventing a timestamp would state a fact about the document that is not
 * true, so an absent date stays absent.
 */
export declare const parseMoveBookmarkMarker: (node: XmlElement) => Omit<MoveFromRangeStart, "type">;
export declare const parseNativeMoveRange: (node: XmlElement, type: PositionedMoveRangeMarker["marker"]["type"]) => PositionedMoveRangeMarker["marker"];
/**
 * A move's range markers between blocks, as every block container reads them.
 * They are typed blocks, not captured bytes, so the passes that pair a start
 * with its end can see both halves wherever a container holds them.
 */
type BlockMoveRangeMarkerHandler = (child: XmlElement, walk: {
    modelled: BlockContent[];
}) => void;
/** Spelled out, so its declaration reads the same on every build. */
type BlockMoveRangeMarkerHandlers = {
    readonly moveFromRangeStart: BlockMoveRangeMarkerHandler;
    readonly moveFromRangeEnd: BlockMoveRangeMarkerHandler;
    readonly moveToRangeStart: BlockMoveRangeMarkerHandler;
    readonly moveToRangeEnd: BlockMoveRangeMarkerHandler;
};
export declare const BLOCK_MOVE_RANGE_MARKER_HANDLERS: BlockMoveRangeMarkerHandlers;
type BlockCommentRangeMarkerHandler = (child: XmlElement, walk: {
    modelled: BlockContent[];
}) => void;
/**
 * A comment's range markers between blocks, as every block container reads
 * them: beside a content control (`w:displacedByCustomXml`) or between two
 * paragraphs. Typed blocks, as move range and bookmark markers are, so every
 * reader that pairs a comment's start with its end sees both halves.
 */
type BlockCommentRangeMarkerHandlers = {
    readonly commentRangeStart: BlockCommentRangeMarkerHandler;
    readonly commentRangeEnd: BlockCommentRangeMarkerHandler;
};
export declare const BLOCK_COMMENT_RANGE_MARKER_HANDLERS: BlockCommentRangeMarkerHandlers;
export {};
