/**
 * A bookmark owns one range in a story, however many paragraphs it crosses.
 *
 * A bookmark id names one range: `w:bookmarkStart` opens it and the
 * `w:bookmarkEnd` with the same id closes it, wherever in the story they sit.
 * The editor keeps a start whose end it never saw on the paragraph rather
 * than in its text, and writes it back around that paragraph. A paragraph
 * split copies what the paragraph holds to both halves, so the save wrote the
 * range twice under one id, which the format does not allow.
 *
 * This joins them once, for the whole story, as comment ranges are joined:
 * the first start and the last end of an id are the range, and every marker
 * between them is an artefact of the split.
 */
import type { BlockContent } from "../types/document.js";
/**
 * Collapse each bookmark's markers in paragraphs to its first start and its
 * last end. Answers how many markers were dropped.
 */
export declare const joinBookmarkRangesAcrossParagraphs: (blocks: readonly BlockContent[]) => number;
