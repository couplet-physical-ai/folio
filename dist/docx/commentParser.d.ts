/**
 * Comment Parser - Parse comments.xml, commentsExtensible.xml, and
 * commentsExtended.xml.
 *
 * - `comments.xml` (w) carries the comment author, local date, and body.
 * - `commentsExtensible.xml` (w16cex, Word 2016+) carries reliable UTC
 *   timestamps via `w16cex:dateUtc` — Word's `w:date` is local time
 *   without an offset and so is ambiguous.
 * - `commentsExtended.xml` (w15, Word 2013+) carries reply-thread
 *   parent links via `w15:paraIdParent` and the resolved/done state
 *   via `w15:done`. Cross-referenced via the `w14:paraId` on
 *   `w:comment` and the matching `w15:paraId` on `w15:commentEx`.
 *
 * OOXML Reference:
 * - Comments: w:comments
 * - Comment: w:comment (w:id, w:author, w:date, w:initials, w14:paraId)
 * - Comment content: child w:p elements
 */
import type { Comment, MediaFile, RelationshipMap, Theme } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import type { ParseContext } from "./parseContext.js";
import { type PreviewLedger } from "./previewBudget.js";
import type { StyleMap } from "./styleParser.js";
export type CommentExtendedInfo = {
    parentParaId?: string;
    done?: boolean;
};
/**
 * Build a lookup from paraId → reply-thread info from
 * commentsExtended.xml. The XML structure is:
 *
 * ```xml
 * <w15:commentsEx>
 *   <w15:commentEx w15:paraId="..." w15:done="0"/>
 *   <w15:commentEx w15:paraId="..." w15:paraIdParent="..." w15:done="1"/>
 * </w15:commentsEx>
 * ```
 *
 * `w15:paraIdParent` points at the parent thread's paraId; `w15:done`
 * (`"1"` / `"true"`) marks the thread resolved.
 */
export declare function parseCommentsExtended(xml: string): Map<string, CommentExtendedInfo>;
/**
 * Parse comments.xml into an array of Comment objects.
 *
 * If `commentsExtensibleXml` is provided, UTC timestamps are
 * cross-referenced via paraId and preferred over the ambiguous w:date
 * local time. If `commentsExtendedXml` is provided, reply-thread
 * parent links (`parentId`) and resolved state (`done`) are populated.
 */
export declare function parseComments(commentsXml: string | null, styles: StyleMap | null, theme: DeepReadonly<Theme> | null, rels: RelationshipMap, media: Map<string, MediaFile>, commentsExtensibleXml?: string | null, commentsExtendedXml?: string | null, context?: ParseContext, previews?: PreviewLedger): Comment[];
