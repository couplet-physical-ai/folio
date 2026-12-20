/**
 * A comment owns one range in a story, however many paragraphs it crosses.
 *
 * `w:commentRangeStart` and `w:commentRangeEnd` are story positions, not
 * paragraph ones: a comment on three paragraphs is one start in the first and
 * one end in the last, with nothing in between. The editor carries the range as
 * a mark, and the save path reads each paragraph on its own, so a mark that
 * crosses a paragraph boundary closes at the boundary and reopens after it.
 * The document then holds one range per paragraph where the author wrote one,
 * which moves the range's end to the end of its first paragraph and repaints
 * the comment once per paragraph.
 *
 * This joins them once, for the whole story: the first start and the last end
 * of an id are the range the author wrote, and every marker between them is a
 * boundary artefact. References are untouched — where a reference sits is
 * authored data (see `commentReferenceCompletion`).
 */
import type { BlockContent } from "../types/document.js";
/**
 * Collapse each comment's range markers to its first start and its last end.
 * Answers how many markers were dropped.
 *
 * A start or an end between blocks counts as one of the range's markers, so a
 * range that opens beside a content control keeps that start and loses the
 * one its mark wrote at the front of the first paragraph. A marker a table
 * keeps between its rows, or a row between its cells, counts the same way:
 * a range that closes after a table's last row loses the end its mark wrote
 * in the last cell.
 */
export declare const joinCommentRangesAcrossParagraphs: (blocks: readonly BlockContent[]) => number;
